import { parseCents } from '@shared/domain/money'
import { parseQuantity, type Unit } from '@shared/domain/quantity'
import { checkMovement, movementWarnings, type MovementDraft, type MovementKind } from '@shared/domain/stock-rules'
import type { SaveMovementInput, SaveMovementResult } from '@shared/schemas/stock'
import type { OperationContext } from '../auth/auth-service'
import { createCatalogContext, type CatalogDeps } from '../catalog/catalog-context'
import { targetOf } from '../catalog/products-service'
import { inTransaction } from '../db/transaction'

export interface StockService {
  save(input: SaveMovementInput, ctx?: OperationContext): SaveMovementResult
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
interface SavedRow {
  product_id: string
  kind: MovementKind
  change_milli: number
  after_milli: number
  cost_cents: number | null
  note: string | null
}

/** ¿Es el mismo guardado otra vez, o la misma captura con otros datos? (TM7) */
function isSame(saved: SavedRow, productId: string, draft: MovementDraft, unit: Unit): boolean {
  const quantity = parseQuantity(draft.quantity, unit)
  const cost = parseCents(draft.cost)
  return (
    saved.product_id === productId &&
    saved.kind === draft.kind &&
    quantity.ok &&
    quantity.milli === (saved.kind === 'conteo' ? saved.after_milli : Math.abs(saved.change_milli)) &&
    // En merma y uso el costo lo pone el main, no quien captura (010 CA6).
    (saved.kind !== 'entrada' || (cost.ok ? cost.cents : cost.problem === 'empty' ? null : undefined) === saved.cost_cents) &&
    (draft.note.trim() || null) === saved.note
  )
}

/**
 * Movimientos de existencias (CA3–CA7, CA10, CA13). La existencia la escribe la base al insertar el
 * movimiento (P14); aquí van las reglas, el costo y los eventos, todo en la misma transacción.
 */
export function createStockService(deps: CatalogDeps): StockService {
  const { db, clock, operation } = createCatalogContext(deps)

  return {
    save({ id, productId, accepted, movement }, ctx = {}) {
      const op = operation(ctx)
      const draft: MovementDraft = { cost: '', ...movement }
      const result = inTransaction(db, (): SaveMovementResult => {
        const product = db.prepare('SELECT code, name, active, unit, stock_milli, price_cents, cost_cents FROM products WHERE id = ?').get(productId) as ProductRow | undefined
        if (!product) throw new Error('Producto inexistente')
        const saved = db.prepare('SELECT product_id, kind, change_milli, after_milli, cost_cents, note FROM stock_movements WHERE id = ?').get(id) as SavedRow | undefined
        if (saved) return isSame(saved, productId, draft, product.unit) ? { status: 'ok', stockMilli: product.stock_milli ?? 0 } : { status: 'already-saved' }
        if (product.active !== 1) return { status: 'inactive' }

        const state = { unit: product.unit, stockMilli: product.stock_milli, priceCents: product.price_cents }
        const checked = checkMovement(draft, state)
        if (!checked.ok) return { status: 'invalid', fields: checked.fields }
        const warnings = movementWarnings(draft, state)
        if (warnings.length > 0 && !accepted) return { status: 'confirm', warnings }

        const { changeMilli, afterMilli, costCents, note } = checked.values
        // Lo que costaba al salir: las cuentas no cambian si después cambia el costo (010 CA6).
        const leavingCost = draft.kind === 'merma' || draft.kind === 'uso' ? product.cost_cents : null
        const now = clock()
        db.prepare(
          `INSERT INTO stock_movements (id, product_id, kind, change_milli, before_milli, after_milli, cost_cents, note, actor_user_id, actor_name, occurred_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(id, productId, draft.kind, changeMilli, product.stock_milli ?? 0, afterMilli, costCents ?? leavingCost, note, op.actor.id, op.actor.name, now)

        const target = targetOf(productId, product)
        const change = { unit: product.unit, changeMilli, beforeMilli: product.stock_milli, afterMilli }
        const noted = note === null ? {} : { note }
        if (draft.kind === 'entrada') op.record('stock.entry', target, { ...change, ...(costCents === null ? {} : { costCents }), ...noted }, { kind: draft.kind })
        else op.record('stock.adjusted', target, { reason: draft.kind, ...change, ...noted }, { kind: draft.kind })
        if (costCents !== null && costCents !== product.cost_cents) {
          db.prepare('UPDATE products SET cost_cents = ?, updated_at = ? WHERE id = ?').run(costCents, now, productId)
          op.record('product.price-changed', target, { cost: { from: product.cost_cents, to: costCents } }, { fields: 'cost' })
        }
        return { status: 'ok', stockMilli: afterMilli }
      })
      op.flushLogs()
      return result
    }
  }
}
