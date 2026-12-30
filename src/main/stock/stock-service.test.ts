import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ProductInput } from '@shared/schemas/catalog'
import type { MovementInput } from '@shared/schemas/stock'
import { createCatalogQueries } from '../catalog/catalog-queries'
import { createProductsService } from '../catalog/products-service'
import { catalogBase, NOW, type CatalogBase } from '../catalog/test-support'
import { newId } from '../db/ids'
import { createStockQueries } from './stock-queries'
import { createStockService, type StockService } from './stock-service'

let base: CatalogBase
let service: StockService
beforeEach(async () => {
  base = await catalogBase()
  service = createStockService(base.deps)
})
afterEach(() => base.db.close())

function product(over: Partial<ProductInput> = {}, stock?: number) {
  const result = createProductsService(base.deps).create({ product: base.product(over), accepted: true })
  if (result.status !== 'ok') throw new Error(JSON.stringify(result))
  if (stock !== undefined) base.stock(result.id, { stockMilli: stock })
  return result.id
}
const entry = (quantity: string, over: { cost?: string; note?: string } = {}): MovementInput => ({ kind: 'entrada', quantity, cost: '', note: '', ...over })
const adjust = (kind: Exclude<MovementInput['kind'], 'entrada'>, quantity: string, note = ''): MovementInput => ({ kind, quantity, note })
const save = (productId: string, movement: MovementInput, over: { id?: string; accepted?: boolean } = {}) =>
  service.save({ id: over.id ?? newId(), productId, accepted: over.accepted ?? false, movement }, { operationId: 'op-1' })
const get = (id: string) => createCatalogQueries(base.db).get(id)!
const history = (id: string) => createStockQueries(base.db).history({ productId: id }).movements
const stockEvents = () => base.events().filter((e) => e.action !== 'product.created')
const snapshot = (id: string) => ({ product: get(id), movements: base.count('stock_movements'), events: base.events().length })

describe('costo de lo que sale (010 CA6)', () => {
  const saved = () => base.db.prepare('SELECT kind, cost_cents AS cost FROM stock_movements ORDER BY seq').all().map((r) => ({ ...r }))
  it('merma y uso guardan el costo de ese momento; un conteo y otro ajuste, no', () => {
    const id = product({ cost: '90' }, 20_000)
    for (const kind of ['merma', 'uso', 'conteo', 'otro'] as const) expect(save(id, adjust(kind, kind === 'conteo' ? '9' : '2', 'nota')).status, kind).toBe('ok')
    base.db.prepare('UPDATE products SET cost_cents = NULL').run()
    save(id, adjust('merma', '1', 'nota'))
    expect(saved().slice(1)).toEqual([{ kind: 'merma', cost: 9_000 }, { kind: 'uso', cost: 9_000 }, { kind: 'conteo', cost: null }, { kind: 'otro', cost: null }, { kind: 'merma', cost: null }])
  })
  it('el historial y la bitácora no cambian, y repetir la misma merma no la guarda otra vez', () => {
    const id = product({ cost: '90' }, 5000)
    const over = { id: newId() }
    expect(save(id, adjust('merma', '1', 'rota'), over)).toEqual({ status: 'ok', stockMilli: 4000 })
    expect(save(id, adjust('merma', '1', 'rota'), over)).toEqual({ status: 'ok', stockMilli: 4000 })
    expect(save(id, adjust('merma', '2', 'rota'), over)).toEqual({ status: 'already-saved' })
    expect(saved()).toHaveLength(2)
    expect(history(id)[0]).toMatchObject({ kind: 'merma', costCents: null })
    expect(stockEvents().map((e) => e.detail)).toEqual([{ reason: 'merma', unit: 'pieza', changeMilli: -1000, beforeMilli: 5000, afterMilli: 4000, note: 'rota' }])
  })
})

