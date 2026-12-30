import { copyFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAuthService } from '../auth/auth-service'
import { backupFileName, createCopy, listBackups } from '../db/backup'
import { bundledMigrations, migrate } from '../db/migrator'
import { createAuthChannels } from '../ipc/channels/auth'
import { createUsersChannels } from '../ipc/channels/users'
import { createExclusiveGate, registerChannels } from '../ipc/registry'
import { createUsersService } from '../users/users-service'
import { createBackupService, createTurn } from './backup-service'
import { publishDatabase } from './publish'
import { createRestoreService, type RestoreServiceDeps } from './restore-service'
import { ADMIN_ID, DAY, EMPLOYEE_ID, fixture, testPc, type TestPc } from './test-support'

const PW = 'clave-1'
const NEW_ID = '019b4000-0000-7000-8000-0000000000aa'
/** En los tests, la huella de cada perfil de la base de referencia acepta una clave sencilla. */
const verify = async (password: string, stored: string) => stored === `dato-ficticio-${password.replace('clave-', '')}`

let pc: TestPc
let gate: ReturnType<typeof createExclusiveGate>
let turn: ReturnType<typeof createTurn>
beforeEach(() => {
  pc = testPc()
  pc.login()
  gate = createExclusiveGate()
  turn = createTurn()
})
afterEach(() => pc.close())

const service = (over: Partial<RestoreServiceDeps> = {}, on = pc) =>
  createRestoreService({ db: on.db, sessions: on.sessions, logger: on.logger, clock: () => on.time.now, dataDir: on.dataDir, dbFile: on.dbFile, backupsDir: on.backupsDir, disk: on.disk, turn, gate, verify, ...over })
const backupAt = new Date(2026, 11, 20, 9, 3).getTime()
/** Un respaldo de la lista hecho con la base de referencia del esquema `n`. */
const listed = (n = 4, on = pc) => {
  const file = backupFileName(n, new Date(backupAt), 'daily')
  copyFileSync(fixture(n), join(on.backupsDir, file))
  return file
}
const noDialog = async () => null
const openList = async (s: ReturnType<typeof service>, file: string) => {
  const result = await s.open({ from: 'list', file }, noDialog, { operationId: 'abrir' })
  if (result.status !== 'ready') throw new Error(`no se abrió: ${JSON.stringify(result)}`)
  return result
}
const tables = ['users', 'categories', 'vehicle_models', 'products', 'product_fitments', 'stock_movements'] as const
const SELECT = {
  users: 'SELECT * FROM users ORDER BY id',
  categories: 'SELECT * FROM categories ORDER BY id',
  vehicle_models: 'SELECT * FROM vehicle_models ORDER BY id',
  products: 'SELECT * FROM products ORDER BY id',
  product_fitments: 'SELECT * FROM product_fitments ORDER BY id',
  stock_movements: 'SELECT * FROM stock_movements ORDER BY seq'
}
const snapshot = (db: DatabaseSync) => JSON.stringify(tables.map((t) => db.prepare(SELECT[t]).all()))
const auditIds = (db: DatabaseSync) => db.prepare('SELECT id FROM audit_events ORDER BY id').all().map((r) => r.id as string)
/** Cambios posteriores al respaldo: un perfil, un producto y un evento. */
const later = () => {
  pc.db.prepare("INSERT INTO users (id, name, name_key, role, password_hash, created_at, updated_at) VALUES (?, 'Nueva', 'nueva', 'empleado', 'x', 9, 9)").run(NEW_ID)
  pc.db.exec("UPDATE products SET price_cents = 777 WHERE code = '0001'")
  pc.db.prepare("INSERT INTO audit_events (id, occurred_at, actor_name, action, result) VALUES (?, ?, 'Admin Prueba', 'user.created', 'ok')").run(NEW_ID, pc.time.now - 5)
}
const prepared = () => readdirSync(pc.dataDir).filter((f) => f.startsWith('restaurar'))
const restored = () => pc.events('backup.restored')

