import { copyFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createCatalogQueries } from '../catalog/catalog-queries'
import { listBackups } from '../db/backup'
import { newId } from '../db/ids'
import { inTransaction } from '../db/transaction'
import { createExclusiveGate } from '../ipc/registry'
import { createBackupService, createTurn } from './backup-service'
import { createRestoreService } from './restore-service'
import { ADMIN_ID, testPc, type TestPc } from './test-support'

// RNF de la 005 con 5,000 productos y 100,000 movimientos: en CI, el triple.
const SLOWER = process.env.CI ? 3 : 1
let pc: TestPc

beforeAll(() => {
  pc = testPc()
  pc.login()
  const { db } = pc
  const category = (db.prepare('SELECT id FROM categories LIMIT 1').get() as { id: string }).id
  inTransaction(db, () => {
    const product = db.prepare(
      `INSERT INTO products (id, code, code_key, name, name_key, category_id, part_number, part_key, price_cents, universal, search_key, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 1, 1)`
    )
    const move = db.prepare(
      `INSERT INTO stock_movements (id, product_id, kind, change_milli, before_milli, after_milli, note, actor_user_id, actor_name, occurred_at)
       VALUES (?, ?, 'conteo', ?, ?, ?, 'nota de ejemplo', ?, 'Admin Prueba', ?)`
    )
    const products: string[] = []
    for (let i = 1; i <= 5000; i++) {
      const id = newId()
      const code = `P${i}`
      products.push(id)
      product.run(id, code, code.toLowerCase(), `Balata ${i}`, `balata ${i}`, category, `NP${i}`, `np${i}`, 100 + i, `p${i}\nnp${i}\nbalata${i}`)
    }
    for (let k = 0, before = 0; k < 20; k++) {
      const after = ((k * 7) % 11) * 1000
      for (const id of products) move.run(newId(), id, after - before, before, after, ADMIN_ID, k)
      before = after
    }
  })
}, 60_000)
afterAll(() => pc.close())

describe('tiempos con el volumen del plan (005 CA1, CA8)', () => {
  const turn = createTurn()

  it('el diario tarda menos de 10 s y no frena la búsqueda (p95 < 300 ms)', async () => {
    const { db, sessions, logger, dataDir, backupsDir, disk } = pc
    const service = createBackupService({ db, sessions, logger, clock: () => pc.time.now, dataDir, backupsDir, disk, turn })
    const queries = createCatalogQueries(db)
    const times: number[] = []
    let running = true
    const start = performance.now()
    const daily = service.runDaily().finally(() => (running = false))
    // El tiempo de cada búsqueda cuenta desde que se pide: incluye lo que espere a que el proceso atienda.
    while (running) {
      const asked = performance.now()
      await new Promise((r) => setTimeout(r, 0))
      queries.search({ text: 'balata', offset: 0 })
      times.push(performance.now() - asked)
    }
    expect(await daily).toBe('done')
    const total = performance.now() - start
    times.sort((a, b) => a - b)
    const p95 = times[Math.floor(times.length * 0.95)] ?? 0
    console.info(`diario: ${Math.round(total)} ms · ${times.length} búsquedas, p95 ${Math.round(p95)} ms, máx ${Math.round(times.at(-1) ?? 0)} ms`)
    expect(total).toBeLessThan(10_000 * SLOWER)
    expect(times.length).toBeGreaterThan(0)
    expect(p95).toBeLessThan(300 * SLOWER)
  }, 60_000)

  it('abrir y restaurar tarda menos de 30 s', async () => {
    const { db, sessions, logger, dataDir, dbFile, backupsDir, disk } = pc
    const file = listBackups(backupsDir)[0]!.file
    copyFileSync(join(backupsDir, file), join(pc.usb, 'copia.sqlite'))
    const service = createRestoreService({ db, sessions, logger, clock: () => pc.time.now, dataDir, dbFile, backupsDir, disk, turn, gate: createExclusiveGate(), verify: async () => true })
    const start = performance.now()
    const opened = await service.open({ from: 'file' }, async () => join(pc.usb, 'copia.sqlite'), {})
    if (opened.status !== 'ready') throw new Error(JSON.stringify(opened))
    const middle = performance.now()
    expect(await service.restore({ token: opened.token, password: 'x' }, {})).toEqual({ status: 'ok' })
    const total = performance.now() - start
    console.info(`abrir: ${Math.round(middle - start)} ms · restaurar: ${Math.round(total - (middle - start))} ms`)
    expect(total).toBeLessThan(30_000 * SLOWER)
    expect(db.prepare('SELECT COUNT(*) AS n FROM stock_movements').get()).toEqual({ n: 100_003 })
  }, 120_000)
})
