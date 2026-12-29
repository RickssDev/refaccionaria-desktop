import type { DatabaseSync } from 'node:sqlite'
import { can, type Action } from '@shared/access/policy'
import { formatCents, lineAmount, MAX_CENTS } from '@shared/domain/money'
import { parseQuantity, type Unit } from '@shared/domain/quantity'
import { checkCash, formatFolio, lineProblem, operationProblem, unavailable, type PaymentMethod } from '@shared/domain/sales-rules'
import type { CompleteDiscountedInput, CompleteSaleInput, CompleteSaleResult } from '@shared/schemas/sales'
import type { OperationContext } from '../auth/auth-service'
import { createCatalogContext, type CatalogDeps } from '../catalog/catalog-context'
import { inTransaction } from '../db/transaction'
import { createSalesQueries } from './sales-queries'

/** Mayor folio usado en esta PC antes de restaurar un respaldo sin esas ventas (CA15). */
export const FOLIO_FLOOR_KEY = 'folio_floor'

/** El mayor folio usado, también el de ventas que ya no están. */
export function lastFolio(db: DatabaseSync): number {
  const { last } = db.prepare('SELECT COALESCE(MAX(seq), 0) AS last FROM sales').get() as { last: number }
  const floor = (db.prepare('SELECT value FROM app_meta WHERE key = ?').get(FOLIO_FLOOR_KEY) as { value: string } | undefined)?.value ?? ''
  return Math.max(last, /^[0-9]{1,12}$/.test(floor) ? Number(floor) : 0)
}

export interface SalesService {
  /** Al precio del catálogo. */
  complete(input: CompleteSaleInput, ctx?: OperationContext): CompleteSaleResult
  /** Con los precios que fijó un administrador. */
  completeDiscounted(input: CompleteDiscountedInput, ctx?: OperationContext): CompleteSaleResult
}

interface ProductRow {
  code: string
  name: string
  active: number
  unit: Unit
  stock_milli: number | null
  price_cents: number
  cost_cents: number | null
}
interface SavedSale {
  seq: number
  method: PaymentMethod
  total_cents: number
  received_cents: number | null
  operation_number: string | null
  actor_user_id: string
}
type Line = CompleteDiscountedInput['lines'][number]

/**
 * Cobro de una nota (CA3–CA7, CA11, CA14). La pantalla solo dice piezas, cantidades y el precio que
 * vio: aquí se vuelve a leer todo, y la venta, sus salidas de existencia y su evento se guardan en
 * una sola transacción (P14, P15).
 */