describe('abrir un respaldo (005 CA7)', () => {
  it('dice de cuándo es, qué trae y qué hay hoy, sin cambiar nada', async () => {
    const before = snapshot(pc.db)
    later()
    pc.db.exec("DELETE FROM users WHERE name = 'Nueva'")
    pc.db.exec("UPDATE products SET price_cents = 18500 WHERE code = '0001'")
    const result = await openList(service(), listed())
    expect(result).toEqual({ status: 'ready', token: expect.any(String), at: backupAt, kind: 'daily', brings: { products: 3, users: 2, sales: 0 }, now: { products: 3, users: 2, sales: 0 } })
    expect(snapshot(pc.db)).toBe(before)
    expect(restored()).toEqual([])
  })

  it('desde un archivo: cancelar no hace nada y uno malo se rechaza con su fecha en la bitácora', async () => {
    const s = service()
    expect(await s.open({ from: 'file' }, noDialog, {})).toEqual({ status: 'cancelled' })
    expect(restored()).toEqual([])
    const newer = join(pc.usb, 'Refaccionaria 2026-12-20 090300.sqlite')
    copyFileSync(fixture(4), newer)
    const db = new DatabaseSync(newer)
    db.exec("INSERT INTO schema_migrations VALUES (99, 'futura', 'x', 'x')")
    db.close()
    expect(await s.open({ from: 'file' }, async () => newer, {})).toEqual({ status: 'rejected', reason: 'newer' })
    expect(await s.open({ from: 'file' }, async () => join(pc.usb, 'nada.sqlite'), {})).toEqual({ status: 'rejected', reason: 'unreadable' })
    expect(restored()).toEqual([
      { actor_user_id: ADMIN_ID, actor_name: 'Admin Prueba', action: 'backup.restored', result: 'rechazado', detail: { reason: 'newer', backupAt } },
      { actor_user_id: ADMIN_ID, actor_name: 'Admin Prueba', action: 'backup.restored', result: 'rechazado', detail: { reason: 'unreadable' } }
    ])
  })

  it('un archivo de la red se rechaza sin leerlo (P12)', async () => {
    const file = join(pc.usb, 'Refaccionaria 2026-12-20 090300.sqlite')
    copyFileSync(fixture(4), file)
    pc.disk.network = true
    const read = vi.spyOn(pc.disk, 'freeBytes')
    expect(await service().open({ from: 'file' }, async () => file, {})).toEqual({ status: 'rejected', reason: 'network' })
    expect(read).not.toHaveBeenCalled()
    expect(prepared()).toEqual([])
    expect(restored()).toMatchObject([{ result: 'rechazado', detail: { reason: 'network' } }])
  })

  it('la copia preparada no sobrevive a la sesión ni al primer perfil (TM9)', async () => {
    const s = service()
    await openList(s, listed())
    expect(prepared()).not.toEqual([])
    pc.sessions.end()
    expect(prepared()).toEqual([])
    pc.login()
    // La sesión termina mientras se comprueba: tampoco queda.
    const opening = s.open({ from: 'list', file: listed() }, noDialog, {})
    pc.sessions.end()
    expect(await opening).toEqual({ status: 'cancelled' })
    expect(prepared()).toEqual([])
  })

  it('si Windows tiene ocupada la copia preparada, ni cerrar sesión, ni entrar, ni restaurar fallan', async () => {
    const s = service()
    await openList(s, listed())
    const inUse = new DatabaseSync(join(pc.dataDir, 'restaurar.tmp'), { readOnly: true })
    inUse.prepare('SELECT 1 FROM users').get()
    expect(() => pc.sessions.end()).not.toThrow()
    expect(() => pc.login()).not.toThrow()
    inUse.close()
    // Lo que no se pudo borrar entonces se borra al abrir otro.
    const { token } = await openList(s, listed())
    const again = new DatabaseSync(join(pc.dataDir, 'restaurar.tmp'), { readOnly: true })
    again.prepare('SELECT 1 FROM users').get()
    expect(await s.restore({ token, password: PW }, {})).toEqual({ status: 'ok' })
    again.close()
    expect(pc.logs.filter((l) => l.message === 'backup.clean-failed')).not.toEqual([])
  })

  it('de la lista solo acepta nombres que están en la lista (TM5)', async () => {
    copyFileSync(fixture(4), join(pc.dir, 'fuera.sqlite'))
    for (const file of ['../fuera.sqlite', 'fuera.sqlite', backupFileName(4, new Date(2020, 1, 1)), pc.dbFile]) expect(await service().open({ from: 'list', file }, noDialog, {})).toEqual({ status: 'rejected', reason: 'unreadable' })
  })
})

