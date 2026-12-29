import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ReturnInput } from '@shared/schemas/sales'
import { catalogBase, NOW, type CatalogBase } from '../catalog/test-support'
import { newId } from '../db/ids'
import { createReturnsService, type ReturnsService } from './returns-service'
import { createSalesService } from './sales-service'

let base: CatalogBase
let service: ReturnsService
let balatas: string
let aceite: string
let sell: (payment?: 'efectivo' | 'tarjeta') => number
beforeEach(async () => {
  base = await catalogBase()
  service = createReturnsService({ ...base.deps, clock: () => NOW + 1000 })
  const sales = createSalesService(base.deps)
  balatas = base.piece('0103', { name: 'Balatas', priceCents: 18_900, costCents: 9_000, stockMilli: 12_000 })
  aceite = base.piece('0055', { name: 'Aceite', unit: 'litro', priceCents: 9_500, stockMilli: 20_000 })
  // 2 balatas a $170.00 (precio cambiado) y 1.5 l de aceite: $340.00 + $142.50.
  sell = (method = 'efectivo') => {
    const result = sales.completeDiscounted({
      id: newId(),
      lines: [
        { productId: balatas, quantity: '2', seenPriceCents: 18_900, priceCents: 17_000 },
        { productId: aceite, quantity: '1.5', seenPriceCents: 9_500 }
      ],
      payment: method === 'tarjeta' ? { method, operationNumber: '84512067331' } : { method, received: '1000' }
    })
    if (result.status !== 'ok') throw new Error(result.status)
    return result.folio
  }
})
afterEach(() => base.db.close())

type Back = Extract<ReturnInput, { kind: 'devolucion' }>
type Cancel = Extract<ReturnInput, { kind: 'cancelacion' }>
const back = (over: Partial<Back> = {}): Back => ({ kind: 'devolucion', id: newId(), folio: 1, lines: [{ position: 1, quantity: '1', condition: 'buena' }], reason: 'No le quedaron', ...over })
const cancel = (over: Partial<Cancel> = {}): Cancel => ({ kind: 'cancelacion', id: newId(), folio: 1, lines: [{ position: 1, condition: 'buena' }, { position: 2, condition: 'buena' }], reason: 'Se cobró a otro cliente', ...over })
const rows = (sql: string) => base.db.prepare(sql).all().map((r) => ({ ...r }))
const stockOf = (id: string) => (base.db.prepare('SELECT stock_milli AS n FROM products WHERE id = ?').get(id) as { n: number }).n
const snapshot = () => ['sales', 'sale_lines', 'sale_returns', 'sale_return_lines', 'stock_movements', 'audit_events', 'products'].map((t) => rows(`SELECT * FROM ${t}`))
const nothing = (run: () => unknown) => {
  const before = snapshot()
  const result = run()
  expect(snapshot()).toEqual(before)
  return result
}

