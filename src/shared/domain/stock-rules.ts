import { moneyProblem, tooLong } from './catalog-rules'
import { parseCents } from './money'
import { formatQuantity, MAX_MILLI, parseQuantity, problemText, type Unit } from './quantity'
import { RETURN_NAMES } from './returns-rules'

/** Reglas de un movimiento (CA3–CA6). Las usan el servicio del main, que manda, y la captura. */
export const MOVEMENT_KINDS = ['entrada', 'conteo', 'merma', 'uso', 'otro'] as const
export type MovementKind = (typeof MOVEMENT_KINDS)[number]
/** Los que se leen en un historial: una venta, una cancelación o una devolución nunca se capturan a mano (008 CA6, 009 CA4). */
export const HISTORY_KINDS = [...MOVEMENT_KINDS, 'venta', 'cancelacion', 'devolucion'] as const
export type HistoryKind = (typeof HISTORY_KINDS)[number]
export const NOTE_LIMIT = 200

export interface MovementDraft {
  kind: MovementKind
  quantity: string
  cost: string
  note: string
}
export type MovementField = 'quantity' | 'cost' | 'note'
export type MovementProblems = Partial<Record<MovementField, string>>
/** Lo que la cuenta necesita saber del producto. */
export interface StockState {
  unit: Unit
  /** `null` = «Sin contar». */
  stockMilli: number | null
}
export interface MovementCount {
  changeMilli: number
  afterMilli: number
}
export interface MovementValues extends MovementCount {
  costCents: number | null
  note: string | null
}
export type MovementCheck = { ok: true; values: MovementValues } | { ok: false; fields: MovementProblems }
export type StockWarning = 'cost-above-price' | 'not-counted'

/** La cuenta, o por qué la cantidad no vale. Desde «Sin contar» se parte de cero. */
function count({ kind, quantity }: Pick<MovementDraft, 'kind' | 'quantity'>, { unit, stockMilli }: StockState): MovementCount | string {
  const parsed = parseQuantity(quantity, unit)
  if (!parsed.ok) return problemText(parsed.problem, unit)
  const { milli } = parsed
  const before = stockMilli ?? 0
  if (kind === 'conteo') return { changeMilli: milli - before, afterMilli: milli }
  if (milli === 0) return 'Debe ser mayor que cero.'
  if (kind === 'entrada') return before + milli > MAX_MILLI ? 'La existencia no puede pasar de 99,999.' : { changeMilli: milli, afterMilli: before + milli }
  if (stockMilli === null) return 'Esta pieza no se ha contado. Haz primero un conteo.'
  if (stockMilli === 0) return 'No hay existencia: está agotada.'
  return milli > stockMilli ? `Solo hay ${formatQuantity(stockMilli, unit)}.` : { changeMilli: -milli, afterMilli: stockMilli - milli }
}

/** Cómo quedará la existencia; `null` mientras la cantidad no valga. No mira el costo ni la nota. */
export function countMovement(draft: Pick<MovementDraft, 'kind' | 'quantity'>, product: StockState): MovementCount | null {
  const result = count(draft, product)
  return typeof result === 'string' ? null : result
}

export function checkMovement(draft: MovementDraft, product: StockState): MovementCheck {
  const result = count(draft, product)
  const cost = draft.kind === 'entrada' ? moneyProblem(draft.cost) : undefined
  const note = tooLong(draft.note, NOTE_LIMIT) ?? (draft.kind === 'otro' && draft.note.trim() === '' ? 'Escribe qué pasó.' : undefined)
  if (typeof result === 'string' || cost || note) {
    return { ok: false, fields: { ...(typeof result === 'string' ? { quantity: result } : {}), ...(cost ? { cost } : {}), ...(note ? { note } : {}) } }
  }
  return { ok: true, values: { ...result, costCents: movementCost(draft), note: draft.note.trim() || null } }
}

/** Costo de una entrada en centavos; los ajustes no llevan costo. */
export function movementCost(draft: Pick<MovementDraft, 'kind' | 'cost'>): number | null {
  const cost = parseCents(draft.cost)
  return draft.kind === 'entrada' && cost.ok ? cost.cents : null
}

/** Avisos de una entrada que se puede guardar de todos modos. */
export function movementWarnings(draft: MovementDraft, product: StockState & { priceCents: number }): StockWarning[] {
  if (draft.kind !== 'entrada') return []
  const cost = movementCost(draft)
  return [...(product.stockMilli === null ? (['not-counted'] as const) : []), ...(cost !== null && cost > product.priceCents ? (['cost-above-price'] as const) : [])]
}

/** Cómo se lee cada tipo en la captura, el historial y el catálogo. */
export const MOVEMENT_NAMES: Record<HistoryKind, string> = { entrada: 'Entrada', conteo: 'Conteo', merma: 'Merma o daño', uso: 'Uso en el taller', otro: 'Otro', venta: 'Venta', ...RETURN_NAMES }

/** «Por surtir» (CA9): agotado o en su mínimo o menos. «Sin contar» nunca cuenta. */
export const isLowStock = ({ stockMilli, minMilli }: { stockMilli: number | null; minMilli: number | null }): boolean =>
  stockMilli !== null && (stockMilli === 0 || (minMilli !== null && stockMilli <= minMilli))
