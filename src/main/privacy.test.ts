import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildChannels } from './bootstrap'
import { bundledMigrations, migrate } from './db/migrator'
import { registerChannels } from './ipc/registry'
import { createLogger, LOG_FILE } from './logging/logger'

// Marcas fáciles de buscar en el log, la base y la bitácora.
const ADMIN = 'Zacarías Marcado'
const EMPLOYEE = 'Quintín Marcado'
const ADMIN_PW = 'ClaveMarcada-Adm1n'
const TEMP_PW = 'ClaveMarcada-Temp1'
const NEW_PW = 'ClaveMarcada-Nueva1'
const WRONG_PW = 'ClaveMarcada-Mala1'

let dir: string
let db: DatabaseSync

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'refaccionaria-privacidad-'))
  db = new DatabaseSync(join(dir, 'base.sqlite'))
  await migrate(db, bundledMigrations(), { backupsDir: join(dir, 'backups') })
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

describe('privacidad del log, la base y la bitácora (CA10, CA13, TM5)', () => {
  it('ni los nombres ni las contraseñas llegan a app.log; las contraseñas tampoco a la base ni a la bitácora', async () => {
    const logger = createLogger({ dir: join(dir, 'logs'), level: 'debug' })
    const setup = buildChannels({ status: { version: '0.2.0', schemaVersion: 2, state: 'ready' }, db, logger, quit: () => undefined })
    const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
    registerChannels(setup.definitions, {
      ipc: { handle: (name, listener) => void handlers.set(name, listener) },
      logger,
      getSession: setup.getSession,
      isTrustedSender: () => true,
      onDenied: setup.onDenied
    })
    const call = async (name: string, input?: unknown) => (await handlers.get(name)!({}, ...(input === undefined ? [] : [input]))) as { ok: boolean; data?: Record<string, unknown> }

    expect((await call('auth:setup-admin', { name: ADMIN, password: ADMIN_PW, confirmation: ADMIN_PW })).data).toEqual({ status: 'ok' })
    const created = await call('users:create', { name: EMPLOYEE, role: 'empleado', temporaryPassword: TEMP_PW })
    const employeeId = created.data!.id as string
    await call('users:reset-password', { userId: employeeId, temporaryPassword: TEMP_PW })
    await call('auth:logout')
    expect((await call('auth:login', { userId: employeeId, password: WRONG_PW })).data).toEqual({ status: 'wrong-password' })
    expect((await call('auth:login', { userId: employeeId, password: TEMP_PW })).data).toEqual({ status: 'ok', mustChangePassword: true })
    await call('users:list') // rechazado: deja access.denied
    expect((await call('auth:change-password', { password: NEW_PW, confirmation: NEW_PW })).data).toEqual({ status: 'ok' })
    await call('auth:change-password', { current: WRONG_PW, password: NEW_PW, confirmation: NEW_PW })
    await call('auth:logout')

    const log = readdirSync(join(dir, 'logs'))
      .map((f) => readFileSync(join(dir, 'logs', f), 'utf8'))
      .join('\n')
    expect(log).toContain('auth.login.failed')
    expect(log).toContain('access.denied')
    for (const secret of [ADMIN, EMPLOYEE, 'Zacarías', 'Quintín', 'Marcado', ADMIN_PW, TEMP_PW, NEW_PW, WRONG_PW]) expect(log, secret).not.toContain(secret)
    expect(readFileSync(join(dir, 'logs', LOG_FILE), 'utf8').length).toBeGreaterThan(0)

    // La base completa (tablas, bitácora y páginas libres) no contiene ninguna contraseña.
    const audit = JSON.stringify(db.prepare('SELECT * FROM audit_events').all())
    expect(audit).toContain(EMPLOYEE)
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    const files = readdirSync(dir).filter((f) => f.startsWith('base.sqlite'))
    const raw = Buffer.concat(files.map((f) => readFileSync(join(dir, f))))
    for (const secret of [ADMIN_PW, TEMP_PW, NEW_PW, WRONG_PW]) {
      expect(audit, secret).not.toContain(secret)
      expect(raw.includes(Buffer.from(secret)), secret).toBe(false)
    }
    // Varios hashes scrypt (N = 2^17) a propósito lentos: el mismo margen que passwords.test.ts.
  }, 30_000)
})
