import type { DatabaseSync } from 'node:sqlite'
import { PAGE_SIZE } from '@shared/domain/catalog-rules'
import { lookupKey, lookupWords } from '@shared/domain/lookup-key'
import type { CatalogItem, CatalogOptions, Fitment, Product, SearchInput, SearchResult } from '@shared/schemas/catalog'

export interface CatalogQueries {
  search(input: SearchInput, options?: { inactive?: boolean }): SearchResult
  get(productId: string): Product | null
  options(): CatalogOptions
  nextCode(): string
}

interface ProductRow {
  id: string
  code: string
  name: string
  category_id: string
  category_name: string
  part_number: string | null
  brand: string | null
  size: string | null
  location: string | null
  notes: string | null
  price_cents: number
  cost_cents: number | null
  universal: number
  active: number
  unit: CatalogItem['unit']
  stock_milli: number | null
  min_milli: number | null
  last_movement: string | null
}
interface FitmentRow {
  product_id: string
  model_id: string
  make: string
  name: string
  year_from: number | null
  year_to: number | null
}

const toItem = (r: ProductRow, fitments: Fitment[]): CatalogItem => ({
  id: r.id,
  code: r.code,
  name: r.name,
  categoryName: r.category_name,
  partNumber: r.part_number,
  size: r.size,
  location: r.location,
  priceCents: r.price_cents,
  costCents: r.cost_cents,
  notes: r.notes,
  universal: r.universal === 1,
  active: r.active === 1,
  fitments,
  unit: r.unit,
  stockMilli: r.stock_milli,
  minMilli: r.min_milli,
  lastMovement: r.last_movement === null ? null : (JSON.parse(r.last_movement) as CatalogItem['lastMovement'])
})

/**
 * Lecturas del catálogo (CA1–CA4). El SQL es fijo y todo valor entra por parámetro; el texto se
 * compara literal con `instr` contra la clave normalizada, sin `LIKE` ni comodines (TM2).
 */
