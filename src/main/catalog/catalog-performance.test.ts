import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { lookupKey } from '@shared/domain/lookup-key'
import type { SearchInput } from '@shared/schemas/catalog'
import { inTransaction } from '../db/transaction'
import { newId } from '../db/ids'
import { createCatalogQueries } from './catalog-queries'
import { catalogBase, type CatalogBase } from './test-support'

// CA2, CA3, TM6: 5,000 productos, 300 modelos y 20,000 compatibilidades (volumen del plan).
const LIMIT_MS = process.env.CI ? 300 : 100
const NAMES = ['Balatas delanteras', 'Balata trasera', 'Llanta trasera', 'Balero de rueda', 'Filtro de aceite', 'Aceite 4T 20W50', 'Bujía', 'Cadena de tiempo', 'Tornillo allen', 'Junta de cabeza']

let base: CatalogBase
const models: string[] = []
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
      const code = String(i).padStart(4, '0')
      const name = `${NAMES[i % NAMES.length]} ${i % 97}`
      const part = `NP-${i * 7}`
      const size = `${80 + (i % 60)}/90-${10 + (i % 9)}`
      const universal = i % 21 === 0 ? 1 : 0
      insert.run(id, code, code, name, name.toLowerCase(), categories[i % categories.length]!, part, lookupKey(part), size, 100 + i, universal, [code, part, size, name].map(lookupKey).join('\n'))
      if (!universal) for (let k = 0; k < 4 + (i % 5 === 0 ? 1 : 0); k++) fit.run(newId(), id, models[(i * 13 + k * 37) % 300]!, 2005 + (i % 15), k % 2 ? null : 2012 + (i % 15))
    }
  })
}, 20_000)
afterAll(() => base.db.close())

describe('rendimiento de la búsqueda', () => {
  it(`200 consultas variadas con el volumen del plan: p95 < ${LIMIT_MS} ms`, () => {
    expect(base.count('products')).toBe(5000)
    expect(base.count('product_fitments')).toBeGreaterThanOrEqual(19_500)
    const queries = createCatalogQueries(base.db)
    const texts = [undefined, 'balata', 'b', '90/90', 'np 70', '0123', 'filtro aceite', 'tornillo 12', 'nada que ver', '4t 20w50']
    const times: number[] = []
    for (let i = 0; i < 200; i++) {
      const input: SearchInput = { text: texts[i % texts.length], ...(i % 3 === 0 ? { modelId: models[(i * 7) % 300] } : {}), ...(i % 6 === 0 ? { year: 2015 } : {}), offset: i % 4 === 0 ? 50 : 0 }
      const start = performance.now()
      queries.search(input)
      times.push(performance.now() - start)
    }
    times.sort((a, b) => a - b)
    const p95 = times[189]!
    console.info(`búsqueda: p50 ${Math.round(times[99]!)} ms · p95 ${Math.round(p95)} ms · máx ${Math.round(times[199]!)} ms`)
    expect(p95).toBeLessThan(LIMIT_MS)
    // Tope de duración del plan (20 s): con la PC ocupada, el de Vitest (5 s) cortaba la medición.
  }, 20_000)
})