describe('restaurar (005 CA8, CA9, CA14)', () => {
  it.each([2, 3, 4])('esquema %i: queda exactamente lo del respaldo, con la misma conexión abierta', async (n) => {
    const reference = new DatabaseSync(':memory:')
    const source = new DatabaseSync(join(pc.dir, 'ref.sqlite'))
    source.close()
    copyFileSync(fixture(n), join(pc.dir, 'ref.sqlite'))
    const expected = new DatabaseSync(join(pc.dir, 'ref.sqlite'))
    await migrate(expected, bundledMigrations())
    const want = JSON.parse(snapshot(expected)) as unknown[][]
    expected.close()
    reference.close()
    later()
    const held = pc.db.prepare('SELECT COUNT(*) AS n FROM users')
    const s = service()
    const { token } = await openList(s, listed(n))
    expect(await s.restore({ token, password: PW }, { operationId: 'op' })).toEqual({ status: 'ok' })
    const got = JSON.parse(snapshot(pc.db)) as unknown[][]
    // Las categorías iniciales llevan la hora en que se migra: solo esas dos columnas pueden variar.
    const plain = (all: unknown[][]) => all.map((rows, i) => (i === 1 && n === 2 ? (rows as Record<string, unknown>[]).map((r) => ({ ...r, created_at: 0, updated_at: 0 })) : rows))
    expect(plain(got)).toEqual(plain(want))
    expect(held.get()).toEqual({ n: 2 })
    expect(pc.db.prepare('PRAGMA journal_mode').get()).toEqual({ journal_mode: 'wal' })
    expect(pc.db.prepare('PRAGMA integrity_check').get()).toEqual({ integrity_check: 'ok' })
    expect(readdirSync(pc.dataDir).filter((f) => f.startsWith('restaurar'))).toEqual([])
    // Otra conexión, como al volver a abrir el programa, ve lo mismo.
    const again = new DatabaseSync(pc.dbFile, { readOnly: true })
    expect(snapshot(again)).toBe(snapshot(pc.db))
    again.close()
  })

  it('la bitácora es la del respaldo, más lo ocurrido después, más la restauración, sin repetidos (P15, TM8)', async () => {
    later()
    const before = auditIds(pc.db)
    const s = service()
    const { token } = await openList(s, listed())
    await s.restore({ token, password: PW }, { operationId: 'op' })
    const after = auditIds(pc.db)
    expect(after).toEqual(expect.arrayContaining(before))
    expect(after).toHaveLength(before.length + 1)
    expect(restored()).toEqual([{ actor_user_id: ADMIN_ID, actor_name: 'Admin Prueba', action: 'backup.restored', result: 'ok', detail: { backupAt, kind: 'daily', from: 'pc' } }])
    expect(pc.logs.some((l) => l.message === 'restore.done')).toBe(true)
  })

  it('antes guarda un respaldo de cómo estaba todo, que se puede restaurar', async () => {
    later()
    const before = snapshot(pc.db)
    const s = service()
    await s.restore({ token: (await openList(s, listed())).token, password: PW }, {})
    const previous = listBackups(pc.backupsDir).find((b) => b.kind === 'before-restore')!
    expect(previous.at).toBe(pc.time.now)
    pc.login()
    const back = await openList(s, previous.file)
    expect(back).toMatchObject({ kind: 'before-restore', brings: { products: 3, users: 3, sales: 0 } })
    expect(await s.restore({ token: back.token, password: PW }, {})).toEqual({ status: 'ok' })
    expect(snapshot(pc.db)).toBe(before)
  })

  it('cierra la sesión', async () => {
    const s = service()
    await s.restore({ token: (await openList(s, listed())).token, password: PW }, {})
    expect(pc.sessions.get()).toBeNull()
  })

  it('conserva de esta PC la última copia en USB y el código de equipo; quita las marcas y une lo usado por soporte (CA12, TM7)', async () => {
    pc.setMeta('usb_copy_last', JSON.stringify({ at: 7, by: 'Rosa' }))
    pc.setMeta('install_id', 'este-equipo')
    pc.setMeta('support_nonces_used', JSON.stringify(['b', 'c']))
    const file = backupFileName(4, new Date(backupAt), 'daily')
    const old = new DatabaseSync(join(pc.dir, 'viejo.sqlite'))
    old.close()
    copyFileSync(fixture(4), join(pc.dir, 'viejo.sqlite'))
    const source = new DatabaseSync(join(pc.dir, 'viejo.sqlite'))
    source.exec(`INSERT INTO app_meta VALUES ('support_nonces_used', '["a","b"]'), ('usb_copy_last', '{"at":1,"by":"Otra"}'), ('restore_attempts', '{"count":3,"until":0}')`)
    await createCopy(source, join(pc.backupsDir, file), { at: backupAt, kind: 'daily' })
    source.close()
    const s = service()
    expect(await s.restore({ token: (await openList(s, file)).token, password: PW }, {})).toEqual({ status: 'ok' })
    const meta = Object.fromEntries(pc.db.prepare('SELECT key, value FROM app_meta').all().map((r) => [r.key, r.value]))
    expect(meta).toEqual({ install_id: 'este-equipo', usb_copy_last: JSON.stringify({ at: 7, by: 'Rosa' }), support_nonces_used: JSON.stringify(['a', 'b', 'c']) })
  })
})

