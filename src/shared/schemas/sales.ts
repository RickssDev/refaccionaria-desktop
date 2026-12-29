import { z } from 'zod'
import { PAGE_SIZE } from '../domain/catalog-rules'
import { MAX_CENTS } from '../domain/money'
import { UNITS, type Unit } from '../domain/quantity'
import { CONDITIONS, RETURN_KINDS, type Condition } from '../domain/returns-rules'
import { MAX_LINES, PAYMENT_METHODS, type PaymentMethod } from '../domain/sales-rules'
import { Id } from './users'

// Topes contra abuso (TM8). Los límites de captura, con su mensaje por campo, están en
// src/shared/domain/sales-rules.ts: un texto entre su límite y el tope vuelve como `invalid`.
const Text = z.string().max(100)
const Price = z.number().int().min(1).max(MAX_CENTS)

const line = z.object({ productId: Id, quantity: Text, /** Precio del catálogo que vio quien vende. */ seenPriceCents: Price }).strict()
const payment = z.discriminatedUnion('method', [
  z.object({ method: z.literal('efectivo'), received: Text }).strict(),
  z.object({ method: z.literal('tarjeta'), operationNumber: Text }).strict()
])
const linesOf = <T extends z.ZodType<{ productId: string }>>(item: T) =>
  z
    .array(item)
    .min(1)
    .max(MAX_LINES)
    .refine((lines) => new Set(lines.map((l) => l.productId)).size === lines.length)

/** Una venta al precio del catálogo: enviar otro precio es entrada inválida (CA11, TM1). */
export const CompleteSaleInput = z.object({ id: Id, lines: linesOf(line), payment }).strict()
export type CompleteSaleInput = z.infer<typeof CompleteSaleInput>
/** Una venta con algún precio distinto: solo por el canal del administrador (CA7). */
export const CompleteDiscountedInput = z.object({ id: Id, lines: linesOf(line.extend({ priceCents: Price.optional() })), payment }).strict()
export type CompleteDiscountedInput = z.infer<typeof CompleteDiscountedInput>

const cents = z.number().int()
export const SalePiece = z.object({
  productId: z.string(),
  code: z.string(),
  name: z.string(),
  unit: z.enum(UNITS),
  priceCents: cents,
  /** `null` también para quien no puede cambiar precios. */
  costCents: cents.nullable(),
  stockMilli: z.number().int().nullable(),
  active: z.boolean()
})
export type SalePiece = z.infer<typeof SalePiece>
export const QuoteInput = z.object({ productIds: z.array(Id).max(MAX_LINES) }).strict()
export const QuoteResult = z.object({ pieces: z.array(SalePiece) })
export type QuoteResult = z.infer<typeof QuoteResult>

const problem = z.string().optional()
export const CompleteSaleResult = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), folio: z.number().int(), totalCents: cents, changeCents: cents.nullable() }),
  z.object({
    status: z.literal('invalid'),
    fields: z.object({ received: problem, operationNumber: problem, total: problem }),
    lines: z.array(z.object({ productId: z.string(), problem: z.string() }))
  }),
  /** Cambió el precio, la existencia o el estado de alguna pieza: datos actuales de todas. */
  z.object({ status: z.literal('changed'), pieces: z.array(SalePiece) }),
  z.object({ status: z.literal('operation-used'), folio: z.number().int() }),
  z.object({ status: z.literal('already-saved') })
])
export type CompleteSaleResult = z.infer<typeof CompleteSaleResult>

const backLine = z.object({ position: z.number().int().min(1).max(MAX_LINES), condition: z.enum(CONDITIONS) }).strict()
const backLinesOf = <T extends z.ZodType<{ position: number }>>(item: T) =>
  z
    .array(item)
    .min(1)
    .max(MAX_LINES)
    .refine((lines) => new Set(lines.map((l) => l.position)).size === lines.length)
const Folio = z.number().int().positive().max(Number.MAX_SAFE_INTEGER)
/** Cancelar o devolver (009). Sin importes: el dinero lo calcula el main (TM5). Los límites con mensaje están en returns-rules.ts. */
export const ReturnInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('devolucion'), id: Id, folio: Folio, lines: backLinesOf(backLine.extend({ quantity: Text })), reason: z.string().max(1000) }).strict(),
  z.object({ kind: z.literal('cancelacion'), id: Id, folio: Folio, lines: backLinesOf(backLine), reason: z.string().max(1000) }).strict()
])
export type ReturnInput = z.infer<typeof ReturnInput>
export const ReturnResult = z.discriminatedUnion('status', [
  /** `returnedCents`: todo lo regresado de la venta, con esta. */
  z.object({ status: z.literal('ok'), refundCents: cents, saleTotalCents: cents, returnedCents: cents }),
  z.object({ status: z.literal('invalid'), fields: z.object({ reason: problem, lines: problem }), lines: z.array(z.object({ position: z.number().int(), problem: z.string() })) }),
  /** Solo se cancela completa una venta sin devoluciones (CA1). */
  z.object({ status: z.literal('has-returns') }),
  z.object({ status: z.literal('already-saved') })
])
export type ReturnResult = z.infer<typeof ReturnResult>