describe('cancelar (009 CA1, CA4, CA12)', () => {
  it('regresa todo: dinero cobrado, piezas buenas a la existencia y dañadas solo anotadas; la venta no cambia', () => {
    sell()
    const sale = [rows('SELECT * FROM sales'), rows('SELECT * FROM sale_lines')]
    const input = cancel({ lines: [{ position: 1, condition: 'danada' }, { position: 2, condition: 'buena' }], reason: '  Se cobró a otro cliente ' })
    expect(service.save(input, { operationId: 'op-1' })).toEqual({ status: 'ok', refundCents: 48_250, saleTotalCents: 48_250, returnedCents: 48_250 })
    expect([rows('SELECT * FROM sales'), rows('SELECT * FROM sale_lines')]).toEqual(sale)
    expect([stockOf(balatas), stockOf(aceite)]).toEqual([10_000, 20_000])
    const [{ id: saleId }] = sale[0] as [{ id: string }]
    expect(rows('SELECT * FROM sale_returns')).toEqual([
      { seq: 1, id: input.id, sale_id: saleId, kind: 'cancelacion', total_cents: 48_250, reason: 'Se cobró a otro cliente', line_count: 2, actor_user_id: base.adminId, actor_name: 'Rosa', occurred_at: NOW + 1000 }
    ])
    expect(rows('SELECT position, quantity_milli, amount_cents, condition FROM sale_return_lines ORDER BY position')).toEqual([
      { position: 1, quantity_milli: 2000, amount_cents: 34_000, condition: 'danada' },
      { position: 2, quantity_milli: 1500, amount_cents: 14_250, condition: 'buena' }
    ])
    expect(rows("SELECT product_id, kind, change_milli, before_milli, cost_cents, sale_id, return_id, actor_name, occurred_at FROM stock_movements WHERE return_id IS NOT NULL")).toEqual([
      { product_id: aceite, kind: 'cancelacion', change_milli: 1500, before_milli: 18_500, cost_cents: null, sale_id: null, return_id: input.id, actor_name: 'Rosa', occurred_at: NOW + 1000 }
    ])
    expect(rows('SELECT cost_cents FROM products ORDER BY code DESC')).toEqual([{ cost_cents: 9_000 }, { cost_cents: null }])
    expect(base.events().at(-1)).toEqual({
      operation_id: 'op-1',
      actor_user_id: base.adminId,
      actor_name: 'Rosa',
      action: 'sale.cancelled',
      target_kind: 'venta',
      target_id: saleId,
      target_name: 'F-000001',
      result: 'ok',
      detail: {
        refundCents: 48_250,
        saleMethod: 'efectivo',
        reason: 'Se cobró a otro cliente',
        lines: [
          { code: '0103', name: 'Balatas', unit: 'pieza', quantityMilli: 2000, condition: 'danada' },
          { code: '0055', name: 'Aceite', unit: 'litro', quantityMilli: 1500, condition: 'buena' }
        ]
      }
    })
  })

  it('solo una venta sin devoluciones, y una sola vez', () => {
    sell()
    expect(service.save(back())).toMatchObject({ status: 'ok' })
    expect(nothing(() => service.save(cancel()))).toEqual({ status: 'has-returns' })
    sell()
    expect(service.save(cancel({ folio: 2 }))).toMatchObject({ status: 'ok' })
    expect(nothing(() => service.save(cancel({ folio: 2 })))).toEqual({ status: 'has-returns' })
    expect(nothing(() => service.save(back({ folio: 2 })))).toMatchObject({ status: 'invalid', lines: [{ position: 1, problem: 'Ya se devolvió completa.' }] })
  })

  it('pide el estado de todas las piezas, ni más ni menos', () => {
    sell()
    for (const positions of [[1], [1, 2, 3], [1, 3]]) {
      const lines = positions.map((position) => ({ position, condition: 'buena' as const }))
      expect(nothing(() => service.save(cancel({ lines }))), String(positions)).toMatchObject({ status: 'invalid' })
    }
  })
})

describe('devolver piezas (009 CA2, CA3, CA4)', () => {
  it('al precio cobrado, en partes hasta completar exactamente lo cobrado', () => {
    sell('tarjeta')
    base.db.prepare('UPDATE products SET price_cents = 99900 WHERE id = ?').run(balatas)
    expect(service.save(back())).toEqual({ status: 'ok', refundCents: 17_000, saleTotalCents: 48_250, returnedCents: 17_000 })
    const rest = back({ lines: [{ position: 2, quantity: '0.333', condition: 'danada' }, { position: 1, quantity: ' 1 ', condition: 'buena' }] })
    expect(service.save(rest)).toEqual({ status: 'ok', refundCents: 17_000 + 3_164, saleTotalCents: 48_250, returnedCents: 37_164 })
    expect(service.save(back({ lines: [{ position: 2, quantity: '1.167', condition: 'buena' }] }))).toMatchObject({ refundCents: 11_086, returnedCents: 48_250 })
    expect([stockOf(balatas), stockOf(aceite)]).toEqual([12_000, 18_500 + 1167])
    expect(base.events().filter((e) => e.action === 'sale.returned').map((e) => (e.detail as { refundCents: number; saleMethod: string }))).toMatchObject([{ refundCents: 17_000, saleMethod: 'tarjeta' }, { refundCents: 20_164 }, { refundCents: 11_086 }])
    expect(nothing(() => service.save(back()))).toMatchObject({ status: 'invalid' })
  })

  it('de más, sin motivo o con un número de tarjeta: dice qué corregir y no guarda nada', () => {
    sell()
    const many = back({ lines: [{ position: 1, quantity: '3', condition: 'buena' }, { position: 2, quantity: 'x', condition: 'buena' }], reason: ' ' })
    expect(nothing(() => service.save(many))).toEqual({
      status: 'invalid',
      fields: { reason: 'Escribe por qué se regresa.' },
      lines: [
        { position: 1, problem: 'Solo quedan 2 piezas por devolver.' },
        { position: 2, problem: 'Escribe un número, como 12 o 2.5.' }
      ]
    })
    expect(nothing(() => service.save(back({ reason: '4111 1111 1111 1111' })))).toMatchObject({ status: 'invalid', fields: { reason: expect.stringContaining('tarjeta') } })
    expect(nothing(() => service.save(back({ folio: 99 })))).toEqual({ status: 'invalid', fields: { lines: 'No existe esa venta.' }, lines: [] })
  })

  it('una pieza que ya no está a la venta sube su existencia y sigue inactiva', () => {
    sell()
    base.db.prepare('UPDATE products SET active = 0 WHERE id = ?').run(balatas)
    expect(service.save(back())).toMatchObject({ status: 'ok' })
    expect(rows(`SELECT active, stock_milli FROM products WHERE id = '${balatas}'`)).toEqual([{ active: 0, stock_milli: 11_000 }])
  })

  it('una buena que pasaría del tope de existencia se rechaza; dañada sí se recibe', () => {
    sell()
    base.stock(balatas, { stockMilli: 99_999_000 })
    expect(nothing(() => service.save(back()))).toEqual({ status: 'invalid', fields: {}, lines: [{ position: 1, problem: 'La existencia no puede pasar de 99,999.' }] })
    expect(service.save(back({ lines: [{ position: 1, quantity: '1', condition: 'danada' }] }))).toMatchObject({ status: 'ok' })
  })
})

