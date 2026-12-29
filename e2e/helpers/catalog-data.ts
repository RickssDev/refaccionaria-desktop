/// <reference lib="dom" />
// Datos de ejemplo del catálogo para los e2e. No son del cliente.
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, type Page } from '@playwright/test'
import type { Api } from '../../src/shared/ipc/channels'
import type { ProductInput } from '../../src/shared/schemas/catalog'
import type { MovementInput } from '../../src/shared/schemas/stock'
import { lookupKey } from '../../src/shared/domain/lookup-key'

export const ADMIN = 'Rosa Méndez'
export const ADMIN_PW = 'Clave-Rosa-2026'
export const EMPLOYEE = 'Luis Ortega'
export const EMPLOYEE_PW = 'Clave-Luis-2026'

export const heading = (window: Page) => window.getByRole('heading', { level: 1 })
export const main = (window: Page) => window.getByRole('main')
export const searchBox = (window: Page) => window.getByRole('searchbox', { name: /Buscar por código/ })
export const vehicleBox = (window: Page) => window.getByRole('combobox', { name: /Moto o cuatrimoto/ })
export const pieces = (window: Page) => window.getByRole('group', { name: 'Elige una pieza' }).getByRole('radio')
/** Nombres de las piezas, en el orden de la lista. */
export const pieceNames = (window: Page) => window.locator('.p__name').allTextContents()
/** Renglón de una pieza, con sus acciones si está abierto. */
export const piece = (window: Page, name: string) => main(window).getByRole('listitem').filter({ has: window.getByRole('radio', { name, exact: true }) })

/** Espera a que la lista tenga exactamente estas piezas, en este orden. */
export const expectPieces = (window: Page, names: string[]) => expect.poll(() => pieceNames(window)).toEqual(names)

/** Un botón o una sección de la barra por su nombre completo. */
export const control = (window: Page, name: string | RegExp) => window.getByRole('button', { name, exact: true }).or(window.getByRole('link', { name, exact: true }))
/** Lo pulsa con el ratón y lo aparta, para no dejar nada resaltado. */
export async function act(window: Page, name: string | RegExp) {
  await control(window, name).click()
  await window.mouse.move(0, 0)
}
/** Pulsa varios en la misma tarea: el segundo llega antes de que la pantalla responda al primero. */
export const actTogether = (window: Page, ...names: string[]) =>
  window.evaluate((all) => {
    for (const name of all) [...document.querySelectorAll<HTMLElement>('button, a')].find((el) => el.textContent.trim() === name)!.click()
  }, names)

/** Abre una sección desde la barra y espera su título, que casi siempre es el mismo nombre. */
export async function openSection(window: Page, title: string, name = title) {
  await expect(heading(window)).toBeVisible()
  await act(window, name)
  await expect(heading(window)).toHaveText(title)
}

/** Alta directa por el puente: prepara datos, no es lo que se prueba. */
export async function seedCatalog(window: Page) {
  const result = await window.evaluate(async () => {
    const api = (globalThis as unknown as { api: Api }).api
    const data = <T,>(r: { ok: true; data: T } | { ok: false }): T => {
      if (!r.ok) throw new Error('no se pudieron preparar los datos')
      return r.data
    }
    const model = async (kind: 'moto' | 'cuatrimoto', make: string, name: string) => {
      const saved = data(await api.saveModel({ kind, make, name }))
      if (saved.status !== 'ok') throw new Error(`modelo ${name}: ${saved.status}`)
      return saved.id
    }
    const ft150 = await model('moto', 'Italika', 'FT150')
    const dt150 = await model('moto', 'Italika', 'DT150')
    const workman = await model('moto', 'Vento', 'Workman 150')
    const trx = await model('cuatrimoto', 'Honda', 'TRX 250')
    const { categories } = data(await api.getCatalogOptions())
    const add = async (category: string, over: Partial<ProductInput> & Pick<ProductInput, 'code' | 'name' | 'price'>) => {
      const product = { categoryId: categories.find((c) => c.name === category)!.id, partNumber: '', brand: '', size: '', location: '', notes: '', cost: '', unit: 'pieza' as const, minimum: '', universal: false, fitments: [], ...over }
      const saved = data(await api.createProduct({ product, accepted: true }))
      if (saved.status !== 'ok') throw new Error(`producto ${over.name}: ${JSON.stringify(saved)}`)
      return saved.id
    }
    const fit = (modelId: string, yearFrom: number | null = null, yearTo: number | null = null) => ({ modelId, yearFrom, yearTo })
    const products = {
      balatas: await add('Balatas', { code: '0003', name: 'Balatas delanteras', partNumber: 'BD-FT150', price: '185', location: 'A-2', fitments: [fit(ft150, 2019, 2024)] }),
      llanta: await add('Llantas', {
        code: '0007',
        name: 'Llanta trasera',
        partNumber: 'LT-9018',
        brand: 'Pirelli',
        size: '90/90-18',
        location: 'C-1',
        price: '1890.50',
        cost: '610',
        notes: 'Lleva cámara.',
        minimum: '4',
        fitments: [fit(ft150, 2019, 2024), fit(dt150, 2018, 2023), fit(workman)]
      }),
      junta: await add('Piezas de motor', { code: '0015', name: 'Junta de cabeza', size: '62 mm', price: '75', fitments: [fit(ft150, 2017, 2018)] }),
      aceite: await add('Aceites', { code: '0021', name: 'Aceite 4T 1 L', size: '20W-50', price: '165', location: 'E-1', universal: true }),
      bujia: await add('Piezas de motor', { code: '0033', name: 'Bujía', price: '65' })
    }
    return { models: { ft150, dt150, workman, trx }, products }
  })
  return result
}

