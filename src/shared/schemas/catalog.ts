import { z } from 'zod'
import { PAGE_SIZE, type ProductField } from '../domain/catalog-rules'
import { UNITS, type Unit } from '../domain/quantity'
import { MOVEMENT_KINDS } from '../domain/stock-rules'
import { Id } from './users'

// Topes contra abuso (TM6). Los límites de captura, con su mensaje por campo, están en
// src/shared/domain/catalog-rules.ts: un texto entre su límite y el tope vuelve como `invalid`.
const Text = z.string().max(1000)
const Year = z.number().int()

/** Los inactivos no tienen «Por surtir». */
export const SearchInactiveInput = z
  .object({
    text: z.string().max(100).optional(),
    modelId: Id.optional(),
    year: Year.min(1950).max(2200).optional(),
    categoryId: Id.optional(),
    offset: z.number().int().min(0).max(1_000_000).optional()
  })
  .strict()
export type SearchInactiveInput = z.infer<typeof SearchInactiveInput>
export const SearchInput = SearchInactiveInput.extend({ low: z.boolean().optional() }).strict()
export type SearchInput = z.infer<typeof SearchInput>

export const ProductInput = z
  .object({
    code: Text,
    name: Text,
    categoryId: z.union([Id, z.literal('')]),
    partNumber: Text,
    brand: Text,
    size: Text,
    location: Text,
    notes: Text,
    price: Text,
    cost: Text,
    unit: z.enum(UNITS),
    minimum: Text,
    universal: z.boolean(),
    fitments: z.array(z.object({ modelId: Id, yearFrom: Year.nullable(), yearTo: Year.nullable() }).strict()).max(500)
  })
  .strict()
export type ProductInput = z.infer<typeof ProductInput>
export const ProductIdInput = z.object({ productId: Id }).strict()
export const CreateProductInput = z.object({ product: ProductInput, accepted: z.boolean() }).strict()
export const UpdateProductInput = z.object({ productId: Id, product: ProductInput, accepted: z.boolean() }).strict()
export const SetProductActiveInput = z.object({ productId: Id, active: z.boolean() }).strict()
export const VehicleKind = z.enum(['moto', 'cuatrimoto'])
export type VehicleKind = z.infer<typeof VehicleKind>
export const SaveModelInput = z.object({ modelId: Id.optional(), kind: VehicleKind, make: Text, name: Text }).strict()
export const DeleteModelInput = z.object({ modelId: Id }).strict()
export const SaveCategoryInput = z.object({ categoryId: Id.optional(), name: Text }).strict()
export const DeleteCategoryInput = z.object({ categoryId: Id }).strict()

export const Fitment = z.object({ modelId: z.string(), make: z.string(), model: z.string(), yearFrom: z.number().int().nullable(), yearTo: z.number().int().nullable() })
export type Fitment = z.infer<typeof Fitment>
const cents = z.number().int()
export const CatalogItem = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  categoryName: z.string(),
  partNumber: z.string().nullable(),
  size: z.string().nullable(),
  location: z.string().nullable(),
  priceCents: cents,
  costCents: cents.nullable(),
  notes: z.string().nullable(),
  universal: z.boolean(),
  active: z.boolean(),
  fitments: z.array(Fitment),
  unit: z.enum(UNITS),
  /** En milésimas; `null` = «Sin contar». */
  stockMilli: z.number().int().nullable(),
  minMilli: z.number().int().nullable(),
  /** Parte del historial: `null` también para quien no puede verlo (004 CA11). */
  lastMovement: z.object({ kind: z.enum(MOVEMENT_KINDS), at: z.number().int() }).nullable()
})
export type CatalogItem = z.infer<typeof CatalogItem>
export const SearchResult = z.object({ items: z.array(CatalogItem).max(PAGE_SIZE), total: z.number().int(), universalTotal: z.number().int(), lowTotal: z.number().int() })
export type SearchResult = z.infer<typeof SearchResult>
export const Product = CatalogItem.extend({ categoryId: z.string(), brand: z.string().nullable() })
export type Product = z.infer<typeof Product>
export const GetProductResult = z.discriminatedUnion('status', [z.object({ status: z.literal('ok'), product: Product }), z.object({ status: z.literal('not-found') })])
export type GetProductResult = z.infer<typeof GetProductResult>

