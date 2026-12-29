import { moneyProblem } from './catalog-rules'
import { formatCents, lineAmount, MAX_CENTS, parseCents } from './money'
import { formatQuantity, MAX_MILLI, parseQuantity, problemText, quantityToInput, type Unit } from './quantity'

/** Reglas de la nota y del cobro (008 CA1–CA8, CA13). Las usan el servicio del main, que manda, y el mostrador. */
export const MAX_LINES = 100
export const PAYMENT_METHODS = ['efectivo', 'tarjeta'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]
export const METHOD_NAMES: Record<PaymentMethod, string> = { efectivo: 'Efectivo', tarjeta: 'Tarjeta' }

/** Lo que la nota sabe de una pieza. */
export interface NotePiece {
  productId: string
  code: string
  name: string
  unit: Unit
  priceCents: number
  /** `null` = «Sin costo», o quien vende no puede cambiar precios. */
  costCents: number | null
  /** `null` = «Sin contar». */
  stockMilli: number | null
  active: boolean
}
export interface NoteLine extends NotePiece {
  /** Como se escribió: una cantidad inválida se conserva con su aviso. */
  quantity: string
  /** Precio que fijó el administrador solo para esta venta (CA7). */
  ownPriceCents: number | null
}

/** Por qué una pieza no se puede vender; `undefined` si se puede. */
export function unavailable({ active, stockMilli }: Pick<NotePiece, 'active' | 'stockMilli'>): string | undefined {
  if (!active) return 'Ya no está a la venta'
  if (stockMilli === null) return 'Falta contarla'
  return stockMilli === 0 ? 'No hay para vender' : undefined
}
const IN_NOTE: Record<string, string> = {
  'Falta contarla': 'Falta contarla: el administrador debe registrar antes un conteo.',
  'No hay para vender': 'No hay para vender. Quítala de la nota.',
  'Ya no está a la venta': 'Ya no está a la venta. Quítala de la nota.'
}

/** Problema de un renglón, con lo que hay ahora de su pieza. */
export function lineProblem(line: Pick<NoteLine, 'active' | 'stockMilli' | 'unit' | 'quantity'>): string | undefined {
  const reason = unavailable(line)
  if (reason) return IN_NOTE[reason]
  const parsed = parseQuantity(line.quantity, line.unit)
  if (!parsed.ok) return problemText(parsed.problem, line.unit)
  if (parsed.milli === 0) return 'Debe ser mayor que cero.'
  return parsed.milli > line.stockMilli! ? `Solo hay ${formatQuantity(line.stockMilli!, line.unit)}.` : undefined
}

export type AddResult = { ok: true; lines: NoteLine[] } | { ok: false; reason: string }

/** Agrega una pieza; si ya está, suma a su renglón (CA1). */
export function addPiece(lines: readonly NoteLine[], piece: NotePiece): AddResult {
  const reason = unavailable(piece)
  if (reason) return { ok: false, reason: `${piece.name}: ${IN_NOTE[reason]!.replace(' Quítala de la nota.', '')}` }
  const stock = piece.stockMilli!
  const current = lines.find((line) => line.productId === piece.productId)
  if (!current) {
    if (lines.length >= MAX_LINES) return { ok: false, reason: `Una nota lleva como máximo ${MAX_LINES} piezas distintas.` }
    return { ok: true, lines: [...lines, { ...piece, quantity: quantityToInput(Math.min(1000, stock)), ownPriceCents: null }] }
  }
  const parsed = parseQuantity(current.quantity, piece.unit)
  if (!parsed.ok) return { ok: false, reason: `Corrige primero la cantidad de ${piece.name}.` }
  const milli = parsed.milli + 1000
  if (milli > stock || milli > MAX_MILLI) return { ok: false, reason: `Solo hay ${formatQuantity(stock, piece.unit)} de ${piece.name}.` }
  return { ok: true, lines: lines.map((line) => (line === current ? { ...line, ...piece, quantity: quantityToInput(milli) } : line)) }
}