describe('entradas (CA3, CA4, CA13)', () => {
  it('sube la existencia exacta, guarda quién, cuándo y cuánto, y deja su evento', () => {
    const id = product({ price: '890', cost: '640' }, 2000)
    expect(save(id, entry('6', { note: ' nota 1204 ' }))).toEqual({ status: 'ok', stockMilli: 8000 })
    expect(get(id)).toMatchObject({ stockMilli: 8000, costCents: 64000, lastMovement: { kind: 'entrada', at: NOW } })
    expect(history(id)[0]).toMatchObject({ kind: 'entrada', changeMilli: 6000, beforeMilli: 2000, afterMilli: 8000, costCents: null, note: 'nota 1204', actorName: 'Rosa', occurredAt: NOW })
    expect(stockEvents()).toEqual([
      {
        operation_id: 'op-1',
        actor_user_id: base.adminId,
        actor_name: 'Rosa',
        action: 'stock.entry',
        target_kind: 'producto',
        target_id: id,
        target_name: '0001 · Balatas delanteras',
        result: 'ok',
        detail: { unit: 'pieza', changeMilli: 6000, beforeMilli: 2000, afterMilli: 8000, note: 'nota 1204' }
      }
    ])
    expect(base.logs.at(-1)).toEqual({ level: 'info', message: 'stock.entry', fields: { operationId: 'op-1', actorId: base.adminId, context: { targetId: id, kind: 'entrada' } } })
  })

  it('con otro costo, ese pasa a ser el del producto y el movimiento conserva el suyo', () => {
    const id = product({ price: '890', cost: '640' }, 2000)
    save(id, entry('1', { cost: '650.10' }))
    save(id, entry('1', { cost: '$700' }))
    expect(get(id).costCents).toBe(70000)
    expect(history(id).map((m) => m.costCents)).toEqual([70000, 65010, null])
    expect(stockEvents().map((e) => [e.action, e.detail])).toEqual([
      ['stock.entry', { unit: 'pieza', changeMilli: 1000, beforeMilli: 2000, afterMilli: 3000, costCents: 65010 }],
      ['product.price-changed', { cost: { from: 64000, to: 65010 } }],
      ['stock.entry', { unit: 'pieza', changeMilli: 1000, beforeMilli: 3000, afterMilli: 4000, costCents: 70000 }],
      ['product.price-changed', { cost: { from: 65010, to: 70000 } }]
    ])
  })

  it('con el mismo costo o vacío no hay evento de costo; cero es un costo', () => {
    const id = product({ price: '890', cost: '640' }, 0)
    save(id, entry('1', { cost: '640.00' }))
    save(id, entry('1'))
    expect(stockEvents().map((e) => e.action)).toEqual(['stock.entry', 'stock.entry'])
    save(id, entry('1', { cost: '0' }))
    expect(get(id).costCents).toBe(0)
  })

  it('un costo mayor que el precio avisa y, aceptado, se guarda', () => {
    const id = product({ price: '185' }, 0)
    const before = snapshot(id)
    expect(save(id, entry('1', { cost: '185.01' }))).toEqual({ status: 'confirm', warnings: ['cost-above-price'] })
    expect(snapshot(id)).toEqual(before)
    expect(save(id, entry('1', { cost: '185.01' }), { accepted: true })).toEqual({ status: 'ok', stockMilli: 1000 })
    expect(save(id, entry('1', { cost: '185' }))).toMatchObject({ status: 'ok' })
  })

  it('una pieza sin contar avisa en cuánto quedará; contarla no avisa', () => {
    const id = product({ price: '185' })
    expect(save(id, entry('6', { cost: '200' }))).toEqual({ status: 'confirm', warnings: ['not-counted', 'cost-above-price'] })
    expect(base.count('stock_movements')).toBe(0)
    expect(save(id, entry('6'), { accepted: true })).toEqual({ status: 'ok', stockMilli: 6000 })
    expect(stockEvents().at(-1)!.detail).toMatchObject({ beforeMilli: null, afterMilli: 6000 })
    const other = product({ code: '0002' })
    expect(save(other, adjust('conteo', '12'))).toEqual({ status: 'ok', stockMilli: 12_000 })
  })
})

describe('ajustes (CA5, CA13)', () => {
  it.each([
    ['conteo', '7', 4000, 7000],
    ['conteo', '3', 0, 3000],
    ['merma', '1', -1000, 2000],
    ['uso', '3', -3000, 0],
    ['otro', '2', -2000, 1000]
  ] as const)('%s de %s', (kind, quantity, changeMilli, afterMilli) => {
    const id = product({}, 3000)
    expect(save(id, adjust(kind, quantity, 'motivo'))).toEqual({ status: 'ok', stockMilli: afterMilli })
    expect(get(id).stockMilli).toBe(afterMilli)
    expect(stockEvents()).toMatchObject([{ action: 'stock.adjusted', target_id: id, detail: { reason: kind, unit: 'pieza', changeMilli, beforeMilli: 3000, afterMilli, note: 'motivo' } }])
    expect(base.logs.at(-1)).toMatchObject({ message: 'stock.adjusted', fields: { context: { targetId: id, kind } } })
  })
})

