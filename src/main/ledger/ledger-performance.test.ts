import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { catalogBase, NOW, type CatalogBase } from '../catalog/test-support'
import { inTransaction } from '../db/transaction'
import { createLedgerQueries } from './ledger-queries'

// 010, requisitos no funcionales: 50,000 ventas, 5,000 devoluciones, 100,000 movimientos y 10,000 gastos en un año.
const FACTOR = process.env.CI ? 3 : 1
const DAY = 24 * 60 * 60 * 1000
let base: CatalogBase
beforeAll(async () => {
  base = await catalogBase()
  const { db, adminId } = base
  inTransaction(db, () => {
    const products = Array.from({ length: 500 }, (_, i) => base.piece(String(i).padStart(4, '0'), { costCents: 6_000, stockMilli: 90_000_000 }))
    const left = products.map(() => 90_000_000)
    const sale = db.prepare("INSERT INTO sales (seq, id, method, total_cents, received_cents, line_count, actor_user_id, actor_name, occurred_at) VALUES (?, ?, 'efectivo', 20000, 20000, 2, ?, 'Rosa', ?)")
    const line = db.prepare(
      "INSERT INTO sale_lines (sale_id, position, product_id, code, name, unit, quantity_milli, list_price_cents, price_cents, amount_cents, cost_cents) VALUES (?, ?, ?, 'x', 'Pieza', 'pieza', 1000, 10000, 10000, 10000, ?)"
    )
    const back = db.prepare("INSERT INTO sale_returns (id, sale_id, kind, total_cents, reason, line_count, actor_user_id, actor_name, occurred_at) VALUES (?, ?, 'devolucion', 10000, 'No le quedó', 1, ?, 'Rosa', ?)")
    const backLine = db.prepare("INSERT INTO sale_return_lines VALUES (?, ?, 1, 1000, 10000, 'danada')")
    const move = db.prepare("INSERT INTO stock_movements (id, product_id, kind, change_milli, before_milli, after_milli, cost_cents, actor_user_id, actor_name, occurred_at) VALUES (?, ?, ?, -1000, ?, ?, ?, ?, 'Rosa', ?)")
    const entry = db.prepare("INSERT INTO ledger_entries (id, entry_id, version, action, kind, category, happened_on, concept, amount_cents, method, actor_user_id, actor_name, occurred_at) VALUES (?, ?, ?, ?, 'gasto', 'renta', ?, 'Gasto', 10000, 'efectivo', ?, 'Rosa', 1)")
    for (let i = 1; i <= 50_000; i++) {
      const at = NOW - Math.floor((50_000 - i) / 137) * DAY
      sale.run(i, `v${i}`, adminId, at)
      for (const k of [1, 2]) line.run(`v${i}`, k, products[(i + k * 7) % 500]!, i % 50 === 0 ? null : 6_000)
      if (i % 10 > 0) continue
      back.run(`d${i}`, `v${i}`, adminId, at + 1)
      backLine.run(`d${i}`, `v${i}`)
    }
    for (let i = 1; i <= 100_000; i++) {
      const p = i % 500
      const lost = i % 20 === 0
      move.run(`m${i}`, products[p]!, lost ? 'merma' : 'otro', left[p]!, left[p]! - 1000, lost ? 6_000 : null, adminId, NOW - Math.floor((100_000 - i) / 274) * DAY)
      left[p]! -= 1000
    }
    for (let i = 1; i <= 10_000; i++) {
      const day = new Date(NOW - (i % 365) * DAY).toISOString().slice(0, 10)
      entry.run(`g${i}`, `g${i}`, 1, 'alta', day, adminId)
      if (i % 5 === 0) entry.run(`c${i}`, `g${i}`, 2, 'correccion', day, adminId)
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
  const value = taken[Math.ceil(times * 0.95) - 1]!
  console.info(`${name}: p95 ${Math.round(value)} ms · máx ${Math.round(taken.at(-1)!)} ms`)
  return value
}

describe('rendimiento de las cuentas', { timeout: 30_000 }, () => {
  it('abrir un mes: p95 < 500 ms; un año: p95 < 1.5 s', () => {
    const queries = createLedgerQueries(base.db, () => NOW)
    const year = { from: '2025-12-22', to: '2026-12-21' }
    const all = queries.get(year)
    expect(all).toMatchObject({ status: 'ok', totals: { soldCents: 1_000_000_000, returnedCents: 50_000_000, expensesCents: 100_000_000, wasteCents: 5_000 * 6_000 }, missing: { count: 20 } })
    expect(p95('mes', 40, (i) => queries.get({ from: `2026-${String((i % 11) + 1).padStart(2, '0')}-01`, to: `2026-${String((i % 11) + 1).padStart(2, '0')}-28` }))).toBeLessThan(500 * FACTOR)
    expect(p95('año', 20, () => queries.get(year))).toBeLessThan(1500 * FACTOR)
    expect(p95('ver más', 40, (i) => queries.list({ ...year, before: { date: `2026-0${(i % 9) + 1}-15`, seq: 1 } }))).toBeLessThan(500 * FACTOR)
  })
})
