import { z } from 'zod'
import { PAGE_SIZE } from '../domain/catalog-rules'
import { ENTRY_KINDS, ENTRY_METHODS, PERIODS, type EntryMethod, type EntryValues } from '../domain/ledger-rules'
import { UNITS } from '../domain/quantity'
import { Id } from './users'

// Topes contra abuso (TM6). Los límites de captura, con su mensaje por campo, están en
// src/shared/domain/ledger-rules.ts: un texto entre su límite y el tope vuelve como `invalid`.
const Short = z.string().max(100)
const Long = z.string().max(1000)
const Version = z.number().int().min(1).max(9999)
const cents = z.number().int()

/** Un periodo hecho, que resuelve el main con la fecha de la PC, o dos fechas como se eligieron. */
export const LedgerGetInput = z.union([z.object({ period: z.enum(PERIODS) }).strict(), z.object({ from: Short, to: Short }).strict()])
export type LedgerGetInput = z.infer<typeof LedgerGetInput>

export const LedgerEntry = z.object({
  /** El apunte; no cambia al corregirlo. */
  entryId: z.string(),
  /** La versión que se ve: al corregir o quitar se manda de vuelta. */
  version: Version,
  kind: z.enum(ENTRY_KINDS),
  category: z.string(),
  date: z.string(),
  concept: z.string(),
  amountCents: cents,
  method: z.enum(ENTRY_METHODS),
  removed: z.object({ reason: z.string(), actorName: z.string() }).nullable()
})
export type LedgerEntry = z.infer<typeof LedgerEntry>
/** Última fila vista: su fecha y su orden. */
export const LedgerCursor = z.object({ date: z.iso.date(), seq: z.number().int().positive().max(Number.MAX_SAFE_INTEGER) }).strict()
export type LedgerCursor = z.infer<typeof LedgerCursor>
export const LedgerListInput = z.object({ from: z.iso.date(), to: z.iso.date(), before: LedgerCursor }).strict()
export type LedgerListInput = z.infer<typeof LedgerListInput>
export const LedgerPage = z.object({ entries: z.array(LedgerEntry).max(PAGE_SIZE), next: LedgerCursor.nullable() })
export type LedgerPage = z.infer<typeof LedgerPage>

const problem = z.string().optional()
/** Piezas que se enseñan de las que no tienen costo; `count` las cuenta todas. */
export const MISSING_MAX = 100
export const Ledger = LedgerPage.extend({
  status: z.literal('ok'),
  from: z.string(),
  to: z.string(),
  totals: z.object({ soldCents: cents, otherCents: cents, returnedCents: cents, costCents: cents, damagedCents: cents, wasteCents: cents, useCents: cents, expensesCents: cents }),
  /** Gastos por tipo, de mayor a menor; solo los que tienen. */
  categories: z.array(z.object({ category: z.string(), cents })),
  missing: z.object({ count: z.number().int(), pieces: z.array(z.object({ code: z.string(), name: z.string(), unit: z.enum(UNITS), quantityMilli: z.number().int() })).max(MISSING_MAX) })
})
export type Ledger = z.infer<typeof Ledger>
export const LedgerGetResult = z.discriminatedUnion('status', [Ledger, z.object({ status: z.literal('invalid'), fields: z.object({ from: problem, to: problem }) })])
export type LedgerGetResult = z.infer<typeof LedgerGetResult>

const entry = z.object({ kind: z.enum(ENTRY_KINDS), category: Short, date: Short, concept: Long, amount: Short, method: Short }).strict()
/** Anotar, o corregir si trae `replaces`. `id`: de esta captura; confirmar dos veces no la guarda otra vez. */
export const LedgerSaveInput = z.object({ id: Id, entry, replaces: z.object({ entryId: Id, version: Version }).strict().optional() }).strict()
export type LedgerSaveInput = z.infer<typeof LedgerSaveInput>
export const LedgerSaveResult = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok') }),
  z.object({ status: z.literal('invalid'), fields: z.object({ amount: problem, date: problem, category: problem, concept: problem, method: problem }) }),
  /** Ya no es la última versión, o ya se quitó. */
  z.object({ status: z.literal('changed') }),
  z.object({ status: z.literal('already-saved') })
])
export type LedgerSaveResult = z.infer<typeof LedgerSaveResult>
export const LedgerRemoveInput = z.object({ id: Id, entryId: Id, version: Version, reason: Long }).strict()
export type LedgerRemoveInput = z.infer<typeof LedgerRemoveInput>
export const LedgerRemoveResult = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok') }),
  z.object({ status: z.literal('invalid'), fields: z.object({ reason: problem }) }),
  z.object({ status: z.literal('changed') }),
  z.object({ status: z.literal('already-saved') })
])
export type LedgerRemoveResult = z.infer<typeof LedgerRemoveResult>

interface Change<T> {
  from: T
  to: T
}
interface CorrectionDetail {
  changes: { category?: Change<string>; date?: Change<string>; concept?: Change<string>; amountCents?: Change<number>; method?: Change<EntryMethod> }
}
type RemovalDetail = EntryValues & { reason: string }
/** `detail` de los eventos de cuentas (CA11). Lo escribe el servicio y lo lee audit-text.ts. */
export interface LedgerAuditDetail {
  'expense.created': EntryValues
  'expense.corrected': CorrectionDetail
  'expense.removed': RemovalDetail
  'income.created': EntryValues
  'income.corrected': CorrectionDetail
  'income.removed': RemovalDetail
}
export type LedgerAction = keyof LedgerAuditDetail