describe('lo que se rechaza (CA6, CA7, CA10, TM5)', () => {
  it('cantidades y notas que no valen: error en su campo y nada cambia', () => {
    const id = product({}, 3000)
    const before = snapshot(id)
    for (const quantity of ['', '-1', '0', '1.5', '1,5', '100000', 'x']) expect(save(id, entry(quantity), { accepted: true }), quantity).toMatchObject({ status: 'invalid', fields: { quantity: expect.any(String) } })
    expect(save(id, adjust('merma', '4'))).toEqual({ status: 'invalid', fields: { quantity: 'Solo hay 3 piezas.' } })
    expect(save(id, adjust('otro', '1'))).toEqual({ status: 'invalid', fields: { note: 'Escribe qué pasó.' } })
    expect(save(id, entry('1', { cost: '-1', note: 'a'.repeat(201) }))).toEqual({ status: 'invalid', fields: { cost: 'No puede ser menor que cero.', note: 'Usa como máximo 200 caracteres.' } })
    expect(snapshot(id)).toEqual(before)
  })

  it('un producto inactivo no admite movimientos; su existencia e historial vuelven al reactivarlo', () => {
    const id = product({}, 3000)
    const products = createProductsService(base.deps)
    products.setActive({ productId: id, active: false })
    expect(save(id, entry('1'))).toEqual({ status: 'inactive' })
    expect(save(id, adjust('conteo', '1'))).toEqual({ status: 'inactive' })
    products.setActive({ productId: id, active: true })
    expect(get(id).stockMilli).toBe(3000)
    expect(history(id)).toHaveLength(1)
    expect(save(id, entry('1'))).toEqual({ status: 'ok', stockMilli: 4000 })
  })

  it('un producto inexistente es un fallo, no un movimiento', () => {
    expect(() => save(newId(), entry('1'))).toThrow(/inexistente/)
    expect(base.count('stock_movements')).toBe(0)
  })

  it('repetir la misma captura no registra otra (TM7)', () => {
    const id = product({ unit: 'litro', price: '900' }, 3000)
    const capture = newId()
    expect(save(id, entry('6.50', { cost: '640', note: 'n' }), { id: capture })).toEqual({ status: 'ok', stockMilli: 9500 })
    const before = snapshot(id)
    // Aunque ya hubiera otro movimiento o el producto se haya desactivado, es el mismo guardado.
    expect(save(id, entry(' 6.5 ', { cost: '$640.00', note: 'n ' }), { id: capture })).toEqual({ status: 'ok', stockMilli: 9500 })
    expect(snapshot(id)).toEqual(before)
    const count = newId()
    save(id, adjust('conteo', '4'), { id: count })
    expect(save(id, adjust('conteo', '4'), { id: count })).toEqual({ status: 'ok', stockMilli: 4000 })
    expect(base.count('stock_movements')).toBe(3)
  })

  it('la misma captura con otros datos avisa, sin registrar nada', () => {
    const id = product({}, 3000)
    const other = product({ code: '0002' }, 3000)
    const capture = newId()
    save(id, entry('6', { note: 'n' }), { id: capture })
    const before = snapshot(id)
    for (const movement of [entry('7', { note: 'n' }), entry('6'), entry('6', { cost: '1', note: 'n' }), adjust('conteo', '6', 'n'), adjust('merma', '6', 'n'), entry('x', { note: 'n' })])
      expect(save(id, movement, { id: capture, accepted: true }), JSON.stringify(movement)).toEqual({ status: 'already-saved' })
    expect(save(other, entry('6', { note: 'n' }), { id: capture })).toEqual({ status: 'already-saved' })
    expect(snapshot(id)).toEqual(before)
  })
})

describe('todo o nada, y con su autor (CA13, TM4)', () => {
  it('si falla la bitácora no hay movimiento, existencia ni costo', () => {
    const id = product({ cost: '640' }, 3000)
    const before = snapshot(id)
    const logs = base.logs.length
    base.db.exec("CREATE TRIGGER sin_bitacora BEFORE INSERT ON audit_events WHEN NEW.action = 'product.price-changed' BEGIN SELECT RAISE(ABORT, 'sin bitácora'); END")
    expect(() => save(id, entry('1', { cost: '100' }))).toThrow(/sin bitácora/)
    expect(snapshot(id)).toEqual(before)
    expect(base.logs).toHaveLength(logs)
  })

  it('sin sesión de administrador falla cerrado', () => {
    const id = product({}, 3000)
    base.sessions.end()
    expect(() => save(id, entry('1'))).toThrow(/administrador/)
    base.sessions.start({ userId: base.adminId, role: 'empleado', mustChangePassword: false })
    expect(() => save(id, entry('1'))).toThrow(/administrador/)
    expect(base.count('stock_movements')).toBe(1)
  })
})

describe('la suma siempre es la existencia (CA8)', () => {
  it('tras 500 movimientos variados, exacta a la milésima', () => {
    const id = product({ unit: 'litro' })
    const kinds = ['entrada', 'merma', 'conteo', 'uso', 'otro'] as const
    let expected = 0
    let seed = 7
    const random = (max: number) => (seed = (seed * 48271) % 2147483647) % max
    for (let i = 0; i < 500; i++) {
      const kind = i === 0 ? 'conteo' : kinds[random(5)]!
      const milli = kind === 'conteo' ? random(50_000) : 1 + random(9_000)
      const text = `${Math.floor(milli / 1000)}.${String(milli % 1000).padStart(3, '0')}`
      const fits = kind === 'conteo' || kind === 'entrada' || milli <= expected
      const result = save(id, kind === 'entrada' ? entry(text) : adjust(kind, text, 'n'))
      if (fits) expected = kind === 'conteo' ? milli : kind === 'entrada' ? expected + milli : expected - milli
      expect(result.status).toBe(fits ? 'ok' : 'invalid')
    }
    const { n } = base.db.prepare('SELECT SUM(change_milli) AS n FROM stock_movements WHERE product_id = ?').get(id) as { n: number }
    expect(get(id).stockMilli).toBe(expected)
    expect(n).toBe(expected)
    expect(base.count('stock_movements')).toBeGreaterThan(300)
  })
})