const Seq = z.number().int().positive().max(Number.MAX_SAFE_INTEGER)
/** Última fila vista: hora, si era venta o devolución, y su número. */
export const ListCursor = z.object({ at: z.number().int().max(Number.MAX_SAFE_INTEGER), kind: z.enum(['venta', 'devolucion']), seq: Seq }).strict()
export type ListCursor = z.infer<typeof ListCursor>
const Before = ListCursor.optional()
/** Sin persona ni fecha: nadie puede pedir las de otro ni las de otro día (CA10, TM2). */
export const MySalesInput = z.object({ before: Before }).strict()
export type MySalesInput = z.infer<typeof MySalesInput>
export const SalesListInput = z.union([z.object({ day: z.iso.date().optional(), before: Before }).strict(), z.object({ search: Text }).strict()])
export type SalesListInput = z.infer<typeof SalesListInput>

export const SaleReturn = z.object({
  seq: Seq,
  kind: z.enum(RETURN_KINDS),
  occurredAt: z.number().int(),
  totalCents: cents,
  /** `null` para el empleado: ni el motivo ni quién lo hizo (CA8, TM2). */
  reason: z.string().nullable(),
  actorName: z.string().nullable(),
  lines: z.array(z.object({ position: z.number().int(), code: z.string(), name: z.string(), unit: z.enum(UNITS), quantityMilli: z.number().int(), amountCents: cents, condition: z.enum(CONDITIONS) }))
})
export type SaleReturn = z.infer<typeof SaleReturn>
export const Sale = z.object({
  folio: z.number().int(),
  occurredAt: z.number().int(),
  actorName: z.string(),
  method: z.enum(PAYMENT_METHODS),
  operationNumber: z.string().nullable(),
  totalCents: cents,
  receivedCents: cents.nullable(),
  lines: z.array(
    z.object({ position: z.number().int(), code: z.string(), name: z.string(), unit: z.enum(UNITS), quantityMilli: z.number().int(), listPriceCents: cents, priceCents: cents, amountCents: cents })
  ),
  /** De la más reciente a la más antigua. */
  returns: z.array(SaleReturn)
})
export type Sale = z.infer<typeof Sale>
/** Una fila de «Ventas»: una venta, o dinero que se regresó de una venta de ese día o de otro (CA7). */
export const SalesEntry = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('venta'), sale: Sale }),
  z.object({ kind: z.literal('devolucion'), folio: z.number().int(), soldAt: z.number().int(), back: SaleReturn })
])
export type SalesEntry = z.infer<typeof SalesEntry>
export const SalesPage = z.object({
  entries: z.array(SalesEntry).max(PAGE_SIZE),
  next: ListCursor.nullable(),
  /** Del día completo; `null` en una búsqueda. */
  day: z
    .object({
      date: z.string(),
      count: z.number().int(),
      cashCents: cents,
      cardCents: cents,
      /** Lo que se regresó ese día, siempre en efectivo; `null` para el empleado. */
      returned: z.object({ cents, cancellations: z.number().int(), returns: z.number().int() }).nullable()
    })
    .nullable()
})
export type SalesPage = z.infer<typeof SalesPage>

interface ReturnDetail {
  refundCents: number
  /** Cómo se pagó la venta; lo regresado es siempre en efectivo. */
  saleMethod: PaymentMethod
  reason: string
  lines: { code: string; name: string; unit: Unit; quantityMilli: number; condition: Condition }[]
}
/** `detail` de los eventos de ventas (008 CA14, 009 CA12). Lo escriben los servicios y lo lee audit-text.ts. */
export interface SalesAuditDetail {
  'sale.cancelled': ReturnDetail
  'sale.returned': ReturnDetail
  'sale.completed': {
    totalCents: number
    method: PaymentMethod
    operationNumber?: string
    lines: number
    discounts?: { code: string; name: string; from: number; to: number }[]
  }
}
export type SalesAction = keyof SalesAuditDetail
