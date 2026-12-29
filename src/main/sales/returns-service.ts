import { MAX_MILLI, parseQuantity, type Unit } from '@shared/domain/quantity'
import { checkReturn, reasonProblem, type ReturnDraftLine, type ReturnedLine, type ReturnKind, type SoldLine } from '@shared/domain/returns-rules'
import { formatFolio, type PaymentMethod } from '@shared/domain/sales-rules'
import type { ReturnInput, ReturnResult } from '@shared/schemas/sales'
import type { OperationContext } from '../auth/auth-service'
import { createCatalogContext, type CatalogDeps } from '../catalog/catalog-context'
import { inTransaction } from '../db/transaction'

export interface ReturnsService {
  save(input: ReturnInput, ctx?: OperationContext): ReturnResult
}

interface SoldRow extends SoldLine {
  productId: string
  code: string
  name: string
  stockMilli: number | null
}
interface SavedReturn {
  sale_id: string
  kind: ReturnKind
  total_cents: number
  reason: string
  actor_user_id: string
}

/**
 * Cancelar una venta o devolver piezas (009 CA1–CA6, CA12). La pantalla dice qué regresa y cómo viene:
 * el dinero se calcula aquí con lo cobrado y lo ya regresado. El registro, las entradas de las piezas
 * buenas y su evento se guardan en una sola transacción, y la venta no se toca (P14, P15).
 */
