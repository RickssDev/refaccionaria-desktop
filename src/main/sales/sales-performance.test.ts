import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { catalogBase, NOW, type CatalogBase } from '../catalog/test-support'
import { createCatalogQueries } from '../catalog/catalog-queries'
import { newId } from '../db/ids'
import { inTransaction } from '../db/transaction'
import { createReturnsService } from './returns-service'
import { createSalesQueries } from './sales-queries'
import { createSalesService } from './sales-service'

// 008, requisitos no funcionales: 5,000 productos, 100,000 movimientos y 50,000 ventas; 009: 5,000 devoluciones.
const FACTOR = process.env.CI ? 3 : 1
const DAY = 24 * 60 * 60 * 1000
let base: CatalogBase
const products: string[] = []

beforeAll(async () => {
  base = await catalogBase()
  const { db, adminId } = base
  inTransaction(db, () => {
    for (let i = 1; i <= 5000; i++) products.push(base.piece(String(i).padStart(4, '0'), { priceCents: 10_000, stockMilli: 9_000_000 }))
    const sale = db.prepare(
      "INSERT INTO sales (seq, id, method, total_cents, operation_number, received_cents, line_count, actor_user_id, actor_name, occurred_at) VALUES (?, ?, ?, 20000, ?, ?, 2, ?, 'Rosa', ?)"
    )
    const line = db.prepare("INSERT INTO sale_lines (sale_id, position, product_id, code, name, unit, quantity_milli, list_price_cents, price_cents, amount_cents) VALUES (?, ?, ?, 'x', 'Pieza', 'pieza', 1000, 10000, 10000, 10000)")
    const move = db.prepare("INSERT INTO stock_movements (id, product_id, kind, change_milli, before_milli, after_milli, actor_user_id, actor_name, occurred_at, sale_id) VALUES (?, ?, 'venta', -1000, ?, ?, ?, 'Rosa', ?, ?)")
    const back = db.prepare("INSERT INTO sale_returns (id, sale_id, kind, total_cents, reason, line_count, actor_user_id, actor_name, occurred_at) VALUES (?, ?, 'devolucion', 10000, 'No le quedó', 1, ?, 'Rosa', ?)")
    const backLine = db.prepare("INSERT INTO sale_return_lines VALUES (?, ?, 1, 1000, 10000, 'buena')")
    const enter = db.prepare("INSERT INTO stock_movements (id, product_id, kind, change_milli, before_milli, after_milli, actor_user_id, actor_name, occurred_at, return_id) VALUES (?, ?, 'devolucion', 1000, ?, ?, ?, 'Rosa', ?, ?)")
    const left = products.map(() => 9_000_000)
    for (let i = 1; i <= 50_000; i++) {
      const id = newId()
      const at = NOW - Math.floor((50_000 - i) / 150) * DAY
      const card = i % 3 === 0
      sale.run(i, id, card ? 'tarjeta' : 'efectivo', card ? String(100_000_000 + i) : null, card ? null : 20_000, adminId, at)
      for (let k = 0; k < 2; k++) {
        const p = (i * 7 + k * 31) % 5000
        line.run(id, k + 1, products[p]!)
        move.run(`${id}:${k}`, products[p]!, left[p]!, left[p]! - 1000, adminId, at, id)
        left[p]! -= 1000
      }
      if (i % 10 > 0) continue
      const p = (i * 7) % 5000
      back.run(`d${i}`, id, adminId, at + 1)
      backLine.run(`d${i}`, id)
      enter.run(`d${i}`, products[p]!, left[p]!, left[p]! + 1000, adminId, at + 1, `d${i}`)
      left[p]! += 1000
    }
  })
}, 60_000)
afterAll(() => base.db.close())

function p95(name: string, times: number, run: (i: number) => void): number {
  const taken = Array.from({ length: times }, (_, i) => {
    const start = performance.now()
    run(i)
    return performance.now() - start
  }).sort((a, b) => a - b)
  const value = taken[Math.floor(times * 0.95) - 1]!
  console.info(`${name}: p95 ${Math.round(value)} ms · máx ${Math.round(taken.at(-1)!)} ms`)
  return value
}

describe('rendimiento con 50,000 ventas', { timeout: 30_000 }, () => {
  it('buscar piezas, abrir un día y buscar una venta: p95 < 100 ms en el main', () => {
    expect(base.count('stock_movements')).toBeGreaterThanOrEqual(100_000)
    const queries = createSalesQueries(base.db, () => NOW)
    const catalog = createCatalogQueries(base.db)
    expect(queries.list({}).day).toMatchObject({ count: 150, returned: { returns: 15 } })
    expect(base.db.prepare('SELECT COUNT(*) AS n FROM sale_returns').get()).toEqual({ n: 5000 })
    expect(p95('catálogo', 100, (i) => catalog.search({ text: String(i) }))).toBeLessThan(100 * FACTOR)
    expect(p95('día', 100, (i) => queries.list({ day: new Date(NOW - i * DAY).toISOString().slice(0, 10) }))).toBeLessThan(100 * FACTOR)
    expect(p95('mis ventas', 100, () => queries.mine(base.adminId, {}))).toBeLessThan(100 * FACTOR)
    expect(p95('buscar', 100, (i) => queries.list({ search: String(i % 2 ? i * 400 + 1 : 100_000_000 + i * 3) }))).toBeLessThan(100 * FACTOR)
  })

  it('guardar una venta de 20 piezas: p95 < 500 ms', () => {
    const service = createSalesService(base.deps)
    const save = (i: number) =>
      expect(
        service.complete({ id: newId(), lines: products.slice(i * 20, i * 20 + 20).map((productId) => ({ productId, quantity: '1', seenPriceCents: 10_000 })), payment: { method: 'efectivo', received: '2000' } })
      ).toMatchObject({ status: 'ok' })
    expect(p95('guardar', 60, save)).toBeLessThan(500 * FACTOR)
    const returns = createReturnsService(base.deps)
    const lines = Array.from({ length: 20 }, (_, i) => ({ position: i + 1, quantity: '1', condition: 'buena' as const }))
    expect(p95('devolver', 60, (i) => expect(returns.save({ kind: 'devolucion', id: newId(), folio: 50_001 + i, lines, reason: 'No le quedaron' })).toMatchObject({ status: 'ok' }))).toBeLessThan(500 * FACTOR)
  })
})