export const CategoryOption = z.object({ id: z.string(), name: z.string(), products: z.number().int() })
export type CategoryOption = z.infer<typeof CategoryOption>
export const ModelOption = z.object({ id: z.string(), kind: VehicleKind, make: z.string(), name: z.string(), products: z.number().int() })
export type ModelOption = z.infer<typeof ModelOption>
export const CatalogOptions = z.object({ categories: z.array(CategoryOption), models: z.array(ModelOption) })
export type CatalogOptions = z.infer<typeof CatalogOptions>
export const NextCode = z.object({ code: z.string() })
export type NextCode = z.infer<typeof NextCode>

const problem = z.string().optional()
const ProductProblems = z.object({
  code: problem,
  name: problem,
  categoryId: problem,
  partNumber: problem,
  brand: problem,
  size: problem,
  location: problem,
  notes: problem,
  price: problem,
  cost: problem,
  unit: problem,
  minimum: problem,
  fitments: problem
} satisfies Record<ProductField, typeof problem>)
export const ProductWarning = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('duplicate-part'), code: z.string(), name: z.string() }),
  z.object({ kind: z.literal('price-below-cost') })
])
export type ProductWarning = z.infer<typeof ProductWarning>
const refused = [
  z.object({ status: z.literal('invalid'), fields: ProductProblems }),
  z.object({ status: z.literal('duplicate-code'), code: z.string(), name: z.string(), active: z.boolean() }),
  z.object({ status: z.literal('confirm'), warnings: z.array(ProductWarning) })
] as const
const Ok = z.object({ status: z.literal('ok') })
const OkId = z.object({ status: z.literal('ok'), id: z.string() })
const InUse = z.object({ status: z.literal('in-use'), products: z.number().int() })
export const CreateProductResult = z.discriminatedUnion('status', [OkId, ...refused])
export type CreateProductResult = z.infer<typeof CreateProductResult>
export const UpdateProductResult = z.discriminatedUnion('status', [Ok, ...refused])
export type UpdateProductResult = z.infer<typeof UpdateProductResult>
export const SetProductActiveResult = Ok
export type SetProductActiveResult = z.infer<typeof SetProductActiveResult>
export const SaveModelResult = z.discriminatedUnion('status', [
  OkId,
  z.object({ status: z.literal('invalid'), fields: z.object({ make: problem, name: problem }) }),
  z.object({ status: z.literal('duplicate') })
])
export type SaveModelResult = z.infer<typeof SaveModelResult>
export const SaveCategoryResult = z.discriminatedUnion('status', [
  OkId,
  z.object({ status: z.literal('invalid'), fields: z.object({ name: problem }) }),
  z.object({ status: z.literal('duplicate') })
])
export type SaveCategoryResult = z.infer<typeof SaveCategoryResult>
export const DeleteListResult = z.discriminatedUnion('status', [Ok, InUse])
export type DeleteListResult = z.infer<typeof DeleteListResult>

/** Campo editado que se nombra en la bitácora; el precio, el costo y las compatibilidades van aparte. */
export type AuditedField = 'code' | 'name' | 'category' | 'partNumber' | 'brand' | 'size' | 'location' | 'notes' | 'unit' | 'minimum'

/** Valor de un campo antes y después, como texto; `null` es vacío. */
export interface FieldChange {
  from: string | null
  to: string | null
}

/**
 * `detail` de cada evento del catálogo (CA14): textos legibles en ese momento, nunca ids. Lo
 * escriben los servicios y lo lee src/renderer/audit/audit-text.ts.
 */
export interface CatalogAuditDetail {
  /** Los eventos anteriores a la 0.4.0 no llevan unidad ni mínimo. */
  'product.created': { priceCents: number; costCents: number | null; universal: boolean; fitments: string[]; unit?: Unit; minMilli?: number | null }
  'product.price-changed': { price?: { from: number; to: number }; cost?: { from: number | null; to: number | null } }
  /** Los eventos anteriores a la 0.4.1 solo dicen qué campos cambiaron, sin sus valores. */
  'product.updated': { fields: AuditedField[]; changes?: Partial<Record<AuditedField, FieldChange>>; fitments?: { from: string[]; to: string[] } }
  'product.deactivated': undefined
  'product.reactivated': undefined
  'model.created': undefined
  'model.updated': { from: string; to: string; models: number }
  'model.deleted': undefined
  'category.created': undefined
  'category.updated': { from: string; to: string }
  'category.deleted': undefined
}
export type CatalogAction = keyof CatalogAuditDetail
/** Rechazo de un repetido o de un elemento en uso (`result: 'rechazado'`). */
export interface CatalogRejection {
  reason: 'duplicate' | 'in-use'
  products?: number
}