export function createReturnsService(deps: CatalogDeps): ReturnsService {
  const { db, clock, operation } = createCatalogContext(deps)

  const returnedOfSale = (saleId: string) =>
    db.prepare('SELECT position, quantity_milli AS quantityMilli, amount_cents AS amountCents FROM sale_return_lines WHERE sale_id = ?').all(saleId) as unknown as ReturnedLine[]
  const sumCents = (lines: readonly ReturnedLine[]) => lines.reduce((sum, l) => sum + l.amountCents, 0)

  /** ¿Es la misma confirmación otra vez, o el mismo identificador con otros datos? */
  function isSame(input: ReturnInput, saved: SavedReturn, saleId: string, actorId: string): boolean {
    const rows = db
      .prepare(
        `SELECT r.position, r.quantity_milli, r.condition, l.unit FROM sale_return_lines AS r
         JOIN sale_lines AS l ON l.sale_id = r.sale_id AND l.position = r.position WHERE r.return_id = ?`
      )
      .all(input.id) as unknown as { position: number; quantity_milli: number; condition: string; unit: Unit }[]
    return (
      saved.actor_user_id === actorId &&
      saved.sale_id === saleId &&
      saved.kind === input.kind &&
      saved.reason === input.reason.trim() &&
      rows.length === input.lines.length &&
      input.lines.every((line) => {
        const row = rows.find((r) => r.position === line.position)
        if (!row || row.condition !== line.condition) return false
        if (!('quantity' in line)) return true
        const quantity = parseQuantity(String(line.quantity), row.unit)
        return quantity.ok && quantity.milli === row.quantity_milli
      })
    )
  }

  return {
    save(input, ctx = {}) {
      const op = operation(ctx, 'sales.return')
      const result = inTransaction(db, (): ReturnResult => {
        const sale = db.prepare('SELECT id, method, total_cents FROM sales WHERE seq = ?').get(input.folio) as { id: string; method: PaymentMethod; total_cents: number } | undefined
        const saved = db.prepare('SELECT sale_id, kind, total_cents, reason, actor_user_id FROM sale_returns WHERE id = ?').get(input.id) as SavedReturn | undefined
        if (saved) {
          if (!sale || !isSame(input, saved, sale.id, op.actor.id)) return { status: 'already-saved' }
          return { status: 'ok', refundCents: saved.total_cents, saleTotalCents: sale.total_cents, returnedCents: sumCents(returnedOfSale(sale.id)) }
        }
        if (!sale) return { status: 'invalid', fields: { lines: 'No existe esa venta.' }, lines: [] }

        const returned = returnedOfSale(sale.id)
        if (input.kind === 'cancelacion' && returned.length > 0) return { status: 'has-returns' }
        const sold = db
          .prepare(
            `SELECT l.position, l.product_id AS productId, l.code, l.name, l.unit, l.quantity_milli AS quantityMilli, l.price_cents AS priceCents, l.amount_cents AS amountCents, p.stock_milli AS stockMilli
             FROM sale_lines AS l JOIN products AS p ON p.id = l.product_id WHERE l.sale_id = ? ORDER BY l.position`
          )
          .all(sale.id) as unknown as SoldRow[]

        let checked: ReturnType<typeof checkReturn>
        if (input.kind === 'cancelacion') {
          const states = new Map(input.lines.map((l) => [l.position, l.condition]))
          if (states.size !== sold.length || !sold.every((l) => states.has(l.position))) return { status: 'invalid', fields: { lines: 'Faltan piezas de la venta.' }, lines: [] }
          const reason = reasonProblem(input.reason)
          checked = reason
            ? { ok: false, fields: { reason }, lines: [] }
            : {
                ok: true,
                reason: input.reason.trim(),
                refundCents: sale.total_cents,
                lines: sold.map(({ position, quantityMilli, amountCents }) => ({ position, quantityMilli, amountCents, condition: states.get(position)! }))
              }
        } else {
          checked = checkReturn({ lines: input.lines satisfies ReturnDraftLine[], reason: input.reason }, sold, returned)
        }
        if (!checked.ok) return { status: 'invalid', fields: checked.fields, lines: checked.lines }

        const lines = checked.lines.map((line) => ({ ...line, piece: sold.find((s) => s.position === line.position)! })).sort((a, b) => a.position - b.position)
        const full = lines.filter((l) => l.condition === 'buena' && (l.piece.stockMilli ?? 0) + l.quantityMilli > MAX_MILLI)
        if (full.length > 0) return { status: 'invalid', fields: {}, lines: full.map(({ position }) => ({ position, problem: 'La existencia no puede pasar de 99,999.' })) }

        const now = clock()
        db.prepare(
          `INSERT INTO sale_returns (id, sale_id, kind, total_cents, reason, line_count, actor_user_id, actor_name, occurred_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(input.id, sale.id, input.kind, checked.refundCents, checked.reason, lines.length, op.actor.id, op.actor.name, now)
        const addLine = db.prepare('INSERT INTO sale_return_lines (return_id, sale_id, position, quantity_milli, amount_cents, condition) VALUES (?, ?, ?, ?, ?, ?)')
        const move = db.prepare(
          `INSERT INTO stock_movements (id, product_id, kind, change_milli, before_milli, after_milli, actor_user_id, actor_name, occurred_at, return_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        for (const { position, quantityMilli, amountCents, condition, piece } of lines) {
          addLine.run(input.id, sale.id, position, quantityMilli, amountCents, condition)
          if (condition === 'danada') continue
          const before = piece.stockMilli ?? 0
          move.run(`${input.id}:${position}`, piece.productId, input.kind, quantityMilli, before, before + quantityMilli, op.actor.id, op.actor.name, now, input.id)
        }

        op.record(
          input.kind === 'cancelacion' ? 'sale.cancelled' : 'sale.returned',
          { kind: 'venta', id: sale.id, name: formatFolio(input.folio) },
          {
            refundCents: checked.refundCents,
            saleMethod: sale.method,
            reason: checked.reason,
            lines: lines.map(({ piece, quantityMilli, condition }) => ({ code: piece.code, name: piece.name, unit: piece.unit, quantityMilli, condition }))
          },
          { lines: String(lines.length) }
        )
        return { status: 'ok', refundCents: checked.refundCents, saleTotalCents: sale.total_cents, returnedCents: sumCents(returned) + checked.refundCents }
      })
      op.flushLogs()
      if (result.status !== 'ok') deps.logger.warn('sale.return-rejected', { operationId: ctx.operationId, actorId: op.actor.id, context: { reason: result.status } })
      return result
    }
  }
}
