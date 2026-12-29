import { z } from 'zod'
import { PAGE_SIZE } from '../domain/catalog-rules'
import { HISTORY_KINDS, type MovementField, type MovementKind } from '../domain/stock-rules'
import type { Unit } from '../domain/quantity'
import { Id } from './users'

// Topes contra abuso (TM8). Los límites de captura, con su mensaje por campo, están en
// src/shared/domain/stock-rules.ts: un texto entre su límite y el tope vuelve como `invalid`.
const Text = z.string().max(1000)

/** El costo solo existe en una entrada: en un ajuste es entrada inválida (TM5). */
export const MovementInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('entrada'), quantity: Text, cost: Text, note: Text }).strict(),
  z.object({ kind: z.enum(['conteo', 'merma', 'uso', 'otro']), quantity: Text, note: Text }).strict()
])
export type MovementInput = z.infer<typeof MovementInput>
export const SaveMovementInput = z.object({ id: Id, productId: Id, accepted: z.boolean(), movement: MovementInput }).strict()
export type SaveMovementInput = z.infer<typeof SaveMovementInput>
export const StockHistoryInput = z.object({ productId: Id, before: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional() }).strict()
export type StockHistoryInput = z.infer<typeof StockHistoryInput>

const milli = z.number().int()
const problem = z.string().optional()
export const SaveMovementResult = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), stockMilli: milli }),
  z.object({ status: z.literal('invalid'), fields: z.object({ quantity: problem, cost: problem, note: problem } satisfies Record<MovementField, typeof problem>) }),
  z.object({ status: z.literal('confirm'), warnings: z.array(z.enum(['cost-above-price', 'not-counted'])) }),
  z.object({ status: z.literal('inactive') }),
  z.object({ status: z.literal('already-saved') })
])
export type SaveMovementResult = z.infer<typeof SaveMovementResult>

export const StockMovement = z.object({
  seq: z.number().int(),
  kind: z.enum(HISTORY_KINDS),
  /** Folio de la venta, también al cancelarla o devolver; `null` en los demás movimientos (008 CA6, 009 CA4). */
  saleFolio: z.number().int().nullable(),
  changeMilli: milli,
  /** `null` en el primer movimiento: estaba «Sin contar». */
  beforeMilli: milli.nullable(),
  afterMilli: milli,
  costCents: z.number().int().nullable(),
  note: z.string().nullable(),
  actorName: z.string(),
  occurredAt: z.number().int()
})
export type StockMovement = z.infer<typeof StockMovement>
export const StockHistory = z.object({ movements: z.array(StockMovement).max(PAGE_SIZE), next: z.number().int().nullable() })
export type StockHistory = z.infer<typeof StockHistory>

interface StockChange {
  unit: Unit
  changeMilli: number
  beforeMilli: number | null
  afterMilli: number
  note?: string
}
/** `detail` de cada evento de existencias (CA13). Lo escribe el servicio y lo lee audit-text.ts. */
export interface StockAuditDetail {
  'stock.entry': StockChange & { costCents?: number }
  'stock.adjusted': StockChange & { reason: Exclude<MovementKind, 'entrada'> }
}
export type StockAction = keyof StockAuditDetail
