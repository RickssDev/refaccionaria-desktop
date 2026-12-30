import { moneyProblem, requiredTextProblem } from './catalog-rules'
import { parseCents } from './money'
import type { Unit } from './quantity'
import { cardProblem, REASON_MAX } from './returns-rules'
import { dateOf } from './sales-rules'

/** Reglas de gastos, otros ingresos y cuentas (010). Las usan el main, que manda, y la captura. */
export const ENTRY_KINDS = ['gasto', 'ingreso'] as const
export type EntryKind = (typeof ENTRY_KINDS)[number]
export const ENTRY_METHODS = ['efectivo', 'tarjeta', 'transferencia'] as const
export type EntryMethod = (typeof ENTRY_METHODS)[number]
export const ENTRY_METHOD_NAMES: Record<EntryMethod, string> = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia' }
/** Tipos fijos, en el orden en que se eligen. Los mismos valen en la base (0007). */
export const CATEGORIES = {
  gasto: [
    { id: 'renta', name: 'Renta' },
    { id: 'luz-agua-telefono', name: 'Luz, agua y teléfono' },
    { id: 'herramienta', name: 'Herramienta y equipo' },
    { id: 'transporte', name: 'Transporte y envíos' },
    { id: 'terminal', name: 'Comisiones de la terminal' },
    { id: 'reparaciones', name: 'Reparaciones del local' },
    { id: 'impuestos', name: 'Impuestos y trámites' },
    { id: 'otro', name: 'Otro' }
  ],
  ingreso: [
    { id: 'mano-de-obra', name: 'Mano de obra' },
    { id: 'servicio', name: 'Servicio' },
    { id: 'otro', name: 'Otro' }
  ]
} as const satisfies Record<EntryKind, readonly { id: string; name: string }[]>
export const CONCEPT_MIN = 3
export const CONCEPT_MAX = 100
export const PERIODS = ['hoy', 'semana', 'mes'] as const
export type Period = (typeof PERIODS)[number]

/** Como se escribió; vacío si no se ha elegido. */
export interface EntryDraft {
  kind: EntryKind
  category: string
  date: string
  concept: string
  amount: string
  method: string
}
export interface EntryValues {
  category: string
  date: string
  concept: string
  amountCents: number
  method: EntryMethod
}
export type EntryField = 'amount' | 'date' | 'category' | 'concept' | 'method'
export type EntryProblems = Partial<Record<EntryField, string>>
export interface Totals {
  soldCents: number
  otherCents: number
  returnedCents: number
  costCents: number
  damagedCents: number
  wasteCents: number
  useCents: number
  expensesCents: number
}
export interface MissingPiece {
  code: string
  name: string
  unit: Unit
  quantityMilli: number
}

/** ¿Es un día que existe, escrito AAAA-MM-DD? */
export function isDay(text: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (!match) return false
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number]
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}
const FIRST_DAY = '2000-01-01'
function dayProblem(text: string): string | undefined {
  if (!isDay(text)) return 'Elige una fecha.'
  return text < FIRST_DAY ? 'Elige una fecha del 2000 en adelante.' : undefined
}

const categoriesOf = (kind: EntryKind): readonly { id: string; name: string }[] => CATEGORIES[kind]
/** Un tipo que ya no está en la lista se enseña como se guardó. */
export const categoryName = (kind: EntryKind, id: string): string => categoriesOf(kind).find((c) => c.id === id)?.name ?? id

function textProblem(text: string, max: number, empty: string): string | undefined {
  const problem = requiredTextProblem(text, max, empty)
  if (problem) return problem
  return [...text.trim()].length < CONCEPT_MIN ? `Escribe al menos ${CONCEPT_MIN} caracteres.` : cardProblem(text)
}
/** Por qué se quita (CA3). */
export const removalProblem = (reason: string): string | undefined => textProblem(reason, REASON_MAX, 'Escribe por qué se quita.')

/** `today`: el día de la PC. Todos los problemas a la vez, uno por campo (CA9). */
export function checkEntry(draft: EntryDraft, today: string): { ok: true; values: EntryValues } | { ok: false; fields: EntryProblems } {
  const income = draft.kind === 'ingreso'
  const fields: EntryProblems = {}
  const money = parseCents(draft.amount)
  if (!money.ok) fields.amount = moneyProblem(draft.amount) ?? 'Escribe cuánto fue.'
  else if (money.cents === 0) fields.amount = 'Debe ser mayor que $0.00.'
  const day = dayProblem(draft.date) ?? (draft.date > today ? 'No puede ser después de hoy.' : undefined)
  if (day) fields.date = day
  if (!categoriesOf(draft.kind).some((c) => c.id === draft.category)) fields.category = 'Elige un tipo.'
  const concept = textProblem(draft.concept, CONCEPT_MAX, income ? 'Escribe qué se cobró.' : 'Escribe en qué se gastó.')
  if (concept) fields.concept = concept
  const method = ENTRY_METHODS.find((m) => m === draft.method)
  if (!method) fields.method = income ? 'Elige cómo se cobró.' : 'Elige cómo se pagó.'
  if (!money.ok || !method || Object.keys(fields).length > 0) return { ok: false, fields }
  return { ok: true, values: { category: draft.category, date: draft.date, concept: draft.concept.trim(), amountCents: money.cents, method } }
}

/** Las fechas de un periodo, incluidas: la semana va de lunes a domingo y el mes, completo (CA2). */
export function periodRange(period: Period, today: string): { from: string; to: string } {
  const [year, month, day] = today.split('-').map(Number) as [number, number, number]
  const date = (m: number, d: number) => dateOf(new Date(year, m, d).getTime())
  if (period === 'mes') return { from: date(month - 1, 1), to: date(month, 0) }
  if (period === 'hoy') return { from: today, to: today }
  const monday = day - ((new Date(year, month - 1, day).getDay() + 6) % 7)
  return { from: date(month - 1, monday), to: date(month - 1, monday + 6) }
}
export function rangeProblems(from: string, to: string): { from?: string; to?: string } {
  const start = dayProblem(from)
  const end = dayProblem(to) ?? (!start && to < from ? 'No puede ser antes de «Desde».' : undefined)
  return { ...(start ? { from: start } : {}), ...(end ? { to: end } : {}) }
}

/** Piezas perdidas: dañadas en una devolución, merma y uso del taller (CA6). */
export const lostCents = (t: Totals): number => t.damagedCents + t.wasteCents + t.useCents
/** Lo que quedó; negativo si se perdió (CA4). */
export const leftCents = (t: Totals): number => t.soldCents + t.otherCents - t.returnedCents - t.costCents - lostCents(t) - t.expensesCents