export function createSalesService(deps: CatalogDeps): SalesService {
  const { db, clock, operation } = createCatalogContext(deps)
  const queries = createSalesQueries(db, clock)

  /** ¿Es la misma nota otra vez, o el mismo identificador con otros datos? (TM6) */
  function isSame(id: string, saved: SavedSale, lines: readonly Line[], payment: CompleteSaleInput['payment'], actorId: string): boolean {
    const rows = db.prepare('SELECT product_id, unit, quantity_milli, price_cents FROM sale_lines WHERE sale_id = ? ORDER BY position').all(id) as unknown as {
      product_id: string
      unit: Unit
      quantity_milli: number
      price_cents: number
    }[]
    const cash = payment.method === 'efectivo' ? checkCash(payment.received, saved.total_cents) : null
    return (
      saved.actor_user_id === actorId &&
      saved.method === payment.method &&
      (payment.method === 'tarjeta' ? payment.operationNumber.trim() === saved.operation_number : cash!.ok && cash!.receivedCents === saved.received_cents) &&
      rows.length === lines.length &&
      rows.every((row, i) => {
        const line = lines[i]!
        const quantity = parseQuantity(line.quantity, row.unit)
        return row.product_id === line.productId && quantity.ok && quantity.milli === row.quantity_milli && (line.priceCents ?? line.seenPriceCents) === row.price_cents
      })
    )
  }

  function save({ id, lines, payment }: { id: string; lines: readonly Line[]; payment: CompleteSaleInput['payment'] }, permission: Action, ctx: OperationContext): CompleteSaleResult {
    const op = operation(ctx, permission)
    const result = inTransaction(db, (): CompleteSaleResult => {
      const saved = db.prepare('SELECT seq, method, total_cents, received_cents, operation_number, actor_user_id FROM sales WHERE id = ?').get(id) as SavedSale | undefined
      if (saved) {
        if (!isSame(id, saved, lines, payment, op.actor.id)) return { status: 'already-saved' }
        return { status: 'ok', folio: saved.seq, totalCents: saved.total_cents, changeCents: saved.received_cents === null ? null : saved.received_cents - saved.total_cents }
      }

      const find = db.prepare('SELECT code, name, active, unit, stock_milli, price_cents, cost_cents FROM products WHERE id = ?')
      const problems: { productId: string; problem: string }[] = []
      const ready: { line: Line; product: ProductRow; milli: number; priceCents: number; amountCents: number }[] = []
      let changed = false
      for (const line of lines) {
        const product = find.get(line.productId) as ProductRow | undefined
        const quantity = product && parseQuantity(line.quantity, product.unit)
        const state = product && { active: product.active === 1, stockMilli: product.stock_milli, unit: product.unit, quantity: line.quantity }
        if (!state || unavailable(state) || (quantity!.ok && quantity!.milli > state.stockMilli!) || (line.priceCents === undefined && line.seenPriceCents !== product.price_cents)) {
          changed = true
          continue
        }
        const problem = lineProblem(state)
        if (problem || !quantity!.ok) {
          problems.push({ productId: line.productId, problem: problem! })
          continue
        }
        const priceCents = line.priceCents ?? product.price_cents
        ready.push({ line, product, milli: quantity!.milli, priceCents, amountCents: lineAmount(quantity!.milli, priceCents) })
      }
      if (problems.length > 0) return { status: 'invalid', fields: {}, lines: problems }
      if (changed) return { status: 'changed', pieces: queries.quote(lines.map((l) => l.productId), { withCost: can(op.role, 'sales.discount') }).pieces }

      const totalCents = ready.reduce((total, l) => total + l.amountCents, 0)
      if (totalCents > MAX_CENTS) return { status: 'invalid', fields: { total: `El total no puede pasar de ${formatCents(MAX_CENTS)}.` }, lines: [] }
      let receivedCents: number | null = null
      let operationNumber: string | null = null
      if (payment.method === 'efectivo') {
        const cash = checkCash(payment.received, totalCents)
        if (!cash.ok) return { status: 'invalid', fields: { received: cash.problem }, lines: [] }
        receivedCents = cash.receivedCents
      } else {
        const problem = operationProblem(payment.operationNumber)
        if (problem) return { status: 'invalid', fields: { operationNumber: problem }, lines: [] }
        operationNumber = payment.operationNumber.trim()
        const used = db.prepare('SELECT seq FROM sales WHERE operation_number = ?').get(operationNumber) as { seq: number } | undefined
        if (used) return { status: 'operation-used', folio: used.seq }
      }

      const folio = lastFolio(db) + 1
      const now = clock()
      db.prepare(
        `INSERT INTO sales (seq, id, method, total_cents, received_cents, operation_number, line_count, actor_user_id, actor_name, occurred_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(folio, id, payment.method, totalCents, receivedCents, operationNumber, ready.length, op.actor.id, op.actor.name, now)
      const addLine = db.prepare(
        `INSERT INTO sale_lines (sale_id, position, product_id, code, name, unit, quantity_milli, list_price_cents, price_cents, amount_cents, cost_cents)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      const move = db.prepare(
        `INSERT INTO stock_movements (id, product_id, kind, change_milli, before_milli, after_milli, actor_user_id, actor_name, occurred_at, sale_id)
         VALUES (?, ?, 'venta', ?, ?, ?, ?, ?, ?, ?)`
      )
      for (const [i, { line, product, milli, priceCents, amountCents }] of ready.entries()) {
        addLine.run(id, i + 1, line.productId, product.code, product.name, product.unit, milli, product.price_cents, priceCents, amountCents, product.cost_cents)
        const before = product.stock_milli!
        // Una salida por pieza y venta: su identificador sale de los dos y no se repite.
        move.run(`${id}:${i + 1}`, line.productId, -milli, before, before - milli, op.actor.id, op.actor.name, now, id)
      }

      const discounts = ready.filter((l) => l.priceCents !== l.product.price_cents).map(({ product, priceCents }) => ({ code: product.code, name: product.name, from: product.price_cents, to: priceCents }))
      op.record(
        'sale.completed',
        { kind: 'venta', id, name: formatFolio(folio) },
        { totalCents, method: payment.method, ...(operationNumber === null ? {} : { operationNumber }), lines: ready.length, ...(discounts.length > 0 ? { discounts } : {}) },
        { method: payment.method, lines: String(ready.length) }
      )
      return { status: 'ok', folio, totalCents, changeCents: receivedCents === null ? null : receivedCents - totalCents }
    })
    op.flushLogs()
    if (result.status !== 'ok') deps.logger.warn('sale.rejected', { operationId: ctx.operationId, actorId: op.actor.id, context: { reason: result.status } })
    return result
  }

  return {
    complete: (input, ctx = {}) => save(input, 'sales.sell', ctx),
    completeDiscounted: (input, ctx = {}) => save(input, 'sales.discount', ctx)
  }
}
