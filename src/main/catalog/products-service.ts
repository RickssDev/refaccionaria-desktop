import { checkProduct, type ProductProblems, type ProductValues } from '@shared/domain/catalog-rules'
import { fitmentTexts, maxYear } from '@shared/domain/fitment'
import { lookupKey } from '@shared/domain/lookup-key'
import { comparableKey } from '@shared/domain/password-rules'
import { formatQuantity } from '@shared/domain/quantity'
import type {
  AuditedField,
  CatalogAuditDetail,
  CreateProductResult,
  Fitment,
  ProductInput,
  ProductWarning,
  SetProductActiveResult,
  UpdateProductResult
} from '@shared/schemas/catalog'
import type { OperationContext } from '../auth/auth-service'
import { newId } from '../db/ids'
import { inTransaction } from '../db/transaction'
import { createCatalogContext, type CatalogDeps, type Target } from './catalog-context'
import { createCatalogQueries } from './catalog-queries'

export type { CatalogDeps } from './catalog-context'

export interface ProductsService {
  create(input: { product: ProductInput; accepted: boolean }, ctx?: OperationContext): CreateProductResult
  update(input: { productId: string; product: ProductInput; accepted: boolean }, ctx?: OperationContext): UpdateProductResult
  setActive(input: { productId: string; active: boolean }, ctx?: OperationContext): SetProductActiveResult
}

type Refused = Extract<CreateProductResult, { status: 'invalid' | 'duplicate-code' | 'confirm' }>

export const targetOf = (id: string | null, product: { code: string; name: string }): Target => ({ kind: 'producto', id, name: `${product.code} · ${product.name}` })
const searchKey = (v: ProductValues) => [v.code, v.partNumber, v.size, v.name, v.brand].map((text) => lookupKey(text ?? '')).join('\n')
const sameFitments = (a: readonly { modelId: string; yearFrom: number | null; yearTo: number | null }[], b: typeof a) => {
  const key = (list: typeof a) => JSON.stringify(list.map((f) => `${f.modelId}|${f.yearFrom}|${f.yearTo}`).sort())
  return key(a) === key(b)
}
const compatibilityTexts = (product: { universal: boolean; fitments: readonly Fitment[] }) => (product.universal ? ['Universal'] : fitmentTexts(product.fitments))

/** Lo que decía cada campo auditado, legible en ese momento y sin ids (P15). */
const auditedTexts = (p: NonNullable<ReturnType<ReturnType<typeof createCatalogQueries>['get']>>): Record<AuditedField, string | null> => ({
  code: p.code,
  name: p.name,
  category: p.categoryName,
  partNumber: p.partNumber,
  brand: p.brand,
  size: p.size,
  location: p.location,
  notes: p.notes,
  unit: p.unit,
  minimum: p.minMilli === null ? null : formatQuantity(p.minMilli, p.unit)
})

/**
 * Productos del catálogo (CA5–CA8, CA11). El main repite todas las reglas de la pantalla (TM5) y
 * cada cambio va con su evento en la misma transacción (CA14, TM4).
 */