describe('ventas (008 CA15)', () => {
  const sell = (db: DatabaseSync, seq: number) =>
    db.prepare("INSERT INTO sales (seq, id, method, total_cents, received_cents, line_count, actor_user_id, actor_name, occurred_at) VALUES (?, ?, 'efectivo', 100, 100, 1, ?, 'Admin Prueba', 1)").run(seq, `venta-${seq}`, ADMIN_ID)
  /** Un respaldo con `sales` ventas y, si se dice, un tope de folio propio. */
  const withSales = async (sales: number, floor?: string) => {
    const path = join(pc.dir, 'con-ventas.sqlite')
    copyFileSync(fixture(4), path)
    const source = new DatabaseSync(path)
    await migrate(source, bundledMigrations())
    for (let i = 1; i <= sales; i++) sell(source, i)
    if (floor) source.prepare("INSERT INTO app_meta VALUES ('folio_floor', ?)").run(floor)
    const file = backupFileName(5, new Date(backupAt), 'daily')
    await createCopy(source, join(pc.backupsDir, file), { at: backupAt, kind: 'daily' })
    source.close()
    return file
  }

  it('un respaldo con devoluciones vuelve igual, y uno de la versión anterior se abre con sus ventas (009 CA13)', async () => {
    const source = new DatabaseSync(join(pc.dir, 'viejo-5.sqlite'))
    source.close()
    copyFileSync(fixture(5), join(pc.dir, 'viejo-5.sqlite'))
    for (const schema of [5, 6]) {
      const old = new DatabaseSync(join(pc.dir, 'viejo-5.sqlite'))
      if (schema === 6) {
        await migrate(old, bundledMigrations())
        const saleId = (old.prepare('SELECT id FROM sales WHERE seq = 1').get() as { id: string }).id
        old.prepare("INSERT INTO sale_returns VALUES (1, 'd1', ?, 'devolucion', 18500, 'No le quedó', 1, ?, 'Admin Prueba', 1)").run(saleId, ADMIN_ID)
        old.prepare("INSERT INTO sale_return_lines VALUES ('d1', ?, 1, 1000, 18500, 'danada')").run(saleId)
      }
      const file = backupFileName(schema, new Date(backupAt + schema), 'daily')
      await createCopy(old, join(pc.backupsDir, file), { at: backupAt, kind: 'daily' })
      old.close()
      pc.login()
      const s = service()
      expect(await s.restore({ token: (await openList(s, file)).token, password: PW }, {}), `esquema ${schema}`).toEqual({ status: 'ok' })
      expect(pc.db.prepare('SELECT COUNT(*) AS n FROM sales').get()).toEqual({ n: 2 })
      expect(pc.db.prepare('SELECT reason FROM sale_returns').all()).toEqual(schema === 6 ? [{ reason: 'No le quedó' }] : [])
    }
  })

  it('un respaldo con gastos vuelve igual, y uno de la versión anterior se abre sin ellos (010 CA12)', async () => {
    const old = join(pc.dir, 'viejo-6.sqlite')
    copyFileSync(fixture(6), old)
    for (const schema of [6, 7]) {
      const db = new DatabaseSync(old)
      if (schema === 7) {
        await migrate(db, bundledMigrations())
        db.prepare("INSERT INTO ledger_entries VALUES (1, 'g1', 'g1', 1, 'alta', 'gasto', 'renta', '2026-12-01', 'Renta', 650000, 'efectivo', NULL, ?, 'Admin Prueba', 1)").run(ADMIN_ID)
      }
      const file = backupFileName(schema, new Date(backupAt + schema), 'daily')
      await createCopy(db, join(pc.backupsDir, file), { at: backupAt, kind: 'daily' })
      db.close()
      pc.login()
      const s = service()
      expect(await s.restore({ token: (await openList(s, file)).token, password: PW }, {}), `esquema ${schema}`).toEqual({ status: 'ok' })
      expect(pc.db.prepare('SELECT COUNT(*) AS n FROM sale_returns').get()).toEqual({ n: 1 })
      expect(pc.db.prepare('SELECT concept FROM ledger_entries').all()).toEqual(schema === 7 ? [{ concept: 'Renta' }] : [])
    }
  })

  it('dice cuántas hay hoy y cuántas trae', async () => {
    for (const seq of [1, 2, 3]) sell(pc.db, seq)
    expect(await openList(service(), await withSales(2))).toMatchObject({ brings: { sales: 2 }, now: { sales: 3 } })
  })

  it.each([
    ['sin esas ventas', 340, 2, undefined, '340'],
    ['cuando el respaldo tiene un folio mayor', 3, 5, '900', '900'],
    ['con un tope ilegible en el respaldo', 3, 1, 'x', '3']
  ])('en la misma PC no se repite un folio ya usado, %s', async (_name, mine, theirs, floor, expected) => {
    sell(pc.db, mine)
    const s = service()
    expect(await s.restore({ token: (await openList(s, await withSales(theirs, floor))).token, password: PW }, {})).toEqual({ status: 'ok' })
    expect(pc.meta('folio_floor')).toBe(expected)
  })
})