export const chargedPrice = (line: Pick<NoteLine, 'priceCents' | 'ownPriceCents'>) => line.ownPriceCents ?? line.priceCents

/** Importe de un renglón; `null` mientras la cantidad no se entienda. */
export function lineCents(line: NoteLine): number | null {
  const parsed = parseQuantity(line.quantity, line.unit)
  return parsed.ok ? lineAmount(parsed.milli, chargedPrice(line)) : null
}
/** Suma de los importes ya redondeados que se entienden. */
export const noteTotal = (lines: readonly NoteLine[]) => lines.reduce((total, line) => total + (lineCents(line) ?? 0), 0)

export function noteProblem(lines: readonly NoteLine[]): string | undefined {
  if (lines.length === 0) return 'La nota está vacía.'
  if (noteTotal(lines) > MAX_CENTS) return `El total no puede pasar de ${formatCents(MAX_CENTS)}.`
  return lines.some(lineProblem) ? 'Corrige lo marcado antes de cobrar.' : undefined
}

export type CashCheck = { ok: true; receivedCents: number; changeCents: number } | { ok: false; problem: string; missingCents?: number }
export function checkCash(received: string, totalCents: number): CashCheck {
  const parsed = parseCents(received)
  if (!parsed.ok) return { ok: false, problem: moneyProblem(received) ?? 'Escribe con cuánto paga.' }
  const changeCents = parsed.cents - totalCents
  return changeCents < 0 ? { ok: false, problem: 'No alcanza para el total.', missingCents: -changeCents } : { ok: true, receivedCents: parsed.cents, changeCents }
}

/** De 6 a 12 cifras: el número de una tarjeta, más largo, nunca se acepta (P17, TM7). */
export function operationProblem(text: string): string | undefined {
  const typed = text.trim()
  if (typed === '') return 'Escribe el número de operación.'
  return /^[0-9]{6,12}$/.test(typed) ? undefined : 'Escribe de 6 a 12 cifras, sin espacios.'
}

export function ownPriceProblem(text: string): string | undefined {
  const parsed = parseCents(text)
  if (parsed.ok) return parsed.cents === 0 ? 'Debe ser mayor que $0.00.' : undefined
  return moneyProblem(text) ?? 'Escribe el precio.'
}

export const formatFolio = (seq: number) => `F-${String(seq).padStart(6, '0')}`

/** Folio («F-000124», «124») o número de operación; un número suelto puede ser cualquiera de los dos. */
export function parseSaleSearch(text: string): { folio: number; operation?: string } | null {
  const match = /^(f-)?([0-9]{1,12})$/i.exec(text.trim())
  const folio = match ? Number(match[2]) : 0
  if (!match || folio === 0) return null
  return match[1] || match[2]!.length < 6 ? { folio } : { folio, operation: match[2]! }
}

export interface PriceChange {
  name: string
  from: number
  to: number
}
/** La nota con los datos de ahora: la cantidad y el precio que fijó el administrador se conservan (CA8). */
export function refreshNote(lines: readonly NoteLine[], pieces: readonly NotePiece[]): { lines: NoteLine[]; priceChanges: PriceChange[] } {
  const priceChanges: PriceChange[] = []
  const updated = lines.map((line): NoteLine => {
    const now = pieces.find((piece) => piece.productId === line.productId)
    if (!now) return { ...line, active: false }
    if (now.priceCents !== line.priceCents && line.ownPriceCents === null) priceChanges.push({ name: now.name, from: line.priceCents, to: now.priceCents })
    return { ...line, ...now }
  })
  return { lines: updated, priceChanges }
}
export const changedText = (changes: readonly PriceChange[]) =>
  `${changes.map(({ name, from, to }) => `Cambió el precio de ${name}: de ${formatCents(from)} a ${formatCents(to)}.`).join(' ')} Revisa el total antes de cobrar.`

const two = (n: number) => String(n).padStart(2, '0')
/** Día de la PC, «2026-12-29»: el mismo que da el campo de fecha. */
export function dateOf(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}