/** Un movimiento por el puente: prepara datos, no es lo que se prueba. */
export async function seedMovement(window: Page, productId: string, movement: MovementInput, times = 1) {
  await window.evaluate(
    async ({ productId, movement, times }) => {
      const { api } = globalThis as unknown as { api: Api }
      for (let i = 0; i < times; i++) {
        const saved = await api.saveMovement({ id: crypto.randomUUID(), productId, accepted: true, movement })
        if (!saved.ok || saved.data.status !== 'ok') throw new Error(`movimiento: ${JSON.stringify(saved)}`)
      }
    },
    { productId, movement, times }
  )
}
export const counted = (quantity: string): MovementInput => ({ kind: 'conteo', quantity, note: '' })

/** Una venta en efectivo por el puente: prepara datos, no es lo que se prueba. */
export async function seedSale(window: Page, productId: string, quantity = '1') {
  await window.evaluate(
    async ({ productId, quantity }) => {
      const { api } = globalThis as unknown as { api: Api }
      const quote = await api.quoteSale({ productIds: [productId] })
      if (!quote.ok) throw new Error('sin precio')
      const saved = await api.completeSale({ id: crypto.randomUUID(), lines: [{ productId, quantity, seenPriceCents: quote.data.pieces[0]!.priceCents }], payment: { method: 'efectivo', received: '99999' } })
      if (!saved.ok || saved.data.status !== 'ok') throw new Error(`venta: ${JSON.stringify(saved)}`)
    },
    { productId, quantity }
  )
}

/** 5,000 productos, 300 modelos, 20,000 compatibilidades y 100,000 movimientos directo en la base (volumen del plan). */
export function seedLargeCatalog(userDataDir: string) {
  const db = new DatabaseSync(join(userDataDir, 'data', 'refaccionaria.sqlite'))
  try {
    db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON; BEGIN IMMEDIATE')
    const categories = (db.prepare('SELECT id FROM categories').all() as { id: string }[]).map((c) => c.id)
    const names = ['Balatas delanteras', 'Llanta trasera', 'Balero de rueda', 'Filtro de aceite', 'Cadena de tiempo', 'Tornillo allen', 'Junta de cabeza']
    const models: string[] = []
    const model = db.prepare("INSERT INTO vehicle_models (id, kind, make, make_key, name, name_key, created_at, updated_at) VALUES (?, 'moto', ?, ?, ?, ?, 1, 1)")
    for (let i = 0; i < 300; i++) {
      const id = randomUUID()
      const [make, name] = [`Marca ${i % 15}`, `Modelo ${i}`]
      model.run(id, make, lookupKey(make), name, lookupKey(name))
      models.push(id)
    }
    const product = db.prepare(
      `INSERT INTO products (id, code, code_key, name, name_key, category_id, part_number, part_key, price_cents, search_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`
    )
    const fitment = db.prepare('INSERT INTO product_fitments (id, product_id, model_id, year_from, year_to) VALUES (?, ?, ?, ?, NULL)')
    const products: string[] = []
    for (let i = 1; i <= 5000; i++) {
      const id = randomUUID()
      products.push(id)
      const code = String(i).padStart(4, '0')
      const name = `${names[i % names.length]} ${i}`
      const part = `NP-${i}`
      product.run(id, code, code, name, name.toLowerCase(), categories[i % categories.length]!, part, lookupKey(part), 100 + i, [code, part, name].map(lookupKey).join('\n'))
      for (let k = 0; k < 4; k++) fitment.run(randomUUID(), id, models[(i * 13 + k * 37) % 300]!, 2005 + (i % 15))
    }
    const actor = db.prepare('SELECT id, name FROM users LIMIT 1').get() as { id: string; name: string }
    const move = db.prepare(
      "INSERT INTO stock_movements (id, product_id, kind, change_milli, before_milli, after_milli, actor_user_id, actor_name, occurred_at) VALUES (?, ?, 'conteo', ?, ?, ?, ?, ?, ?)"
    )
    db.exec('UPDATE products SET min_milli = 4000')
    for (let k = 1; k <= 20; k++) for (const [i, id] of products.entries()) move.run(randomUUID(), id, (i % 9) * (k === 1 ? 1000 : 0), k === 1 ? 0 : (i % 9) * 1000, (i % 9) * 1000, actor.id, actor.name, k)
    db.exec('COMMIT')
  } finally {
    db.close()
  }
}
