import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { catalogBase, type CatalogBase } from '../catalog/test-support'
import { newId } from '../db/ids'
import { createSalesQueries, type SalesQueries } from './sales-queries'
import { createSalesService } from './sales-service'

// Hora local, como el reloj de la PC: el día va de medianoche a medianoche.
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime()
let base: CatalogBase
let queries: SalesQueries
let now: number
let balatas: string
let luis: string
let sell: (over?: { at?: number; card?: string; quantity?: string; price?: number }) => number

beforeEach(async () => {
  base = await catalogBase()
  now = at(28, 12)
  queries = createSalesQueries(base.db, () => now)
  const service = createSalesService({ ...base.deps, clock: () => now })
  balatas = base.piece('0103', { name: 'Balatas', priceCents: 10_000, costCents: 6_000, stockMilli: 900_000 })
  luis = base.employee()
  sell = (over = {}) => {
    const today = now
    now = over.at ?? now
    const result = service.completeDiscounted({
      id: newId(),
      lines: [{ productId: balatas, quantity: over.quantity ?? '1', seenPriceCents: 10_000, priceCents: over.price }],
      payment: over.card ? { method: 'tarjeta', operationNumber: over.card } : { method: 'efectivo', received: '5000' }
    })
    now = today
    if (result.status !== 'ok') throw new Error(result.status)
    return result.folio
  }
})
afterEach(() => base.db.close())
/** Una venta de Luis, escrita sin el servicio de descuentos. */
const byLuis = (when = now) => {
  const folio = sell({ at: when })
  base.db.exec('DROP TRIGGER sales_no_update')
  base.db.prepare("UPDATE sales SET actor_user_id = ?, actor_name = 'Luis' WHERE seq = ?").run(luis, folio)
  base.db.exec("CREATE TRIGGER sales_no_update BEFORE UPDATE ON sales BEGIN SELECT RAISE(ABORT, 'x'); END")
  return folio
}
const folios = (page: { sales: { folio: number }[] }) => page.sales.map((s) => s.folio)

describe('ventas del día (008 CA9, CA12)', () => {
  it('sin ventas viene vacío, con el día de hoy', () => {
    expect(queries.list({})).toEqual({ sales: [], next: null, day: { date: '2026-12-28', count: 0, cashCents: 0, cardCents: 0 } })
  })

  it('las del día local, de la más reciente a la más antigua, con sus totales', () => {
    sell({ at: at(27, 23, 59) })
    sell({ at: at(28, 0, 0) })
    sell({ card: '123456', quantity: '3' })
    byLuis(at(28, 23, 59))
    sell({ at: at(29, 0, 0) })
    const today = queries.list({})
    expect(folios(today)).toEqual([4, 3, 2])
    expect(today.day).toEqual({ date: '2026-12-28', count: 3, cashCents: 20_000, cardCents: 30_000 })
    expect(folios(queries.list({ day: '2026-12-27' }))).toEqual([1])
    expect(queries.list({ day: '2026-12-27' }).day!.date).toBe('2026-12-27')
  })

  it('una venta conserva lo que se vendió aunque cambien la pieza y su precio', () => {
    sell({ quantity: '2', price: 8_000 })
    base.db.prepare("UPDATE products SET name = 'Otra', code = '9', code_key = '9', price_cents = 1, cost_cents = 1 WHERE id = ?").run(balatas)
    base.db.exec("UPDATE users SET name = 'Rosita' WHERE name = 'Rosa'")
    expect(queries.list({}).sales).toEqual([
      {
        folio: 1,
        occurredAt: now,
        actorName: 'Rosa',
        method: 'efectivo',
        operationNumber: null,
        totalCents: 16_000,
        receivedCents: 500_000,
        lines: [{ code: '0103', name: 'Balatas', unit: 'pieza', quantityMilli: 2000, listPriceCents: 10_000, priceCents: 8_000, amountCents: 16_000 }]
      }
    ])
  })

  it('de 50 en 50, sin repetir ni saltar, con los totales de todo el día', () => {
    for (let i = 0; i < 60; i++) sell()
    const first = queries.list({})
    const second = queries.list({ before: first.next! })
    expect([first.sales.length, second.sales.length, second.next]).toEqual([50, 10, null])
    expect(new Set([...folios(first), ...folios(second)]).size).toBe(60)
    expect([first.day!.count, second.day!.count]).toEqual([60, 60])
  })
})

describe('buscar por folio o número de operación (008 CA9, TM9)', () => {
  it('en cualquier día, sin totales', () => {
    sell({ at: at(1, 9) })
    sell({ at: at(2, 9), card: '000001' })
    expect(queries.list({ search: 'F-000001' })).toMatchObject({ day: null, next: null, sales: [{ folio: 1 }] })
    expect(folios(queries.list({ search: '1' }))).toEqual([1])
    expect(folios(queries.list({ search: '000001' }))).toEqual([2, 1])
    for (const none of ['99', 'hola', '', "' OR 1=1 --", '%']) expect(folios(queries.list({ search: none })), none).toEqual([])
  })
})

describe('mis ventas de hoy (008 CA10, TM2)', () => {
  it('solo las de esa persona y de hoy', () => {
    byLuis(at(27, 12))
    sell()
    byLuis()
    const mine = queries.mine(luis, {})
    expect(folios(mine)).toEqual([3])
    expect(mine.day).toEqual({ date: '2026-12-28', count: 1, cashCents: 10_000, cardCents: 0 })
    expect(folios(queries.mine(luis, { before: 3 }))).toEqual([])
  })
})

describe('datos de las piezas de la nota (008 CA3, CA8)', () => {
  it('en el orden pedido, con el costo solo si puede verlo; las que no existen no vienen', () => {
    const other = base.piece('0200', { stockMilli: undefined, active: 0 })
    const asked = [other, newId(), balatas]
    expect(queries.quote(asked, { withCost: true })).toEqual({
      pieces: [
        { productId: other, code: '0200', name: 'Pieza 0200', unit: 'pieza', priceCents: 10_000, costCents: null, stockMilli: null, active: false },
        { productId: balatas, code: '0103', name: 'Balatas', unit: 'pieza', priceCents: 10_000, costCents: 6_000, stockMilli: 900_000, active: true }
      ]
    })
    expect(queries.quote([balatas], { withCost: false }).pieces[0]!.costCents).toBeNull()
  })
})