export function createCatalogQueries(db: DatabaseSync): CatalogQueries {
  function fitmentsOf(productIds: string[]): Map<string, Fitment[]> {
    const rows = db
      .prepare(
        `SELECT f.product_id, f.model_id, m.make, m.name, f.year_from, f.year_to
         FROM json_each(?) AS wanted
         JOIN product_fitments AS f ON f.product_id = wanted.value
         JOIN vehicle_models AS m ON m.id = f.model_id
         ORDER BY m.make_key, m.name_key, f.year_from`
      )
      .all(JSON.stringify(productIds)) as unknown as FitmentRow[]
    const byProduct = new Map<string, Fitment[]>(productIds.map((id) => [id, []]))
    for (const r of rows) byProduct.get(r.product_id)!.push({ modelId: r.model_id, make: r.make, model: r.name, yearFrom: r.year_from, yearTo: r.year_to })
    return byProduct
  }

  return {
    search(input, options = {}) {
      const text = input.text ?? ''
      const words = lookupWords(text)
      // Un texto sin letras ni números no encuentra nada (y no lista todo).
      if (text.trim() !== '' && words.length === 0) return { items: [], total: 0, universalTotal: 0, lowTotal: 0 }
      const filter = {
        $active: options.inactive ? 0 : 1,
        $words: JSON.stringify(words),
        $model: input.modelId ?? null,
        $year: input.year ?? null,
        $category: input.categoryId ?? null,
        $low: input.low ? 1 : 0
      }
      const totals = db
        .prepare(
          // «Por surtir»: agotado o en su mínimo o menos; sin contar o sin mínimo da NULL y no entra (004 CA9).
          `SELECT COALESCE(SUM($low = 0 OR low), 0) AS total, COALESCE(SUM(universal AND ($low = 0 OR low)), 0) AS universal, COALESCE(SUM(low), 0) AS low
           FROM (SELECT p.universal, COALESCE((p.stock_milli = 0 OR p.stock_milli <= p.min_milli), 0) AS low FROM products AS p
           WHERE p.active = $active
             AND ($category IS NULL OR p.category_id = $category)
             AND NOT EXISTS (SELECT 1 FROM json_each($words) AS w WHERE instr(p.search_key, w.value) = 0)
             AND ($model IS NULL OR p.universal = 1 OR EXISTS (
               SELECT 1 FROM product_fitments AS f WHERE f.product_id = p.id AND f.model_id = $model
                 AND ($year IS NULL OR ((f.year_from IS NULL OR f.year_from <= $year) AND (f.year_to IS NULL OR f.year_to >= $year))))))`
        )
        .get(filter) as { total: number; universal: number; low: number }
      const rows = db
        .prepare(
          `SELECT p.*, c.name AS category_name,
             (SELECT json_object('kind', m.kind, 'at', m.occurred_at) FROM stock_movements AS m WHERE m.product_id = p.id ORDER BY m.seq DESC LIMIT 1) AS last_movement
           FROM products AS p JOIN categories AS c ON c.id = p.category_id
           WHERE p.active = $active
             AND ($low = 0 OR (p.stock_milli = 0 OR p.stock_milli <= p.min_milli))
             AND ($category IS NULL OR p.category_id = $category)
             AND NOT EXISTS (SELECT 1 FROM json_each($words) AS w WHERE instr(p.search_key, w.value) = 0)
             AND ($model IS NULL OR p.universal = 1 OR EXISTS (
               SELECT 1 FROM product_fitments AS f WHERE f.product_id = p.id AND f.model_id = $model
                 AND ($year IS NULL OR ((f.year_from IS NULL OR f.year_from <= $year) AND (f.year_to IS NULL OR f.year_to >= $year)))))
           ORDER BY CASE WHEN $model IS NULL THEN 0 ELSE p.universal END,
             p.code_key IS $exact DESC, p.part_key IS $exact DESC, p.name_key, p.code_key
           LIMIT $limit OFFSET $offset`
        )
        .all({ ...filter, $exact: lookupKey(text), $limit: PAGE_SIZE, $offset: input.offset ?? 0 }) as unknown as ProductRow[]
      const fitments = fitmentsOf(rows.map((r) => r.id))
      return { items: rows.map((r) => toItem(r, fitments.get(r.id)!)), total: totals.total, universalTotal: totals.universal, lowTotal: totals.low }
    },

    get(productId) {
      const row = db
        .prepare(
          `SELECT p.*, c.name AS category_name,
             (SELECT json_object('kind', m.kind, 'at', m.occurred_at) FROM stock_movements AS m WHERE m.product_id = p.id ORDER BY m.seq DESC LIMIT 1) AS last_movement
           FROM products AS p JOIN categories AS c ON c.id = p.category_id WHERE p.id = ?`
        )
        .get(productId) as ProductRow | undefined
      if (!row) return null
      return { ...toItem(row, fitmentsOf([row.id]).get(row.id)!), categoryId: row.category_id, brand: row.brand }
    },

    options() {
      const categories = db
        .prepare('SELECT c.id, c.name, (SELECT COUNT(*) FROM products AS p WHERE p.category_id = c.id) AS products FROM categories AS c ORDER BY c.name_key')
        .all() as unknown as CatalogOptions['categories']
      const models = db
        .prepare(
          `SELECT m.id, m.kind, m.make, m.name, (SELECT COUNT(DISTINCT f.product_id) FROM product_fitments AS f WHERE f.model_id = m.id) AS products
           FROM vehicle_models AS m ORDER BY m.make_key, m.name_key`
        )
        .all() as unknown as CatalogOptions['models']
      return { categories: categories.map((c) => ({ ...c })), models: models.map((m) => ({ ...m })) }
    },

    nextCode() {
      // Solo cuentan los códigos de hasta 9 cifras: los de fábrica más largos no marcan la serie.
      const { last } = db.prepare("SELECT COALESCE(MAX(CAST(code AS INTEGER)), 0) AS last FROM products WHERE length(code) <= 9 AND code NOT GLOB '*[^0-9]*'").get() as { last: number }
      const taken = db.prepare('SELECT 1 FROM products WHERE code_key = ?')
      for (let next = last + 1; ; next++) {
        const code = String(next).padStart(4, '0')
        if (!taken.get(lookupKey(code))) return code
      }
    }
  }
}