describe('todo o nada (005 CA8, TM12)', () => {
  const full = Object.assign(new Error('lleno'), { code: 'ENOSPC' })

  it('si el respaldo previo falla, no se publica y nada cambia', async () => {
    later()
    const before = snapshot(pc.db)
    const publish = vi.fn(publishDatabase)
    const s = service({ publish, copy: async () => { throw full } })
    const { token } = await openList(s, listed())
    expect(await s.restore({ token, password: PW }, {})).toEqual({ status: 'failed', reason: 'no-space' })
    expect(publish).not.toHaveBeenCalled()
    expect(snapshot(pc.db)).toBe(before)
    expect(pc.sessions.get()).not.toBeNull()
    expect(restored()).toEqual([expect.objectContaining({ result: 'rechazado', detail: { reason: 'no-space', backupAt } })])
    expect(await s.restore({ token, password: PW }, {})).toEqual({ status: 'expired' })
    expect(readdirSync(pc.dataDir).filter((f) => f.startsWith('restaurar'))).toEqual([])
  })

  it('con el disco lleno tampoco se puede anotar, pero dice por qué falló', async () => {
    const s = service({ copy: async () => { throw full } })
    const { token } = await openList(s, listed())
    pc.db.exec("CREATE TEMP TRIGGER lleno BEFORE INSERT ON main.audit_events BEGIN SELECT RAISE(ABORT, 'lleno'); END")
    expect(await s.restore({ token, password: PW }, {})).toEqual({ status: 'failed', reason: 'no-space' })
    expect(pc.logs.some((l) => l.message === 'restore.audit-failed')).toBe(true)
  })

  it('el respaldo previo está hecho y comprobado antes de publicar', async () => {
    const s = service({
      publish: async (from, to) => {
        expect(listBackups(pc.backupsDir).map((b) => b.kind)).toContain('before-restore')
        await publishDatabase(from, to)
      }
    })
    expect(await s.restore({ token: (await openList(s, listed())).token, password: PW }, {})).toEqual({ status: 'ok' })
  })

  it('si publicar falla una vez y se vuelve a empezar, queda un solo éxito y la falla', async () => {
    let fail = true
    const s = service({
      publish: async (from, to) => {
        if (fail) {
          fail = false
          throw new Error('falla')
        }
        await publishDatabase(from, to)
      }
    })
    const file = listed()
    expect(await s.restore({ token: (await openList(s, file)).token, password: PW }, {})).toEqual({ status: 'failed', reason: 'unknown' })
    expect(await s.restore({ token: (await openList(s, file)).token, password: PW }, {})).toEqual({ status: 'ok' })
    expect(restored().map((e) => e.result).sort()).toEqual(['ok', 'rechazado'])
  })

  /** Canales reales de sesión y perfiles, con el cálculo de contraseñas detenido hasta que el test lo suelta. */
  const channels = (on: TestPc, g = gate) => {
    let release!: () => void
    const held = new Promise<void>((r) => (release = r))
    const passwords = { hash: async () => { await held; return 'huella-nueva' }, verify: async () => true }
    const base = { db: on.db, sessions: on.sessions, logger: on.logger, clock: () => on.time.now, passwords }
    const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
    registerChannels([...createAuthChannels(createAuthService(base)), ...createUsersChannels(createUsersService(base as never))], {
      ipc: { handle: (name, listener) => void handlers.set(name, listener) },
      logger: on.logger,
      getSession: () => on.sessions.get(),
      isTrustedSender: () => true,
      gate: g
    })
    return { release, call: (name: string, input?: unknown) => handlers.get(name)!({}, ...(input === undefined ? [] : [input])) as Promise<{ ok: boolean; data?: unknown; error?: { code: string } }> }
  }

  it('desde el respaldo previo hasta publicar, cualquier escritura se rechaza', async () => {
    const { call } = channels(pc)
    const codes: (string | undefined)[] = []
    const attempt = async () => void codes.push((await call('users:set-active', { userId: EMPLOYEE_ID, active: false })).error?.code)
    const s = service({
      copy: async (...args) => {
        await attempt()
        await createCopy(...args)
        await attempt()
      },
      publish: async (from, to) => {
        await attempt()
        await publishDatabase(from, to)
        await attempt()
      }
    })
    expect(await s.restore({ token: (await openList(s, listed())).token, password: PW }, {})).toEqual({ status: 'ok' })
    expect(codes).toEqual(['BUSY', 'BUSY', 'BUSY', 'BUSY'])
    expect(pc.db.prepare('SELECT active FROM users WHERE id = ?').get(EMPLOYEE_ID)).toEqual({ active: 1 })
  })

  it('una contraseña o un perfil a medio guardar terminan antes: no escriben sobre lo restaurado', async () => {
    const { call, release } = channels(pc)
    const change = call('auth:change-password', { current: 'x', password: 'Otra-clave-1', confirmation: 'Otra-clave-1' })
    const create = call('users:create', { name: 'Tarde', role: 'empleado', temporaryPassword: 'Temporal-1' })
    const s = service()
    const { token } = await openList(s, listed())
    const restoring = s.restore({ token, password: PW }, {})
    await new Promise((r) => setTimeout(r, 30))
    release()
    expect(await change).toMatchObject({ ok: true, data: { status: 'ok' } })
    expect(await create).toMatchObject({ ok: true, data: { status: 'ok' } })
    expect(await restoring).toEqual({ status: 'ok' })
    expect(pc.db.prepare('SELECT password_hash FROM users WHERE id = ?').get(ADMIN_ID)).toEqual({ password_hash: 'dato-ficticio-1' })
    expect(pc.db.prepare("SELECT 1 FROM users WHERE name = 'Tarde'").get()).toBeUndefined()
    // …y no se pierden: están en el respaldo previo y en la bitácora.
    const previous = new DatabaseSync(join(pc.backupsDir, listBackups(pc.backupsDir).find((b) => b.kind === 'before-restore')!.file), { readOnly: true })
    expect(previous.prepare("SELECT 1 AS x FROM users WHERE name = 'Tarde'").get()).toEqual({ x: 1 })
    previous.close()
    expect(pc.events('user.created').some((e) => e.actor_name === 'Admin Prueba')).toBe(true)
  })

  it('si una llamada no termina en 30 s responde «busy», nada cambia y el token sigue sirviendo', async () => {
    let expire!: () => void
    const g = createExclusiveGate({ wait: () => new Promise((r) => (expire = r)) })
    const { call, release } = channels(pc, g)
    const change = call('auth:change-password', { current: 'x', password: 'Otra-clave-1', confirmation: 'Otra-clave-1' })
    const s = service({ gate: g })
    const { token } = await openList(s, listed())
    const restoring = s.restore({ token, password: PW }, {})
    await vi.waitFor(() => expect(expire).toBeTypeOf('function'))
    expire()
    expect(await restoring).toEqual({ status: 'busy' })
    expect(listBackups(pc.backupsDir).map((b) => b.kind)).toEqual(['daily'])
    release()
    await change
    expect(await s.restore({ token, password: PW }, {})).not.toEqual({ status: 'expired' })
  })

  it('dos restauraciones a la vez, o una durante una copia: una aplica y la otra recibe «busy»', async () => {
    const s = service()
    const { token } = await openList(s, listed())
    const results = await Promise.all([s.restore({ token, password: PW }, {}), s.restore({ token, password: PW }, {})])
    expect(results).toEqual([{ status: 'ok' }, { status: 'busy' }])
    pc.login()
    const backups = createBackupService({ db: pc.db, sessions: pc.sessions, logger: pc.logger, dataDir: pc.dataDir, backupsDir: pc.backupsDir, disk: pc.disk, turn })
    let close!: (f: null) => void
    const copying = backups.copyToUsb(() => new Promise((r) => (close = r)), {})
    expect(await s.open({ from: 'file' }, noDialog, {})).toEqual({ status: 'busy' })
    expect(await s.restore({ token, password: PW }, {})).toEqual({ status: 'busy' })
    close(null)
    await copying
  })

  it('sin espacio para unir la bitácora actual, no empieza', async () => {
    const s = service()
    const { token } = await openList(s, listed())
    pc.disk.free = 1000
    expect(await s.restore({ token, password: PW }, {})).toEqual({ status: 'failed', reason: 'no-space' })
    expect(listBackups(pc.backupsDir)).toHaveLength(1)
  })
})

