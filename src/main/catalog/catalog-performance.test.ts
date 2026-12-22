import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { lookupKey } from '@shared/domain/lookup-key'
import type { SearchInput } from '@shared/schemas/catalog'
import { inTransaction } from '../db/transaction'
import { newId } from '../db/ids'
import { createStockQueries } from '../stock/stock-queries'
import { createCatalogQueries } from './catalog-queries'
import { catalogBase, type CatalogBase } from './test-support'

// CA2, CA3, TM6: 5,000 productos, 300 modelos y 20,000 compatibilidades (volumen del plan de la 003).
// 004 CA8, CA9, TM8: más 100,000 movimientos.
const LIMIT_MS = process.env.CI ? 300 : 100
const NAMES = ['Balatas delanteras', 'Balata trasera', 'Llanta trasera', 'Balero de rueda', 'Filtro de aceite', 'Aceite 4T 20W50', 'Bujía', 'Cadena de tiempo', 'Tornillo allen', 'Junta de cabeza']

let base: CatalogBase
const models: string[] = []
const products: string[] = []
beforeAll(async () => {
  base = await catalogBase()
  const { db } = base
  const categories = (db.prepare('SELECT id FROM categories ORDER BY id').all() as { id: string }[]).map((c) => c.id)
  inTransaction(db, () => {
    for (let i = 0; i < 300; i++) models.push(base.addModel(`Marca ${i % 15}`, `Modelo ${i}`))
    const insert = db.prepare(
      `INSERT INTO products (id, code, code_key, name, name_key, category_id, part_number, part_key, size, price_cents, universal, search_key, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`
    )
    const fit = db.prepare('INSERT INTO product_fitments (id, product_id, model_id, year_from, year_to) VALUES (?, ?, ?, ?, ?)')
    for (let i = 1; i <= 5000; i++) {
      const id = newId()
      products.push(id)
      const code = String(i).padStart(4, '0')
      const name = `${NAMES[i % NAMES.length]} ${i % 97}`
      const part = `NP-${i * 7}`
      const size = `${80 + (i % 60)}/90-${10 + (i % 9)}`
      const universal = i % 21 === 0 ? 1 : 0
      insert.run(id, code, code, name, name.toLowerCase(), categories[i % categories.length]!, part, lookupKey(part), size, 100 + i, universal, [code, part, size, name].map(lookupKey).join('\n'))
      if (!universal) for (let k = 0; k < 4 + (i % 5 === 0 ? 1 : 0); k++) fit.run(newId(), id, models[(i * 13 + k * 37) % 300]!, 2005 + (i % 15), k % 2 ? null : 2012 + (i % 15))
    }
    const move = db.prepare(
      `INSERT INTO stock_movements (id, product_id, kind, change_milli, before_milli, after_milli, note, actor_user_id, actor_name, occurred_at)
       VALUES (?, ?, 'conteo', ?, ?, ?, 'nota de ejemplo', ?, 'Rosa', ?)`
    )
    db.exec('UPDATE products SET min_milli = 4000')
    for (let k = 0, before = 0; k < 20; k++) {
      const after = ((k * 7) % 11) * 1000
      for (const id of products) move.run(newId(), id, after - before, before, after, base.adminId, k)
      before = after
    }
    // Uno de cada tres termina por surtir y uno reúne un historial largo.
    products.forEach((id, i) => i % 3 !== 0 && move.run(newId(), id, 5000, 1000, 6000, base.adminId, 21))
    for (let k = 0; k < 2000; k++) move.run(newId(), products[0]!, k % 2 ? -1000 : 1000, k % 2 ? 2000 : 1000, k % 2 ? 1000 : 2000, base.adminId, 22)
  })
}, 20_000)
afterAll(() => base.db.close())

/** p95 de 200 repeticiones, en ms. */
function measure(name: string, run: (i: number) => void): number {
  const times = Array.from({ length: 200 }, (_, i) => {
    const start = performance.now()
    run(i)
    return performance.now() - start
  }).sort((a, b) => a - b)
  console.info(`${name}: p50 ${Math.round(times[99]!)} ms · p95 ${Math.round(times[189]!)} ms · máx ${Math.round(times[199]!)} ms`)
  return times[189]!
}

// Tope de duración del plan (20 s): con la PC ocupada, el de Vitest (5 s) cortaba la medición.
describe('rendimiento con el volumen del plan', { timeout: 20_000 }, () => {
  const texts = [undefined, 'balata', 'b', '90/90', 'np 70', '0123', 'filtro aceite', 'tornillo 12', 'nada que ver', '4t 20w50']
  const input = (i: number): SearchInput => ({
    text: texts[i % texts.length],
    ...(i % 3 === 0 ? { modelId: models[(i * 7) % 300] } : {}),
    ...(i % 6 === 0 ? { year: 2015 } : {}),
    offset: i % 4 === 0 ? 50 : 0
  })

  it(`200 búsquedas variadas: p95 < ${LIMIT_MS} ms`, () => {
    expect(base.count('products')).toBe(5000)
    expect(base.count('product_fitments')).toBeGreaterThanOrEqual(19_500)
    expect(base.count('stock_movements')).toBeGreaterThanOrEqual(100_000)
    const queries = createCatalogQueries(base.db)
    expect(measure('búsqueda', (i) => queries.search(input(i)))).toBeLessThan(LIMIT_MS)
  })

  it(`«Por surtir» y el historial: p95 < ${LIMIT_MS} ms`, () => {
    const queries = createCatalogQueries(base.db)
    expect(queries.search({ low: true }).total).toBe(1667)
    expect(measure('por surtir', (i) => queries.search({ ...input(i), low: true }))).toBeLessThan(LIMIT_MS)
    const stock = createStockQueries(base.db)
    expect(stock.history({ productId: products[0]! }).movements).toHaveLength(50)
    expect(measure('historial', (i) => stock.history({ productId: products[i % 2 ? 0 : i]! }))).toBeLessThan(LIMIT_MS)
  })
})