export function createProductsService(deps: CatalogDeps): ProductsService {
  const { db, clock, operation } = createCatalogContext(deps)
  const queries = createCatalogQueries(db)

  /** Lo que solo sabe la base: categoría y modelos existentes, código repetido y avisos. */
  function check(product: ProductInput, accepted: boolean, ownId: string | null): { values: ProductValues } | { refused: Refused } {
    const checked = checkProduct(product, maxYear(new Date(clock())))
    if (!checked.ok) return { refused: { status: 'invalid', fields: checked.fields } }
    const { values } = checked

    const fields: ProductProblems = {}
    if (!db.prepare('SELECT 1 FROM categories WHERE id = ?').get(values.categoryId)) fields.categoryId = 'Esa categoría ya no existe. Elige otra.'
    // Con existencia ya contada, cambiar la unidad le cambiaría el sentido al historial (004 CA2).
    if (ownId && db.prepare('SELECT 1 FROM products WHERE id = ? AND unit <> ? AND stock_milli IS NOT NULL').get(ownId, values.unit)) fields.unit = 'Ya tiene movimientos: la unidad no se puede cambiar.'
    const missing = db
      .prepare('SELECT 1 FROM json_each(?) AS wanted WHERE NOT EXISTS (SELECT 1 FROM vehicle_models AS m WHERE m.id = wanted.value)')
      .get(JSON.stringify(values.fitments.map((f) => f.modelId)))
    if (missing) fields.fitments = 'Una de las motos ya no existe. Quítala y vuelve a agregarla.'
    if (Object.keys(fields).length > 0) return { refused: { status: 'invalid', fields } }

    const owner = db.prepare('SELECT code, name, active FROM products WHERE code_key = ? AND id IS NOT ?').get(lookupKey(values.code), ownId) as
      | { code: string; name: string; active: number }
      | undefined
    if (owner) return { refused: { status: 'duplicate-code', code: owner.code, name: owner.name, active: owner.active === 1 } }

    const warnings: ProductWarning[] = []
    const partKey = lookupKey(values.partNumber ?? '')
    const samePart = partKey
      ? (db.prepare('SELECT code, name FROM products WHERE part_key = ? AND id IS NOT ? ORDER BY active DESC, code_key LIMIT 1').get(partKey, ownId) as { code: string; name: string } | undefined)
      : undefined
    if (samePart) warnings.push({ kind: 'duplicate-part', code: samePart.code, name: samePart.name })
    if (values.costCents !== null && values.priceCents < values.costCents) warnings.push({ kind: 'price-below-cost' })
    if (warnings.length > 0 && !accepted) return { refused: { status: 'confirm', warnings } }
    return { values }
  }

  const columns = (v: ProductValues, now: number) => ({
    $code: v.code,
    $code_key: lookupKey(v.code),
    $name: v.name,
    $name_key: comparableKey(v.name), // conserva los espacios: es el orden de la lista
    $category_id: v.categoryId,
    $part_number: v.partNumber,
    $part_key: lookupKey(v.partNumber ?? '') || null,
    $brand: v.brand,
    $size: v.size,
    $location: v.location,
    $notes: v.notes,
    $price_cents: v.priceCents,
    $cost_cents: v.costCents,
    $unit: v.unit,
    $min_milli: v.minMilli,
    $universal: v.universal ? 1 : 0,
    $search_key: searchKey(v),
    $now: now
  })
  function replaceFitments(productId: string, v: ProductValues, now: number) {
    db.prepare('DELETE FROM product_fitments WHERE product_id = ?').run(productId)
    const insert = db.prepare('INSERT INTO product_fitments (id, product_id, model_id, year_from, year_to) VALUES (?, ?, ?, ?, ?)')
    for (const f of v.fitments) insert.run(newId(now), productId, f.modelId, f.yearFrom, f.yearTo)
  }
  function existing(productId: string) {
    const product = queries.get(productId)
    if (!product) throw new Error('Producto inexistente')
    return product
  }

  return {
    create({ product, accepted }, ctx = {}) {
      const op = operation(ctx)
      const result = inTransaction(db, (): CreateProductResult => {
        const checked = check(product, accepted, null)
        if ('refused' in checked) {
          if (checked.refused.status === 'duplicate-code') op.reject('product.created', targetOf(null, { code: product.code.trim(), name: product.name.trim() }), { reason: 'duplicate' })
          return checked.refused
        }
        const { values } = checked
        const now = clock()
        const id = newId(now)
        db.prepare(
          `INSERT INTO products (id, code, code_key, name, name_key, category_id, part_number, part_key, brand, size, location, notes, price_cents, cost_cents, unit, min_milli, universal, search_key, created_at, updated_at)
           VALUES ($id, $code, $code_key, $name, $name_key, $category_id, $part_number, $part_key, $brand, $size, $location, $notes, $price_cents, $cost_cents, $unit, $min_milli, $universal, $search_key, $now, $now)`
        ).run({ $id: id, ...columns(values, now) })
        replaceFitments(id, values, now)
        const saved = existing(id)
        op.record('product.created', targetOf(id, saved), {
          priceCents: saved.priceCents,
          costCents: saved.costCents,
          universal: saved.universal,
          fitments: compatibilityTexts(saved),
          unit: saved.unit,
          minMilli: saved.minMilli
        })
        return { status: 'ok', id }
      })
      op.flushLogs()
      return result
    },

    update({ productId, product, accepted }, ctx = {}) {
      const op = operation(ctx)
      const result = inTransaction(db, (): UpdateProductResult => {
        const before = existing(productId)
        const checked = check(product, accepted, productId)
        if ('refused' in checked) {
          if (checked.refused.status === 'duplicate-code') op.reject('product.updated', targetOf(productId, before), { reason: 'duplicate' })
          return checked.refused
        }
        const { values } = checked
        const compared: [AuditedField, boolean][] = [
          ['code', before.code !== values.code],
          ['name', before.name !== values.name],
          ['category', before.categoryId !== values.categoryId],
          ['partNumber', before.partNumber !== values.partNumber],
          ['brand', before.brand !== values.brand],
          ['size', before.size !== values.size],
          ['location', before.location !== values.location],
          ['notes', before.notes !== values.notes],
          ['unit', before.unit !== values.unit],
          ['minimum', before.minMilli !== values.minMilli]
        ]
        const fields = compared.filter(([, differs]) => differs).map(([field]) => field)
        const money: CatalogAuditDetail['product.price-changed'] = {
          ...(before.priceCents !== values.priceCents ? { price: { from: before.priceCents, to: values.priceCents } } : {}),
          ...(before.costCents !== values.costCents ? { cost: { from: before.costCents, to: values.costCents } } : {})
        }
        const moneyFields = Object.keys(money)
        const compatibility = before.universal !== values.universal || !sameFitments(before.fitments, values.fitments)
        if (fields.length === 0 && moneyFields.length === 0 && !compatibility) return { status: 'ok' }

        const now = clock()
        db.prepare(
          `UPDATE products SET code = $code, code_key = $code_key, name = $name, name_key = $name_key, category_id = $category_id, part_number = $part_number,
             part_key = $part_key, brand = $brand, size = $size, location = $location, notes = $notes, price_cents = $price_cents, cost_cents = $cost_cents,
             unit = $unit, min_milli = $min_milli, universal = $universal, search_key = $search_key, updated_at = $now
           WHERE id = $id`
        ).run({ $id: productId, ...columns(values, now) })
        if (compatibility) replaceFitments(productId, values, now)
        const after = existing(productId)
        const target = targetOf(productId, after)
        if (moneyFields.length > 0) op.record('product.price-changed', target, money, { fields: moneyFields.join(',') })
        if (fields.length > 0 || compatibility) {
          const fitments = compatibility ? { fitments: { from: compatibilityTexts(before), to: compatibilityTexts(after) } } : {}
          const [from, to] = [auditedTexts(before), auditedTexts(after)]
          const changes = fields.length > 0 ? { changes: Object.fromEntries(fields.map((field) => [field, { from: from[field], to: to[field] }])) } : {}
          op.record('product.updated', target, { fields, ...changes, ...fitments }, { fields: [...fields, ...(compatibility ? ['fitments'] : [])].join(',') })
        }
        return { status: 'ok' }
      })
      op.flushLogs()
      return result
    },

    setActive({ productId, active }, ctx = {}) {
      const op = operation(ctx)
      inTransaction(db, () => {
        const product = existing(productId)
        if (product.active === active) return
        db.prepare('UPDATE products SET active = ?, updated_at = ? WHERE id = ?').run(active ? 1 : 0, clock(), productId)
        op.record(active ? 'product.reactivated' : 'product.deactivated', targetOf(productId, product), undefined)
      })
      op.flushLogs()
      return { status: 'ok' }
    }
  }
}