describe('contraseña y espera (005 CA7, CA10, TM3)', () => {
  it('una contraseña incorrecta no gasta el token; cinco seguidas esperan 5 minutos, también al volver a abrir', async () => {
    const file = listed()
    const s = service()
    const { token } = await openList(s, file)
    for (let i = 0; i < 4; i++) expect(await s.restore({ token, password: 'mala' }, {})).toEqual({ status: 'wrong-password' })
    expect(await s.restore({ token, password: 'mala' }, {})).toEqual({ status: 'locked', waitSeconds: 300 })
    const check = vi.fn(verify)
    const reopened = service({ verify: check })
    const second = await openList(reopened, file)
    pc.time.now += 60_000
    expect(await reopened.restore({ token: second.token, password: PW }, {})).toEqual({ status: 'locked', waitSeconds: 240 })
    expect(check).not.toHaveBeenCalled()
    expect(restored().map((e) => e.detail)).toEqual([...Array(5).fill({ reason: 'wrong-password', backupAt }), { reason: 'locked', backupAt }])
    pc.time.now += 240_000
    expect(await reopened.restore({ token: second.token, password: 'mala' }, {})).toEqual({ status: 'wrong-password' })
    expect(await reopened.restore({ token: second.token, password: PW }, {})).toEqual({ status: 'ok' })
    expect(pc.meta('restore_attempts')).toBeUndefined()
  })

  it('pide la contraseña de quien tiene la sesión, no la de otro perfil', async () => {
    const s = service()
    const { token } = await openList(s, listed())
    expect(await s.restore({ token, password: 'clave-2' }, {})).toEqual({ status: 'wrong-password' })
  })

  it('el token deja de valer al usarse, descartarse, abrir otro o terminar la sesión', async () => {
    const file = listed()
    const s = service()
    const expired = async (token: string) => expect(await s.restore({ token, password: PW }, {})).toEqual({ status: 'expired' })
    const first = await openList(s, file)
    const second = await openList(s, file)
    await expired(first.token)
    s.discard({ token: first.token }) // uno viejo no descarta el vigente
    s.discard({ token: second.token })
    expect(readdirSync(pc.dataDir).filter((f) => f.startsWith('restaurar'))).toEqual([])
    await expired(second.token)
    const third = await openList(s, file)
    pc.sessions.end()
    pc.login()
    await expired(third.token)
    const fourth = await openList(s, file)
    expect(await s.restore({ token: fourth.token, password: PW }, {})).toEqual({ status: 'ok' })
    pc.login()
    await expired(fourth.token)
    await expired('00000000-0000-4000-8000-000000000000')
  })
})

