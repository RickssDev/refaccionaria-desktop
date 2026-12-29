import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { newId } from '../../db/ids'
import { buildChannels } from '../../bootstrap'
import { catalogBase, type CatalogBase } from '../../catalog/test-support'
import { registerChannels } from '../registry'

let base: CatalogBase
let call: (name: string, ...args: unknown[]) => Promise<{ ok: boolean; data?: Record<string, unknown>; error?: { code: string } }>
let as: (role: 'admin' | 'empleado') => void

beforeEach(async () => {
  base = await catalogBase()
  const setup = buildChannels({ status: { version: '0.3.0', schemaVersion: 4, state: 'ready' }, db: base.db, logger: base.logger, quit: () => undefined })
  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  registerChannels(setup.definitions, {
    ipc: { handle: (name, listener) => void handlers.set(name, listener) },
    logger: base.logger,
    getSession: setup.getSession,
    isTrustedSender: () => true,
    onDenied: setup.onDenied
  })
  const employeeId = newId()
  base.db.prepare("INSERT INTO users (id, name, name_key, role, password_hash, created_at, updated_at) VALUES (?, 'Luis', 'luis', 'empleado', 'x', 1, 1)").run(employeeId)
  as = (role) => setup.sessions!.start({ userId: role === 'admin' ? base.adminId : employeeId, role, mustChangePassword: false })
  call = async (name, ...args) => {
    const handler = handlers.get(name)
    expect(handler, `falta el canal ${name}`).toBeDefined()
    return (await handler!({}, ...args)) as Awaited<ReturnType<typeof call>>
  }
  as('admin')
})
afterEach(() => base.db.close())

const INVALID = { ok: false, error: { code: 'INVALID_INPUT' } }
const id = '019b4000-0000-7000-8000-0000000000ff'

async function createProduct(over = {}) {
  const result = await call('catalog:create-product', { product: base.product(over), accepted: false })
  expect(result).toMatchObject({ ok: true, data: { status: 'ok' } })
  return result.data!.id as string
}

