import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { CompleteDiscountedInput, CompleteSaleInput } from '@shared/schemas/sales'
import { catalogBase, NOW, type CatalogBase } from '../catalog/test-support'
import { newId } from '../db/ids'
import { createReturnsService } from './returns-service'
import { createSalesService, FOLIO_FLOOR_KEY, type SalesService } from './sales-service'

let base: CatalogBase
let service: SalesService
let balatas: string
let aceite: string
beforeEach(async () => {
  base = await catalogBase()
  service = createSalesService(base.deps)
  balatas = base.piece('0103', { name: 'Balatas', priceCents: 18_900, costCents: 9_000, stockMilli: 12_000 })
  aceite = base.piece('0055', { name: 'Aceite', unit: 'litro', priceCents: 9_500, stockMilli: 20_000 })
})
afterEach(() => base.db.close())

const cash = (received: string) => ({ method: 'efectivo' as const, received })
const card = (operationNumber: string) => ({ method: 'tarjeta' as const, operationNumber })
const line = (productId: string, quantity: string, seenPriceCents = 18_900) => ({ productId, quantity, seenPriceCents })
const input = (over: Partial<CompleteSaleInput> = {}): CompleteSaleInput => ({ id: newId(), lines: [line(balatas, '1')], payment: cash('1000'), ...over })
const rows = (sql: string) => base.db.prepare(sql).all().map((r) => ({ ...r }))
const stockOf = (id: string) => (base.db.prepare('SELECT stock_milli AS n FROM products WHERE id = ?').get(id) as { n: number }).n
const snapshot = () => ['sales', 'sale_lines', 'stock_movements', 'audit_events', 'products'].map((t) => rows(`SELECT * FROM ${t}`))

describe('cobrar (008 CA4, CA5, CA6)', () => {
  it('en efectivo: folio, cambio, existencia, movimiento con su venta y datos copiados', () => {
    const id = newId()
    const result = service.complete({ id, lines: [line(balatas, '2'), line(aceite, '1.5', 9_500)], payment: cash('1,000') }, { operationId: 'op-1' })
    expect(result).toEqual({ status: 'ok', folio: 1, totalCents: 52_050, changeCents: 47_950 })
    expect([stockOf(balatas), stockOf(aceite)]).toEqual([10_000, 18_500])
    expect(rows('SELECT * FROM sales')).toEqual([
      { seq: 1, id, method: 'efectivo', total_cents: 52_050, received_cents: 100_000, operation_number: null, line_count: 2, actor_user_id: base.adminId, actor_name: 'Rosa', occurred_at: NOW }
    ])
    expect(rows('SELECT code, name, unit, quantity_milli, list_price_cents, price_cents, amount_cents, cost_cents FROM sale_lines ORDER BY position')).toEqual([
      { code: '0103', name: 'Balatas', unit: 'pieza', quantity_milli: 2000, list_price_cents: 18_900, price_cents: 18_900, amount_cents: 37_800, cost_cents: 9_000 },
      { code: '0055', name: 'Aceite', unit: 'litro', quantity_milli: 1500, list_price_cents: 9_500, price_cents: 9_500, amount_cents: 14_250, cost_cents: null }
    ])
    expect(rows("SELECT product_id, change_milli, sale_id, actor_name FROM stock_movements WHERE kind = 'venta' ORDER BY seq")).toEqual([
      { product_id: balatas, change_milli: -2000, sale_id: id, actor_name: 'Rosa' },
      { product_id: aceite, change_milli: -1500, sale_id: id, actor_name: 'Rosa' }
    ])
  })

  it('con tarjeta guarda el número sin espacios y no hay cambio; vender lo último deja cero', () => {
    expect(service.complete(input({ lines: [line(balatas, '12')], payment: card(' 84512067331 ') }))).toEqual({ status: 'ok', folio: 1, totalCents: 226_800, changeCents: null })
    expect(rows('SELECT operation_number, received_cents FROM sales')).toEqual([{ operation_number: '84512067331', received_cents: null }])
    expect(stockOf(balatas)).toBe(0)
  })

  it('un número de operación ya usado se rechaza con el folio de esa venta', () => {
    service.complete(input({ payment: card('123456') }))
    const before = snapshot()
    expect(service.complete(input({ payment: card('123456') }))).toEqual({ status: 'operation-used', folio: 1 })
    expect(snapshot()).toEqual(before)
    expect(service.complete(input({ payment: card('123457') }))).toMatchObject({ status: 'ok', folio: 2 })
  })

  it('el número de una venta cancelada sigue usado (009 CA10)', () => {
    service.complete(input({ payment: card('123456') }))
    expect(createReturnsService(base.deps).save({ kind: 'cancelacion', id: newId(), folio: 1, lines: [{ position: 1, condition: 'buena' }], reason: 'Cobro equivocado' })).toMatchObject({ status: 'ok' })
    expect(service.complete(input({ payment: card('123456') }))).toEqual({ status: 'operation-used', folio: 1 })
  })

  it('vende un empleado, y queda a su nombre', () => {
    const luis = base.employee()
    base.enter(luis, 'empleado')
    expect(service.complete(input())).toMatchObject({ status: 'ok' })
    expect(rows('SELECT actor_user_id, actor_name FROM sales')).toEqual([{ actor_user_id: luis, actor_name: 'Luis' }])
    expect(base.events().at(-1)).toMatchObject({ actor_user_id: luis, actor_name: 'Luis', action: 'sale.completed' })
  })

  it('sin sesión falla, y un empleado no puede cobrar otro precio ni llamando al servicio (TM1)', () => {
    base.sessions.end()
    expect(() => service.complete(input())).toThrow()
    base.enter(base.employee(), 'empleado')
    expect(() => service.completeDiscounted({ ...input(), lines: [{ ...line(balatas, '1'), priceCents: 1 }] })).toThrow()
    expect(rows('SELECT * FROM sales')).toEqual([])
  })
})

