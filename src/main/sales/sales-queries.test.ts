import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { SalesPage } from '@shared/schemas/sales'
import { catalogBase, type CatalogBase } from '../catalog/test-support'
import { newId } from '../db/ids'
import { createReturnsService } from './returns-service'
import { createSalesQueries, type SalesQueries } from './sales-queries'
import { createSalesService } from './sales-service'

// Hora local, como el reloj de la PC: el día va de medianoche a medianoche.
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime()
let base: CatalogBase
let queries: SalesQueries
let now: number
let balatas: string
let luis: string
let giveBack: (folio: number, over?: { at?: number; quantity?: string; condition?: 'buena' | 'danada'; cancel?: boolean }) => void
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
  const returns = createReturnsService({ ...base.deps, clock: () => now })
  giveBack = (folio, over = {}) => {
    const today = now
    now = over.at ?? now
    const condition = over.condition ?? 'buena'
    const common = { id: newId(), folio, reason: 'No le quedó' }
    const result = returns.save(over.cancel ? { kind: 'cancelacion', ...common, lines: [{ position: 1, condition }] } : { kind: 'devolucion', ...common, lines: [{ position: 1, quantity: over.quantity ?? '1', condition }] })
    now = today
    if (result.status !== 'ok') throw new Error(result.status)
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
const salesOf = (page: SalesPage) => page.entries.flatMap((e) => (e.kind === 'venta' ? [e.sale] : []))
const folios = (page: SalesPage) => salesOf(page).map((s) => s.folio)
const NONE = { cents: 0, cancellations: 0, returns: 0 }

describe('ventas del día (008 CA9, CA12)', () => {
  it('sin ventas viene vacío, con el día de hoy', () => {
    expect(queries.list({})).toEqual({ entries: [], next: null, day: { date: '2026-12-28', count: 0, cashCents: 0, cardCents: 0, returned: NONE } })
  })

  it('las del día local, de la más reciente a la más antigua, con sus totales', () => {
    sell({ at: at(27, 23, 59) })
    sell({ at: at(28, 0, 0) })
    sell({ card: '123456', quantity: '3' })
    byLuis(at(28, 23, 59))
    sell({ at: at(29, 0, 0) })
    const today = queries.list({})
    expect(folios(today)).toEqual([4, 3, 2])
    expect(today.day).toEqual({ date: '2026-12-28', count: 3, cashCents: 20_000, cardCents: 30_000, returned: NONE })
    expect(folios(queries.list({ day: '2026-12-27' }))).toEqual([1])
    expect(queries.list({ day: '2026-12-27' }).day!.date).toBe('2026-12-27')
  })

  it('una venta conserva lo que se vendió aunque cambien la pieza y su precio', () => {
    sell({ quantity: '2', price: 8_000 })
    base.db.prepare("UPDATE products SET name = 'Otra', code = '9', code_key = '9', price_cents = 1, cost_cents = 1 WHERE id = ?").run(balatas)
    base.db.exec("UPDATE users SET name = 'Rosita' WHERE name = 'Rosa'")
    expect(salesOf(queries.list({}))).toEqual([
      {
        folio: 1,
        occurredAt: now,
        actorName: 'Rosa',
        method: 'efectivo',
        operationNumber: null,
        totalCents: 16_000,
        receivedCents: 500_000,
        lines: [{ position: 1, code: '0103', name: 'Balatas', unit: 'pieza', quantityMilli: 2000, listPriceCents: 10_000, priceCents: 8_000, amountCents: 16_000 }],
        returns: []
      }
    ])
  })

  it('de 50 en 50, sin repetir ni saltar, con los totales de todo el día', () => {
    for (let i = 0; i < 60; i++) sell()
    const first = queries.list({})
    const second = queries.list({ before: first.next! })
    expect([first.entries.length, second.entries.length, second.next]).toEqual([50, 10, null])
    expect(new Set([...folios(first), ...folios(second)]).size).toBe(60)
    expect([first.day!.count, second.day!.count]).toEqual([60, 60])
  })
})

describe('buscar por folio o número de operación (008 CA9, TM9)', () => {
  it('en cualquier día, sin totales', () => {
    sell({ at: at(1, 9) })
    sell({ at: at(2, 9), card: '000001' })
    expect(queries.list({ search: 'F-000001' })).toMatchObject({ day: null, next: null, entries: [{ kind: 'venta', sale: { folio: 1 } }] })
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
    expect(mine.day).toEqual({ date: '2026-12-28', count: 1, cashCents: 10_000, cardCents: 0, returned: null })
    expect(folios(queries.mine(luis, { before: { at: now, kind: 'venta', seq: 3 } }))).toEqual([])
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

describe('cancelaciones y devoluciones (009 CA5, CA7, CA8, TM2)', () => {
  const kinds = (page: SalesPage) => page.entries.map((e) => (e.kind === 'venta' ? `venta ${e.sale.folio}` : `${e.back.kind} ${e.folio}`))

  it('se mezclan por hora, y se restan del efectivo del día en que se regresó', () => {
    sell({ at: at(27, 10), card: '123456', quantity: '3' })
    const yesterday = queries.list({ day: '2026-12-27' })
    sell({ at: at(28, 9) })
    giveBack(1, { at: at(28, 10) })
    sell({ at: at(28, 11) })
    giveBack(3, { at: at(28, 11, 30), cancel: true })
    const today = queries.list({})
    expect(kinds(today)).toEqual(['cancelacion 3', 'venta 3', 'devolucion 1', 'venta 2'])
    expect(today.day).toEqual({ date: '2026-12-28', count: 2, cashCents: 20_000, cardCents: 0, returned: { cents: 20_000, cancellations: 1, returns: 1 } })
    // El dinero de ayer no cambia; su venta sí dice que tuvo una devolución.
    const after = queries.list({ day: '2026-12-27' })
    expect(after.day).toEqual(yesterday.day)
    expect(kinds(after)).toEqual(['venta 1'])
    expect(salesOf(after)[0]!.returns).toHaveLength(1)
  })

  it('un día sin ventas puede terminar con menos efectivo del que entró', () => {
    sell({ at: at(27, 10) })
    giveBack(1)
    expect(queries.list({})).toMatchObject({ day: { count: 0, cashCents: 0, returned: { cents: 10_000, returns: 1 } }, entries: [{ kind: 'devolucion', folio: 1, soldAt: at(27, 10) }] })
  })

  it('cada devolución dice qué regresó, cómo venía, por qué y quién; también en la búsqueda', () => {
    sell({ quantity: '3', price: 8_000 })
    giveBack(1, { at: at(28, 13), condition: 'danada' })
    giveBack(1, { at: at(29, 9), quantity: '2' })
    const [sale] = salesOf(queries.list({ search: 'F-000001' }))
    const line = { position: 1, code: '0103', name: 'Balatas', unit: 'pieza' }
    expect(sale!.returns).toEqual([
      { seq: 2, kind: 'devolucion', occurredAt: at(29, 9), totalCents: 16_000, reason: 'No le quedó', actorName: 'Rosa', lines: [{ ...line, quantityMilli: 2000, amountCents: 16_000, condition: 'buena' }] },
      { seq: 1, kind: 'devolucion', occurredAt: at(28, 13), totalCents: 8_000, reason: 'No le quedó', actorName: 'Rosa', lines: [{ ...line, quantityMilli: 1000, amountCents: 8_000, condition: 'danada' }] }
    ])
    expect(queries.list({ day: '2026-12-29' }).entries).toEqual([{ kind: 'devolucion', folio: 1, soldAt: now, back: sale!.returns[0] }])
  })

  it('de 50 en 50 aunque todo sea a la misma hora, sin repetir ni saltar', () => {
    for (let i = 1; i <= 40; i++) {
      sell()
      giveBack(i)
    }
    const seen: string[] = []
    let before: SalesPage['next'] | undefined
    do {
      const page = queries.list(before ? { before } : {})
      seen.push(...page.entries.map((e) => (e.kind === 'venta' ? `v${e.sale.folio}` : `d${e.back.seq}`)))
      before = page.next
    } while (before)
    expect([seen.length, new Set(seen).size]).toEqual([80, 80])
    expect(seen.slice(0, 2)).toEqual(['d40', 'd39'])
    expect(seen.at(-1)).toBe('v1')
  })

  it('el empleado ve lo devuelto de su venta de hoy, sin motivo ni quién, y nada de las demás', () => {
    const old = byLuis(at(27, 12))
    const mine = byLuis()
    const other = sell()
    for (const folio of [old, other]) giveBack(folio)
    giveBack(mine, { condition: 'danada' })
    const page = queries.mine(luis, {})
    expect(kinds(page)).toEqual([`venta ${mine}`])
    expect(salesOf(page)[0]!.returns).toMatchObject([{ kind: 'devolucion', totalCents: 10_000, reason: null, actorName: null, lines: [{ condition: 'danada' }] }])
    expect(page.day!.returned).toBeNull()
    expect(JSON.stringify(page)).not.toMatch(/No le quedó|Rosa/)
  })
})
