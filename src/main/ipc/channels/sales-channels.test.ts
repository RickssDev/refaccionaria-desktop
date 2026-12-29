import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildChannels } from '../../bootstrap'
import { catalogBase, type CatalogBase } from '../../catalog/test-support'
import { newId } from '../../db/ids'
import { registerChannels } from '../registry'

let base: CatalogBase
let productId: string
let luis: string
let as: (role: 'admin' | 'empleado' | null) => void
let call: (name: string, ...args: unknown[]) => Promise<{ ok: boolean; data?: Record<string, unknown>; error?: { code: string } }>

beforeEach(async () => {
  base = await catalogBase()
  const setup = buildChannels({ status: { version: '0.9.0', schemaVersion: 6, state: 'ready' }, db: base.db, logger: base.logger, quit: () => undefined })
  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  registerChannels(setup.definitions, {
    ipc: { handle: (name, listener) => void handlers.set(name, listener) },
    logger: base.logger,
    getSession: setup.getSession,
    isTrustedSender: () => true,
    onDenied: setup.onDenied
  })
  luis = base.employee()
  as = (role) => (role ? setup.sessions!.start({ userId: role === 'admin' ? base.adminId : luis, role, mustChangePassword: false }) : setup.sessions!.end())
  call = async (name, ...args) => {
    const handler = handlers.get(name)
    expect(handler, `falta el canal ${name}`).toBeDefined()
    return (await handler!({}, ...args)) as Awaited<ReturnType<typeof call>>
  }
  productId = base.piece('0103', { priceCents: 18_900, costCents: 9_000, stockMilli: 12_000 })
  as('empleado')
})
afterEach(() => base.db.close())

const line = (over: object = {}) => ({ productId, quantity: '1', seenPriceCents: 18_900, ...over })
const sale = (over: object = {}) => ({ id: newId(), lines: [line()], payment: { method: 'efectivo', received: '200' }, ...over })
const INVALID = { ok: false, error: { code: 'INVALID_INPUT' } }
const FORBIDDEN = { ok: false, error: { code: 'FORBIDDEN' } }
const nothingSold = () => {
  expect(base.db.prepare('SELECT COUNT(*) AS n FROM sales').get()).toEqual({ n: 0 })
  expect(base.db.prepare('SELECT stock_milli AS n FROM products WHERE id = ?').get(productId)).toEqual({ n: 12_000 })
}