describe('todo o nada (008 CA6, TM4, TM6)', () => {
  it.each([
    ['sales', "CREATE TRIGGER falla BEFORE INSERT ON sales BEGIN SELECT RAISE(ABORT, 'sin espacio'); END"],
    ['sale_lines', "CREATE TRIGGER falla BEFORE INSERT ON sale_lines BEGIN SELECT RAISE(ABORT, 'sin espacio'); END"],
    ['stock_movements', "CREATE TRIGGER falla BEFORE INSERT ON stock_movements BEGIN SELECT RAISE(ABORT, 'sin espacio'); END"],
    ['audit_events', "CREATE TRIGGER falla BEFORE INSERT ON audit_events BEGIN SELECT RAISE(ABORT, 'sin espacio'); END"]
  ])('si falla al escribir en %s no queda nada, no se gasta el folio y no hay log', (_table, trigger) => {
    base.db.exec(trigger)
    const before = snapshot()
    const sale = input({ lines: [line(aceite, '1', 9_500), line(balatas, '1')] })
    expect(() => service.complete(sale)).toThrow(/sin espacio/)
    expect(snapshot()).toEqual(before)
    expect(base.logs).toEqual([])
    base.db.exec('DROP TRIGGER falla')
    expect(service.complete(sale)).toMatchObject({ status: 'ok', folio: 1 })
  })

  it('confirmar dos veces la misma nota registra una venta, aunque el precio cambie en medio', () => {
    const sale = input()
    const first = service.complete(sale)
    base.db.prepare('UPDATE products SET price_cents = 20000 WHERE id = ?').run(balatas)
    const before = snapshot()
    expect(service.complete(sale)).toEqual(first)
    for (const other of [{ ...sale, lines: [line(balatas, '2')] }, { ...sale, payment: cash('2000') }, { ...sale, payment: card('123456') }, { ...sale, lines: [line(balatas, '1', 20_000)] }]) expect(service.complete(other)).toEqual({ status: 'already-saved' })
    base.enter(base.employee(), 'empleado')
    expect(service.complete(sale)).toEqual({ status: 'already-saved' })
    const after = snapshot()
    expect(after).toEqual(before)
  })

  it('el folio sigue del último usado, también si se restauró un respaldo sin esas ventas (CA15)', () => {
    base.db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run(FOLIO_FLOOR_KEY, '340')
    expect(service.complete(input())).toMatchObject({ folio: 341 })
    expect(service.complete(input())).toMatchObject({ folio: 342 })
  })
  it('un tope de folio ilegible no impide vender', () => {
    base.db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run(FOLIO_FLOOR_KEY, 'x')
    expect(service.complete(input())).toMatchObject({ folio: 1 })
  })
})