describe('PC nueva (005 CA10, TM2)', () => {
  let fresh: TestPc
  let file: string
  beforeEach(async () => {
    fresh = testPc({ schema: null })
    await migrate(fresh.db, bundledMigrations())
    fresh.setMeta('install_id', 'pc-nueva')
    file = join(fresh.usb, 'copia.sqlite')
    const source = new DatabaseSync(join(pc.dir, 'data', 'refaccionaria.sqlite'))
    source.prepare("INSERT INTO users (id, name, name_key, role, password_hash, active, created_at, updated_at) VALUES (?, 'Baja', 'baja', 'admin', 'dato-ficticio-3', 0, 1, 1)").run(NEW_ID)
    await createCopy(source, file, { at: backupAt, kind: 'usb', by: 'Admin Prueba' })
    source.close()
  })
  afterEach(() => fresh.close())
  const open = async (s: ReturnType<typeof service>) => {
    const result = await s.openOnSetup(async () => file, {})
    if (result.status !== 'ready') throw new Error(JSON.stringify(result))
    return result
  }

  it('entra con el nombre y la contraseña de un administrador activo del respaldo', async () => {
    const s = service({}, fresh)
    const opened = await open(s)
    expect(opened).toEqual({ status: 'ready', token: expect.any(String), at: backupAt, kind: 'usb', brings: { products: 3, users: 3, sales: 0 } })
    const { token } = opened
    // Ni inactivo, ni empleado, ni desconocido, ni contraseña equivocada: siempre la misma respuesta.
    for (const [name, password] of [['Baja', 'clave-3'], ['Empleado Prueba', 'clave-2'], ['Nadie', PW], ['Admin Prueba', 'mala']] as const) expect(await s.restoreOnSetup({ token, name, password }, {})).toEqual({ status: 'wrong-password' })
    expect(await s.restoreOnSetup({ token, name: ' admin PRUEBA ', password: PW }, {})).toEqual({ status: 'ok' })
    expect(fresh.db.prepare('SELECT COUNT(*) AS n FROM products').get()).toEqual({ n: 3 })
    expect(fresh.sessions.get()).toBeNull()
    expect(fresh.events('backup.restored').at(-1)).toEqual({ actor_user_id: ADMIN_ID, actor_name: 'Admin Prueba', action: 'backup.restored', result: 'ok', detail: { backupAt, kind: 'usb', from: 'archivo', newEquipment: true } })
    expect(fresh.events('backup.restored')[0]).toMatchObject({ actor_user_id: null, actor_name: 'sin sesión', result: 'rechazado', detail: { reason: 'wrong-password', backupAt } })
  })

  it('no crea respaldo previo, conserva su código de equipo y toma esa copia como la última en USB', async () => {
    const s = service({}, fresh)
    await s.restoreOnSetup({ token: (await open(s)).token, name: 'Admin Prueba', password: PW }, {})
    expect(listBackups(fresh.backupsDir)).toEqual([])
    expect(fresh.meta('install_id')).toBe('pc-nueva')
    expect(JSON.parse(fresh.meta('usb_copy_last')!)).toEqual({ at: backupAt, by: 'Admin Prueba' })
  })

  it('una fecha de copia en el futuro no apaga el recordatorio', async () => {
    const source = new DatabaseSync(join(pc.dir, 'data', 'refaccionaria.sqlite'))
    file = join(fresh.usb, 'futuro.sqlite')
    await createCopy(source, file, { at: fresh.time.now + 900 * DAY, kind: 'usb', by: 'Admin Prueba' })
    source.close()
    const s = service({}, fresh)
    await s.restoreOnSetup({ token: (await open(s)).token, name: 'Admin Prueba', password: PW }, {})
    expect(JSON.parse(fresh.meta('usb_copy_last')!)).toMatchObject({ at: fresh.time.now })
  })

  it('cinco fallos esperan 5 minutos y la espera sigue al volver a abrir', async () => {
    const s = service({}, fresh)
    const { token } = await open(s)
    for (let i = 0; i < 5; i++) await s.restoreOnSetup({ token, name: 'Admin Prueba', password: 'mala' }, {})
    const again = service({}, fresh)
    expect(await again.restoreOnSetup({ token: (await open(again)).token, name: 'Admin Prueba', password: PW }, {})).toEqual({ status: 'locked', waitSeconds: 300 })
  })

  it('con perfiles creados no se puede abrir ni restaurar, aunque se creen a la mitad', async () => {
    const s = service({}, fresh)
    const { token } = await open(s)
    fresh.db.prepare("INSERT INTO users (id, name, name_key, role, password_hash, created_at, updated_at) VALUES (?, 'Rosa', 'rosa', 'admin', 'x', 1, 1)").run(NEW_ID)
    expect(await s.restoreOnSetup({ token, name: 'Admin Prueba', password: PW }, {})).toEqual({ status: 'not-allowed' })
    expect(await s.openOnSetup(async () => file, {})).toEqual({ status: 'not-allowed' })
    expect(fresh.db.prepare('SELECT name FROM users').all()).toEqual([{ name: 'Rosa' }])
  })

  it('un administrador que se crea mientras se comprueba la contraseña gana: no se restaura encima', async () => {
    let release!: () => void
    const waiting = new Promise<void>((r) => (release = r))
    const s = service({ verify: async (...a) => { await waiting; return verify(...a) } }, fresh)
    const { token } = await open(s)
    const restoring = s.restoreOnSetup({ token, name: 'Admin Prueba', password: PW }, {})
    await new Promise((r) => setTimeout(r, 10))
    fresh.db.prepare("INSERT INTO users (id, name, name_key, role, password_hash, created_at, updated_at) VALUES (?, 'Rosa', 'rosa', 'admin', 'x', 1, 1)").run(NEW_ID)
    release()
    expect(await restoring).toEqual({ status: 'not-allowed' })
    expect(fresh.db.prepare('SELECT name FROM users').all()).toEqual([{ name: 'Rosa' }])
  })
})