describe('canales sale:* (008 CA10, CA11, CA13)', () => {
  it('un empleado vende y ve su venta; el administrador la encuentra', async () => {
    expect((await call('sale:complete', sale())).data).toEqual({ status: 'ok', folio: 1, totalCents: 18_900, changeCents: 1_100 })
    expect((await call('sale:mine', {})).data).toMatchObject({ next: null, day: { count: 1, cashCents: 18_900, returned: null }, entries: [{ sale: { folio: 1, actorName: 'Luis' } }] })
    as('admin')
    expect((await call('sale:mine', {})).data).toMatchObject({ entries: [] })
    expect((await call('sale:list', { search: 'F-000001' })).data).toMatchObject({ day: null, entries: [{ sale: { folio: 1 } }] })
    expect((await call('sale:list', { day: '2020-01-01' })).data).toMatchObject({ day: { count: 0 }, entries: [] })
  })

  it('el precio distinto de un empleado se rechaza por los dos canales, sin guardar nada, y queda registrado (TM1)', async () => {
    const cheap = sale({ lines: [line({ priceCents: 100 })] })
    expect(await call('sale:complete', cheap)).toMatchObject(INVALID)
    expect(await call('sale:complete-discounted', cheap)).toMatchObject(FORBIDDEN)
    expect(await call('sale:list', {})).toMatchObject(FORBIDDEN)
    nothingSold()
    expect(base.events().map((e) => [e.action, e.actor_name, e.detail])).toEqual(
      ['sale:complete-discounted', 'sale:list'].map((channel) => ['access.denied', 'Luis', { channel, reason: 'role' }])
    )
    as('admin')
    expect(await call('sale:complete', cheap)).toMatchObject(INVALID)
    expect((await call('sale:complete-discounted', cheap)).data).toMatchObject({ status: 'ok', totalCents: 100 })
  })

  it('decir que se vio otro precio no lo cobra: devuelve el de ahora', async () => {
    expect((await call('sale:complete', sale({ lines: [line({ seenPriceCents: 100 })] }))).data).toMatchObject({ status: 'changed', pieces: [{ priceCents: 18_900 }] })
    nothingSold()
  })

  it('el costo solo viaja a quien puede cambiar precios', async () => {
    expect((await call('sale:quote', { productIds: [productId] })).data).toMatchObject({ pieces: [{ costCents: null, stockMilli: 12_000 }] })
    as('admin')
    expect((await call('sale:quote', { productIds: [productId] })).data).toMatchObject({ pieces: [{ costCents: 9_000 }] })
  })

  it('sin sesión no se vende ni se ve nada', async () => {
    as(null)
    for (const [name, input] of [['sale:complete', sale()], ['sale:complete-discounted', sale()], ['sale:quote', { productIds: [] }], ['sale:mine', {}], ['sale:list', {}]] as const) expect(await call(name, input), name).toMatchObject(FORBIDDEN)
    nothingSold()
  })

  it('rechaza tipos, campos y argumentos de más y lo que pasa del tope, sin tocar la base (TM5, TM8)', async () => {
    as('admin')
    const lines = (n: number) => Array.from({ length: n }, () => line({ productId: newId() }))
    const bad: [string, unknown][] = [
      ...[
        { id: 'x' },
        { id: undefined },
        { lines: [] },
        { lines: lines(101) },
        { lines: [line(), line()] },
        { lines: [line({ quantity: 1 })] },
        { lines: [line({ quantity: '1'.repeat(101) })] },
        { lines: [line({ seenPriceCents: 1.5 })] },
        { lines: [line({ seenPriceCents: 0 })] },
        { lines: [line({ amountCents: 1 })] },
        { lines: [line({ productId: "' OR 1=1 --" })] },
        { payment: { method: 'cheque', received: '1' } },
        { payment: { method: 'efectivo', received: 200 } },
        { payment: { method: 'efectivo', received: '200', operationNumber: '123456' } },
        { payment: { method: 'tarjeta', operationNumber: 123456 } },
        { payment: { method: 'tarjeta', operationNumber: '1'.repeat(101) } },
        { totalCents: 1 },
        { actorName: 'Otra' },
        { occurredAt: 1 }
      ].flatMap((over) => (['sale:complete', 'sale:complete-discounted'] as const).map((name): [string, unknown] => [name, sale(over)])),
      ...[0, -5, 100_000_000, '1'].map((priceCents): [string, unknown] => ['sale:complete-discounted', sale({ lines: [line({ priceCents })] })]),
      ['sale:quote', { productIds: ['x'] }],
      ['sale:quote', { productIds: Array.from({ length: 101 }, newId) }],
      ['sale:mine', { userId: base.adminId }],
      ['sale:mine', { day: '2026-12-01' }],
      ...[0, { at: 1, kind: 'venta' }, { at: 1, kind: 'otra', seq: 1 }, { at: 1.5, kind: 'venta', seq: 1 }, { at: 1, kind: 'venta', seq: 0 }, { at: 1, kind: 'venta', seq: 1, day: 'x' }].flatMap((before) =>
        ['sale:mine', 'sale:list'].map((name): [string, unknown] => [name, { before }])
      ),
      ['sale:list', { day: 'ayer' }],
      ['sale:list', { day: '2026-02-30' }],
      ['sale:list', { search: 5 }],
      ['sale:list', { search: 'x'.repeat(101) }],
      ['sale:list', { search: '1', day: '2026-12-01' }]
    ]
    for (const [name, input] of bad) expect(await call(name, input), `${name} ${JSON.stringify(input).slice(0, 160)}`).toMatchObject(INVALID)
    expect(await call('sale:complete', sale(), {})).toMatchObject(INVALID)
    nothingSold()
    expect(base.events()).toEqual([])
  })

  it('una búsqueda con instrucciones no encuentra nada (TM9)', async () => {
    await call('sale:complete', sale())
    as('admin')
    for (const search of ["' OR 1=1 --", '1 OR 1=1', '*', '1; DROP TABLE sales']) expect((await call('sale:list', { search })).data, search).toMatchObject({ entries: [] })
  })

  const cancel = (over: object = {}) => ({ kind: 'cancelacion', id: newId(), folio: 1, lines: [{ position: 1, condition: 'buena' }], reason: 'Cobro equivocado', ...over })
  const back = (over: object = {}, first: object = {}) => ({ kind: 'devolucion', id: newId(), folio: 1, lines: [{ position: 1, quantity: '1', condition: 'buena', ...first }], reason: 'No le quedó', ...over })
  const nothingReturned = () => expect(base.db.prepare('SELECT COUNT(*) AS n FROM sale_returns').get()).toEqual({ n: 0 })

  it('el administrador devuelve y cancela; el empleado o nadie, no, y queda registrado (009 CA9, TM1)', async () => {
    await call('sale:complete', sale())
    for (const who of ['empleado', null] as const) {
      as(who)
      for (const input of [cancel(), back()]) expect(await call('sale:return', input)).toMatchObject(FORBIDDEN)
    }
    nothingReturned()
    expect(base.events().filter((e) => e.action === 'access.denied').map((e) => (e.detail as { channel: string }).channel)).toEqual(Array(4).fill('sale:return'))
    as('admin')
    expect((await call('sale:return', back())).data).toEqual({ status: 'ok', refundCents: 18_900, saleTotalCents: 18_900, returnedCents: 18_900 })
    expect((await call('sale:return', cancel())).data).toEqual({ status: 'has-returns' })
    expect((await call('sale:list', {})).data).toMatchObject({ day: { returned: { cents: 18_900, returns: 1 } }, entries: [{ kind: 'devolucion', folio: 1 }, { kind: 'venta' }] })
    as('empleado')
    expect((await call('sale:mine', {})).data).toMatchObject({ entries: [{ sale: { returns: [{ reason: null, actorName: null }] } }] })
  })

  it('rechaza una cancelación o devolución con otra forma, sin tocar la base (009 CA11, TM7)', async () => {
    await call('sale:complete', sale())
    as('admin')
    const many = Array.from({ length: 101 }, (_, i) => ({ position: i + 1, quantity: '1', condition: 'buena' }))
    const bad = [
      ...[{ id: 'x' }, { folio: 0 }, { folio: 'F-000001' }, { reason: 5 }, { reason: undefined }, { reason: 'x'.repeat(1001) }, { lines: [] }, { kind: 'cambio' }, { refundCents: 1 }, { actorName: 'Otra' }, { occurredAt: 1 }].flatMap((over) => [cancel(over), back(over)]),
      ...[{ position: 0 }, { position: 101 }, { position: 1.5 }, { quantity: 1 }, { quantity: '1'.repeat(101) }, { condition: 'usada' }, { condition: null }, { amountCents: 1 }].map((first) => back({}, first)),
      back({ lines: many }),
      back({ lines: [many[0], many[0]] }),
      cancel({ lines: [{ position: 1, condition: 'buena', quantity: '1' }] }),
      cancel({ lines: [{ position: 1, condition: 'buena' }, { position: 1, condition: 'danada' }] })
    ]
    for (const input of bad) expect(await call('sale:return', input), JSON.stringify(input).slice(0, 160)).toMatchObject(INVALID)
    expect((await call('sale:return', back({}, { quantity: '-1' }))).data).toMatchObject({ status: 'invalid', lines: [{ position: 1 }] })
    nothingReturned()
    const reason = "'); DROP TABLE sale_returns; --"
    expect((await call('sale:return', back({ reason }))).data).toMatchObject({ status: 'ok' })
    expect(base.db.prepare('SELECT reason FROM sale_returns').all()).toEqual([{ reason }])
  })
})