describe('lo que no se vende (008 CA3, CA8, CA13, TM5)', () => {
  const nothing = (run: () => unknown) => {
    const before = snapshot()
    const result = run()
    expect(snapshot()).toEqual(before)
    return result
  }
  it('si cambió el precio devuelve lo de ahora de todas las piezas', () => {
    base.db.prepare('UPDATE products SET price_cents = 20000 WHERE id = ?').run(balatas)
    expect(nothing(() => service.complete(input({ lines: [line(aceite, '1', 9_500), line(balatas, '1')] })))).toMatchObject({ status: 'changed', pieces: [{ productId: aceite, priceCents: 9_500 }, { productId: balatas, priceCents: 20_000, stockMilli: 12_000, active: true }] })
  })
  it.each([
    ['más de lo que hay', { stockMilli: 3000 }, '4', { stockMilli: 3000 }],
    ['agotada', { stockMilli: 0 }, '1', { stockMilli: 0 }],
    ['sin contar', {}, '1', { stockMilli: null }],
    ['inactiva', { stockMilli: 3000, active: 0 }, '1', { active: false }]
  ])('%s', (_name, over, quantity, expected) => {
    const id = base.piece('0999', { priceCents: 5_000, ...over })
    expect(nothing(() => service.complete(input({ lines: [line(id, quantity, 5_000)] })))).toMatchObject({ status: 'changed', pieces: [{ productId: id, ...expected }] })
    expect(base.logs.at(-1)).toMatchObject({ level: 'warn', message: 'sale.rejected' })
  })
  it('una pieza que no existe', () => {
    expect(nothing(() => service.complete(input({ lines: [line(newId(), '1')] })))).toEqual({ status: 'changed', pieces: [] })
  })
  it('un empleado no recibe el costo; el administrador sí', () => {
    const run = () => service.complete(input({ lines: [line(balatas, '99')] }))
    expect(run()).toMatchObject({ pieces: [{ costCents: 9_000 }] })
    base.enter(base.employee(), 'empleado')
    expect(run()).toMatchObject({ pieces: [{ costCents: null }] })
  })
  it('cantidades y pagos inválidos vuelven con su campo', () => {
    expect(nothing(() => service.complete(input({ lines: [line(balatas, '1.5'), line(aceite, '-1', 9_500)] })))).toEqual({
      status: 'invalid',
      fields: {},
      lines: [
        { productId: balatas, problem: 'Se cuenta por pieza: escribe un número entero.' },
        { productId: aceite, problem: 'No puede ser menor que cero.' }
      ]
    })
    expect(nothing(() => service.complete(input({ payment: cash('100') })))).toEqual({ status: 'invalid', fields: { received: 'No alcanza para el total.' }, lines: [] })
    expect(nothing(() => service.complete(input({ payment: card('4152313312345678') })))).toEqual({ status: 'invalid', fields: { operationNumber: 'Escribe de 6 a 12 cifras, sin espacios.' }, lines: [] })
    const caro = base.piece('0998', { priceCents: 99_999_999, stockMilli: 5000 })
    expect(nothing(() => service.complete(input({ lines: [line(caro, '2', 99_999_999)], payment: card('123456') })))).toEqual({ status: 'invalid', fields: { total: 'El total no puede pasar de $999,999.99.' }, lines: [] })
  })
})

describe('precio del administrador y bitácora (008 CA7, CA14)', () => {
  const discounted = (priceCents: number | undefined, over: Partial<CompleteDiscountedInput> = {}): CompleteDiscountedInput => ({ ...input(), lines: [{ ...line(balatas, '2'), priceCents }, line(aceite, '1', 9_500)], ...over })
  it('cobra el precio fijado, guarda también el del catálogo y no toca el catálogo', () => {
    // Cambió en el catálogo desde que se agregó: manda el que fijó el administrador (CA8).
    base.db.prepare('UPDATE products SET price_cents = 20000 WHERE id = ?').run(balatas)
    expect(service.completeDiscounted(discounted(8_000, { payment: card('123456') }), { operationId: 'op-9' })).toMatchObject({ status: 'ok', totalCents: 25_500 })
    expect(rows('SELECT list_price_cents, price_cents, amount_cents FROM sale_lines ORDER BY position')).toEqual([
      { list_price_cents: 20_000, price_cents: 8_000, amount_cents: 16_000 },
      { list_price_cents: 9_500, price_cents: 9_500, amount_cents: 9_500 }
    ])
    expect(rows('SELECT price_cents FROM products ORDER BY code')).toEqual([{ price_cents: 9_500 }, { price_cents: 20_000 }])
    const { id } = rows('SELECT id FROM sales')[0] as { id: string }
    expect(base.events()).toEqual([
      {
        operation_id: 'op-9',
        actor_user_id: base.adminId,
        actor_name: 'Rosa',
        action: 'sale.completed',
        target_kind: 'venta',
        target_id: id,
        target_name: 'F-000001',
        result: 'ok',
        detail: { totalCents: 25_500, method: 'tarjeta', operationNumber: '123456', lines: 2, discounts: [{ code: '0103', name: 'Balatas', from: 20_000, to: 8_000 }] }
      }
    ])
    expect(base.logs).toEqual([{ level: 'info', message: 'sale.completed', fields: { operationId: 'op-9', actorId: base.adminId, context: { targetId: id, method: 'tarjeta', lines: '2' } } }])
  })
  it('un precio igual al del catálogo no es descuento', () => {
    service.completeDiscounted(discounted(18_900))
    expect(base.events()[0]!.detail).toEqual({ totalCents: 47_300, method: 'efectivo', lines: 2 })
  })
})