describe('todo o nada, una sola vez y solo el administrador (009 CA6, CA9, TM1, TM4, TM5)', () => {
  it.each([
    ['sale_returns', "CREATE TRIGGER falla BEFORE INSERT ON sale_returns BEGIN SELECT RAISE(ABORT, 'sin espacio'); END"],
    ['sale_return_lines', "CREATE TRIGGER falla BEFORE INSERT ON sale_return_lines BEGIN SELECT RAISE(ABORT, 'sin espacio'); END"],
    ['stock_movements', "CREATE TRIGGER falla BEFORE INSERT ON stock_movements BEGIN SELECT RAISE(ABORT, 'sin espacio'); END"],
    ['audit_events', "CREATE TRIGGER falla BEFORE INSERT ON audit_events BEGIN SELECT RAISE(ABORT, 'sin espacio'); END"]
  ])('si falla al escribir en %s no queda nada ni hay log', (_table, trigger) => {
    sell()
    base.logs.length = 0
    base.db.exec(trigger)
    const input = cancel()
    nothing(() => expect(() => service.save(input)).toThrow(/sin espacio/))
    expect(base.logs).toEqual([])
    base.db.exec('DROP TRIGGER falla')
    expect(service.save(input)).toMatchObject({ status: 'ok' })
  })

  it('confirmar dos veces lo mismo registra una; con otros datos se avisa', () => {
    sell()
    sell()
    const input = back()
    const first = service.save(input)
    expect(nothing(() => service.save(input))).toEqual(first)
    const others: ReturnInput[] = [
      { ...input, folio: 2 },
      { ...input, reason: 'Otro motivo' },
      { ...input, lines: [{ position: 1, quantity: '2', condition: 'buena' }] },
      { ...input, lines: [{ position: 1, quantity: '1', condition: 'danada' }] },
      { ...input, lines: [...input.lines, { position: 2, quantity: '1', condition: 'buena' }] },
      cancel({ id: input.id })
    ]
    for (const other of others) expect(nothing(() => service.save(other)), JSON.stringify(other)).toEqual({ status: 'already-saved' })
    const all = cancel({ folio: 2 })
    const done = service.save(all)
    expect(done).toMatchObject({ status: 'ok' })
    expect(nothing(() => service.save(all))).toEqual(done)
  })

  it('un empleado o nadie no puede, ni llamando al servicio', () => {
    sell()
    base.enter(base.employee(), 'empleado')
    nothing(() => expect(() => service.save(back())).toThrow(/administrador/))
    base.sessions.end()
    nothing(() => expect(() => service.save(cancel())).toThrow())
  })

  it('el log dice qué pasó, sin dinero ni motivo', () => {
    sell()
    base.logs.length = 0
    service.save(back({ reason: ' ' }))
    service.save(back())
    expect(base.logs.map((l) => [l.level, l.message, l.fields?.context])).toEqual([
      ['warn', 'sale.return-rejected', { reason: 'invalid' }],
      ['info', 'sale.returned', { targetId: expect.any(String), lines: '1' }]
    ])
  })
})