describe('canales catalog:* (CA12, CA13)', () => {
  it('recorrido completo: el resultado de negocio llega en data', async () => {
    const model = (await call('catalog:save-model', { kind: 'moto', make: 'Italika', name: 'FT150' })).data!.id as string
    const category = (await call('catalog:save-category', { name: 'Frenos' })).data!.id as string
    expect((await call('catalog:next-code')).data).toEqual({ code: '0001' })
    const product = await createProduct({ categoryId: category, fitments: [{ modelId: model, yearFrom: 2019, yearTo: null }] })
    expect((await call('catalog:search', { text: 'balatas', modelId: model, year: 2020 })).data).toMatchObject({ total: 1, universalTotal: 0, items: [{ id: product, priceCents: 18500 }] })
    expect((await call('catalog:get', { productId: product })).data).toMatchObject({ status: 'ok', product: { categoryName: 'Frenos' } })
    expect((await call('catalog:options')).data).toMatchObject({ models: [{ id: model, products: 1 }] })
    expect((await call('catalog:update-product', { productId: product, product: base.product({ categoryId: category, price: '200' }), accepted: false })).data).toEqual({ status: 'ok' })
    expect((await call('catalog:delete-category', { categoryId: category })).data).toEqual({ status: 'in-use', products: 1 })
    expect((await call('catalog:delete-model', { modelId: model })).data).toEqual({ status: 'ok' })
    expect((await call('catalog:set-active', { productId: product, active: false })).data).toEqual({ status: 'ok' })
    expect((await call('catalog:search', {})).data).toMatchObject({ total: 0 })
    expect((await call('catalog:search-inactive', {})).data).toMatchObject({ total: 1 })
  })

  it('tras una venta, el catálogo y la ficha siguen respondiendo y dicen cuál fue el último movimiento (008 CA6)', async () => {
    const product = base.piece('0103', { priceCents: 100, stockMilli: 5000 })
    await call('sale:complete', { id: newId(), lines: [{ productId: product, quantity: '1', seenPriceCents: 100 }], payment: { method: 'efectivo', received: '1' } })
    expect(await call('catalog:search', {})).toMatchObject({ ok: true, data: { items: [{ stockMilli: 4000, lastMovement: { kind: 'venta' } }] } })
    expect(await call('catalog:get', { productId: product })).toMatchObject({ ok: true, data: { product: { lastMovement: { kind: 'venta' } } } })
    expect(await call('stock:history', { productId: product })).toMatchObject({ ok: true, data: { movements: [{ kind: 'venta', saleFolio: 1 }, { kind: 'conteo', saleFolio: null }] } })
    await call('sale:return', { kind: 'cancelacion', id: newId(), folio: 1, lines: [{ position: 1, condition: 'buena' }], reason: 'Cobro equivocado' })
    expect(await call('catalog:search', {})).toMatchObject({ ok: true, data: { items: [{ stockMilli: 5000, lastMovement: { kind: 'cancelacion' } }] } })
    expect(await call('stock:history', { productId: product })).toMatchObject({ ok: true, data: { movements: [{ kind: 'cancelacion', saleFolio: 1, changeMilli: 1000 }, { kind: 'venta' }, { kind: 'conteo' }] } })
    as('empleado')
    expect(await call('catalog:search', {})).toMatchObject({ ok: true, data: { items: [{ lastMovement: null }] } })
  })

  it('rechaza tipos, argumentos de más y lo que pasa del tope, sin tocar la base (TM2, TM5, TM6)', async () => {
    const product = base.product()
    const bad: [string, unknown][] = [
      ['catalog:search', { text: 5 }],
      ['catalog:search', { text: 'a'.repeat(101) }],
      ['catalog:search', { modelId: "x' OR 1=1" }],
      ['catalog:search', { year: '2020' }],
      ['catalog:search', { offset: -1 }],
      ['catalog:search', { limit: 100000 }],
      ['catalog:search-inactive', { categoryId: 'no' }],
      ['catalog:search-inactive', { low: true }],
      ['catalog:search', { low: 1 }],
      ['catalog:create-product', { product: { ...product, unit: 'kilo' }, accepted: false }],
      ['catalog:create-product', { product: { ...product, minimum: 4 }, accepted: false }],
      ['catalog:create-product', { product: { ...product, stockMilli: 5000 }, accepted: false }],
      ['catalog:get', { productId: '1; DROP TABLE products' }],
      ['catalog:get', {}],
      ['catalog:create-product', { product }],
      ['catalog:create-product', { product: { ...product, price: 185 }, accepted: false }],
      ['catalog:create-product', { product: { ...product, priceCents: 1 }, accepted: false }],
      ['catalog:create-product', { product: { ...product, notes: 'a'.repeat(1001) }, accepted: false }],
      ['catalog:create-product', { product: { ...product, fitments: Array.from({ length: 501 }, () => ({ modelId: id, yearFrom: null, yearTo: null })) }, accepted: false }],
      ['catalog:create-product', { product: { ...product, fitments: [{ modelId: id, yearFrom: 2019.5, yearTo: null }] }, accepted: false }],
      ['catalog:create-product', { product, accepted: false, actorId: id }],
      ['catalog:update-product', { product, accepted: true }],
      ['catalog:set-active', { productId: id, active: 'no' }],
      ['catalog:save-model', { kind: 'carro', make: 'X', name: 'Y' }],
      ['catalog:save-model', { kind: 'moto', make: 'a'.repeat(1001), name: 'Y' }],
      ['catalog:delete-model', { modelId: null }],
      ['catalog:save-category', { name: ['x'] }],
      ['catalog:delete-category', {}]
    ]
    for (const [name, input] of bad) expect(await call(name, input), `${name} ${JSON.stringify(input).slice(0, 80)}`).toMatchObject(INVALID)
    expect(await call('catalog:search', {}, {})).toMatchObject(INVALID)
    expect(base.count('products')).toBe(0)
    expect(base.events()).toEqual([])
  })

  it('un texto entre su límite y el tope vuelve con el error en su campo, no como fallo', async () => {
    const result = await call('catalog:create-product', { product: base.product({ name: 'a'.repeat(1000) }), accepted: false })
    expect(result).toEqual({ ok: true, data: { status: 'invalid', fields: { name: 'Usa como máximo 80 caracteres.' } } })
    expect((await call('catalog:save-category', { name: 'c'.repeat(41) })).data).toEqual({ status: 'invalid', fields: { name: 'Usa como máximo 40 caracteres.' } })
  })

  it('un empleado que pide la ficha de un inactivo recibe not-found y queda registrado (TM1)', async () => {
    const product = await createProduct()
    as('empleado')
    expect((await call('catalog:get', { productId: product })).data).toMatchObject({ status: 'ok' })
    as('admin')
    await call('catalog:set-active', { productId: product, active: false })
    expect((await call('catalog:get', { productId: product })).data).toMatchObject({ status: 'ok', product: { active: false } })
    as('empleado')
    const before = base.events().length
    expect((await call('catalog:get', { productId: product })).data).toEqual({ status: 'not-found' })
    expect(base.events().slice(before)).toMatchObject([{ action: 'access.denied', actor_name: 'Luis', result: 'rechazado', detail: { channel: 'catalog:get' } }])
    expect(base.logs.at(-2)).toMatchObject({ level: 'warn', message: 'access.denied', fields: { context: { channel: 'catalog:get' } } })
    expect((await call('catalog:get', { productId: id })).data).toEqual({ status: 'not-found' })
    expect(base.events()).toHaveLength(before + 1)
  })

  it('un empleado no puede cambiar nada aunque llame al canal (TM1)', async () => {
    const product = await createProduct()
    as('empleado')
    const before = base.count('products')
    for (const [name, input] of [
      ['catalog:create-product', { product: base.product({ code: '0002' }), accepted: true }],
      ['catalog:update-product', { productId: product, product: base.product({ price: '1' }), accepted: true }],
      ['catalog:set-active', { productId: product, active: false }],
      ['catalog:save-category', { name: 'X' }]
    ] as const)
      expect(await call(name, input), name).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } })
    expect(base.count('products')).toBe(before)
    expect((await call('catalog:get', { productId: product })).data).toMatchObject({ product: { priceCents: 18500, active: true } })
  })

  it('existencia, unidad y mínimo llegan a los dos roles; el último movimiento, solo al administrador (004 CA11, TM2)', async () => {
    const product = await createProduct({ unit: 'litro', minimum: '2.5' })
    base.stock(product, { stockMilli: 2000, kind: 'merma', at: 7 })
    const shown = { id: product, unit: 'litro', minMilli: 2500, stockMilli: 2000 }
    const read = async () => [(await call('catalog:search', { low: true })).data, (await call('catalog:get', { productId: product })).data] as [{ items: unknown[]; lowTotal: number }, { product: unknown }]
    const [adminList, adminSheet] = await read()
    expect(adminList).toMatchObject({ lowTotal: 1, items: [{ ...shown, lastMovement: { kind: 'merma', at: 7 } }] })
    expect(adminSheet.product).toMatchObject({ ...shown, lastMovement: { kind: 'merma', at: 7 } })
    as('empleado')
    const [list, sheet] = await read()
    expect(list).toMatchObject({ lowTotal: 1, items: [{ ...shown, lastMovement: null }] })
    expect(sheet.product).toMatchObject({ ...shown, lastMovement: null })
  })
})
