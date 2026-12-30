import { requiredTextProblem } from './catalog-rules'
import { lineAmount } from './money'
import { formatQuantity, parseQuantity, problemText, type Unit } from './quantity'

/** Reglas de cancelar y devolver (009 CA1–CA6, CA11). Las usan el servicio del main, que manda, y la captura. */
export const RETURN_KINDS = ['cancelacion', 'devolucion'] as const
export type ReturnKind = (typeof RETURN_KINDS)[number]
export const RETURN_NAMES: Record<ReturnKind, string> = { cancelacion: 'Cancelación', devolucion: 'Devolución' }
export const CONDITIONS = ['buena', 'danada'] as const
export type Condition = (typeof CONDITIONS)[number]
export const CONDITION_NAMES: Record<Condition, string> = { buena: 'Buena', danada: 'Dañada' }
export const REASON_MIN = 3
export const REASON_MAX = 200

/** Un renglón de la venta: no cambia. */
export interface SoldLine {
  position: number
  unit: Unit
  quantityMilli: number
  /** El que se cobró, no el del catálogo (CA2). */
  priceCents: number
  amountCents: number
}
export interface ReturnedLine {
  position: number
  quantityMilli: number
  amountCents: number
}
export interface ReturnDraftLine {
  position: number
  /** Como se escribió. */
  quantity: string
  condition: Condition | null
}
export interface ReturnValue extends ReturnedLine {
  condition: Condition
}
export interface ReturnProblems {
  fields: { reason?: string; lines?: string }
  lines: { position: number; problem: string }[]
}
export type ReturnCheck = { ok: true; reason: string; refundCents: number; lines: ReturnValue[] } | ({ ok: false } & ReturnProblems)

/** Lo que ya se devolvió de un renglón, en todas sus devoluciones. */
export function returnedOf(position: number, returned: readonly ReturnedLine[]): { quantityMilli: number; amountCents: number } {
  const mine = returned.filter((line) => line.position === position)
  return { quantityMilli: mine.reduce((sum, l) => sum + l.quantityMilli, 0), amountCents: mine.reduce((sum, l) => sum + l.amountCents, 0) }
}
export const leftOf = (sold: SoldLine, returned: readonly ReturnedLine[]): number => sold.quantityMilli - returnedOf(sold.position, returned).quantityMilli

/** Dinero de una parte: lo de todo lo devuelto hasta ahora menos lo ya regresado. Así las partes suman lo cobrado, al centavo (CA3). */
export function refundOf(sold: SoldLine, returned: readonly ReturnedLine[], quantityMilli: number): number {
  const before = returnedOf(sold.position, returned)
  const all = before.quantityMilli + quantityMilli
  return (all === sold.quantityMilli ? sold.amountCents : lineAmount(all, sold.priceCents)) - before.amountCents
}

/** Trece cifras o más, aunque lleven espacios o guiones, pueden ser el número de una tarjeta: no se guardan (P17). */
const CARD_LIKE = /\p{Nd}(?:[^\p{L}\p{Nd}]*\p{Nd}){12}/u
export const cardProblem = (text: string): string | undefined => (CARD_LIKE.test(text) ? 'Quita ese número: parece el de una tarjeta.' : undefined)
export function reasonProblem(text: string): string | undefined {
  const problem = requiredTextProblem(text, REASON_MAX, 'Escribe por qué se regresa.')
  if (problem) return problem
  if ([...text.trim()].length < REASON_MIN) return `Escribe al menos ${REASON_MIN} caracteres.`
  return cardProblem(text)
}

/** Cuánto regresa, en milésimas, o por qué no vale. */
function quantityOf(text: string, sold: SoldLine, left: number): number | string {
  if (left === 0) return 'Ya se devolvió completa.'
  if (text.trim() === '') return 'Escribe cuánto regresa.'
  const parsed = parseQuantity(text, sold.unit)
  if (!parsed.ok) return problemText(parsed.problem, sold.unit)
  if (parsed.milli === 0) return 'Debe ser mayor que cero.'
  return parsed.milli > left ? `Solo ${left === 1000 ? 'queda' : 'quedan'} ${formatQuantity(left, sold.unit)} por devolver.` : parsed.milli
}
/** Importe mientras se escribe; `null` si la cantidad no vale. */
export function draftRefund(sold: SoldLine, returned: readonly ReturnedLine[], quantity: string): number | null {
  const milli = quantityOf(quantity, sold, leftOf(sold, returned))
  return typeof milli === 'number' ? refundOf(sold, returned, milli) : null
}
/** Un renglón sin cantidad ni estado no regresa. */
export const isTouched = (line: Pick<ReturnDraftLine, 'quantity' | 'condition'>): boolean => line.quantity.trim() !== '' || line.condition !== null

export function checkReturn(draft: { lines: readonly ReturnDraftLine[]; reason: string }, sold: readonly SoldLine[], returned: readonly ReturnedLine[]): ReturnCheck {
  const lines: ReturnValue[] = []
  const problems: ReturnProblems['lines'] = []
  const touched = draft.lines.filter(isTouched)
  for (const { position, quantity, condition } of touched) {
    const line = sold.find((l) => l.position === position)
    const milli = line ? quantityOf(quantity, line, leftOf(line, returned)) : 'Esa pieza no es de esta venta.'
    if (typeof milli === 'string') problems.push({ position, problem: milli })
    else if (condition === null) problems.push({ position, problem: 'Elige si está buena o dañada.' })
    else lines.push({ position, quantityMilli: milli, amountCents: refundOf(line!, returned, milli), condition })
  }
  const reason = reasonProblem(draft.reason)
  const none = touched.length === 0 ? 'Escribe cuánto regresa de al menos una pieza.' : undefined
  if (reason || none || problems.length > 0) return { ok: false, fields: { ...(reason ? { reason } : {}), ...(none ? { lines: none } : {}) }, lines: problems }
  return { ok: true, reason: draft.reason.trim(), refundCents: lines.reduce((sum, l) => sum + l.amountCents, 0), lines }
}

/** Cómo está una venta (CA1, CA2, CA8): no se guarda, se deduce de sus devoluciones. */
export type SaleState = 'Cancelada' | 'Devuelta' | 'Con devolución'
export function saleState(sold: readonly SoldLine[], returns: readonly { kind: ReturnKind; lines: readonly ReturnedLine[] }[]): SaleState | null {
  if (returns.length === 0) return null
  if (returns.some((r) => r.kind === 'cancelacion')) return 'Cancelada'
  const lines = returns.flatMap((r) => r.lines)
  return sold.every((line) => leftOf(line, lines) === 0) ? 'Devuelta' : 'Con devolución'
}
