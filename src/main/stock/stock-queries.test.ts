import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { catalogBase, type CatalogBase } from '../catalog/test-support'
import { newId } from '../db/ids'
import { createReturnsService } from '../sales/returns-service'
import { createSalesService } from '../sales/sales-service'
import { createStockQueries, type StockQueries } from './stock-queries'

let base: CatalogBase
let queries: StockQueries
beforeEach(async () => {
  base = await catalogBase()
  queries = createStockQueries(base.db)
})
afterEach(() => base.db.close())

function product(code: string) {
  const id = newId()
  base.db.prepare("INSERT INTO products (id, code, code_key, name, name_key, category_id, price_cents, search_key, created_at, updated_at) VALUES (?, ?, ?, 'x', 'x', ?, 1, 'x', 1, 1)").run(id, code, code, base.categoryId('Balatas'))
  return id
}

describe('historial de movimientos (CA8, TM8)', () => {
  it('sin movimientos viene vacío', () => {
    expect(queries.history({ productId: product('1') })).toEqual({ movements: [], next: null })
  })

  it('del más reciente al más antiguo por orden real, solo los del producto y con todos sus datos', () => {
    const id = product('1')
    const other = product('2')
    base.stock(id, { stockMilli: 5000, at: 9000 })
    base.stock(other, { stockMilli: 1000 })
    base.stock(id, { stockMilli: 3000, kind: 'uso', at: 10 }) // el reloj se atrasó
    base.db
      .prepare(
        `INSERT INTO stock_movements (id, product_id, kind, change_milli, before_milli, after_milli, cost_cents, note, actor_user_id, actor_name, occurred_at)
         VALUES ('m', ?, 'entrada', 4000, 3000, 7000, 64000, 'nota 1204', ?, 'Rosa', 20)`
      )
      .run(id, base.adminId)
    const { movements, next } = queries.history({ productId: id })
    expect(next).toBeNull()
    expect(movements).toEqual([
      { seq: 4, kind: 'entrada', changeMilli: 4000, beforeMilli: 3000, afterMilli: 7000, costCents: 64000, note: 'nota 1204', saleFolio: null, actorName: 'Rosa', occurredAt: 20 },
      { seq: 3, kind: 'uso', changeMilli: -2000, beforeMilli: 5000, afterMilli: 3000, costCents: null, note: null, saleFolio: null, actorName: 'Rosa', occurredAt: 10 },
      { seq: 1, kind: 'conteo', changeMilli: 5000, beforeMilli: null, afterMilli: 5000, costCents: null, note: null, saleFolio: null, actorName: 'Rosa', occurredAt: 9000 }
    ])
  })

  it('una venta se lee como «venta» con su folio (008 CA6)', () => {
    const id = base.piece('0103', { priceCents: 100, stockMilli: 5000 })
    createSalesService(base.deps).complete({ id: newId(), lines: [{ productId: id, quantity: '2', seenPriceCents: 100 }], payment: { method: 'efectivo', received: '2' } })
    expect(queries.history({ productId: id }).movements[0]).toMatchObject({ kind: 'venta', saleFolio: 1, changeMilli: -2000, beforeMilli: 5000, afterMilli: 3000 })
  })

  it('una devolución se lee con el folio de su venta; la dañada no aparece (009 CA4)', () => {
    const id = base.piece('0103', { priceCents: 100, stockMilli: 5000 })
    createSalesService(base.deps).complete({ id: newId(), lines: [{ productId: id, quantity: '3', seenPriceCents: 100 }], payment: { method: 'efectivo', received: '3' } })
    const back = (condition: 'buena' | 'danada') => createReturnsService(base.deps).save({ kind: 'devolucion', id: newId(), folio: 1, lines: [{ position: 1, quantity: '1', condition }], reason: 'No le quedó' })
    expect([back('danada'), back('buena')]).toMatchObject([{ status: 'ok' }, { status: 'ok' }])
    expect(queries.history({ productId: id }).movements).toMatchObject([{ kind: 'devolucion', saleFolio: 1, changeMilli: 1000, beforeMilli: 2000, afterMilli: 3000 }, { kind: 'venta' }, { kind: 'conteo' }])
  })

  it('de 50 en 50, sin repetir ni saltar', () => {
    const id = product('1')
    for (let i = 1; i <= 100; i++) base.stock(id, { stockMilli: i * 1000 })
    const first = queries.history({ productId: id })
    const second = queries.history({ productId: id, before: first.next! })
    expect([first.movements.length, second.movements.length, second.next]).toEqual([50, 50, null])
    expect(first.next).toBe(first.movements.at(-1)!.seq)
    expect([...first.movements, ...second.movements].map((m) => m.afterMilli / 1000)).toEqual(Array.from({ length: 100 }, (_, i) => 100 - i))
    expect(first.movements.at(-1)!.beforeMilli).toBe(50_000)
    expect(second.movements.at(-1)!.beforeMilli).toBeNull()
  })
})
