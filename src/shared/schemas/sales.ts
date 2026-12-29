import { z } from 'zod'
import { PAGE_SIZE } from '../domain/catalog-rules'
import { MAX_CENTS } from '../domain/money'
import { UNITS } from '../domain/quantity'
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

const Before = z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional()
/** Sin persona ni fecha: nadie puede pedir las de otro ni las de otro día (CA10, TM2). */
export const MySalesInput = z.object({ before: Before }).strict()
export type MySalesInput = z.infer<typeof MySalesInput>
export const SalesListInput = z.union([z.object({ day: z.iso.date().optional(), before: Before }).strict(), z.object({ search: Text }).strict()])
export type SalesListInput = z.infer<typeof SalesListInput>

export const Sale = z.object({
  folio: z.number().int(),
  occurredAt: z.number().int(),
  actorName: z.string(),
  method: z.enum(PAYMENT_METHODS),
  operationNumber: z.string().nullable(),
  totalCents: cents,
  receivedCents: cents.nullable(),
  lines: z.array(
    z.object({ code: z.string(), name: z.string(), unit: z.enum(UNITS), quantityMilli: z.number().int(), listPriceCents: cents, priceCents: cents, amountCents: cents })
  )
})
export type Sale = z.infer<typeof Sale>
export const SalesPage = z.object({
  sales: z.array(Sale).max(PAGE_SIZE),
  /** Folio de la última venta, para pedir las siguientes. */
  next: z.number().int().nullable(),
  /** Del día completo; `null` en una búsqueda. */
  day: z.object({ date: z.string(), count: z.number().int(), cashCents: cents, cardCents: cents }).nullable()
})
export type SalesPage = z.infer<typeof SalesPage>

/** `detail` del evento de una venta (CA14). Lo escribe el servicio y lo lee audit-text.ts. */
export interface SalesAuditDetail {
  'sale.completed': {
    totalCents: number
    method: PaymentMethod
    operationNumber?: string
    lines: number
    discounts?: { code: string; name: string; from: number; to: number }[]
  }
}
export type SalesAction = keyof SalesAuditDetail
