import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createAuthService } from '../../auth/auth-service'
import { hashPassword, verifyPassword } from '../../auth/passwords'
import { createSessionStore, type SessionStore } from '../../auth/session'
import { bundledMigrations, migrate } from '../../db/migrator'
import type { Logger } from '../../logging/logger'
import { registerChannels } from '../registry'
import { createAuthChannels } from './auth'

const silent: Logger = { level: 'debug', debug: () => undefined, info: () => undefined, warn: () => undefined, error: () => undefined }
const PW = 'Clave-Rosa-2026'

let dir: string
let db: DatabaseSync
let sessions: SessionStore
let call: (name: string, ...args: unknown[]) => Promise<unknown>
const responses: unknown[] = []

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'refaccionaria-auth-ch-'))
  db = new DatabaseSync(join(dir, 'base.sqlite'))
  await migrate(db, bundledMigrations(), { backupsDir: join(dir, 'backups') })
  sessions = createSessionStore()
  const auth = createAuthService({ db, sessions, logger: silent, passwords: { hash: (pw) => hashPassword(pw, { N: 1024 }), verify: verifyPassword } })
  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  registerChannels(createAuthChannels(auth), {
    ipc: { handle: (name, listener) => void handlers.set(name, listener) },
    logger: silent,
    getSession: () => sessions.get(),
    isTrustedSender: () => true
  })
  call = async (name, ...args) => {
    const result = await handlers.get(name)!({}, ...args)
    responses.push(result)
    return result
  }
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

const setup = () => call('auth:setup-admin', { name: 'Rosa', password: PW, confirmation: PW })
const adminId = () => (db.prepare("SELECT id FROM users WHERE name = 'Rosa'").get() as { id: string }).id
const INVALID = { ok: false, error: { code: 'INVALID_INPUT', operationId: expect.any(String) } }

describe('canales auth:*', () => {
  it('get-state, setup-admin, login, logout y change-password devuelven el resultado de negocio en data', async () => {
    expect(await call('auth:get-state')).toEqual({ ok: true, data: { setupRequired: true, profiles: [], session: null } })
    expect(await setup()).toEqual({ ok: true, data: { status: 'ok' } })
    expect(await call('auth:setup-admin', { name: 'Otra', password: PW, confirmation: PW })).toEqual({ ok: true, data: { status: 'not-allowed' } })
    expect(await call('auth:get-state')).toEqual({
      ok: true,
      data: { setupRequired: false, profiles: [{ id: adminId(), name: 'Rosa', role: 'admin', waitSeconds: null }], session: { name: 'Rosa', role: 'admin', mustChangePassword: false } }
    })
    expect(await call('auth:logout')).toEqual({ ok: true, data: null })
    expect(await call('auth:login', { userId: adminId(), password: 'mala-mala' })).toEqual({ ok: true, data: { status: 'wrong-password' } })
    expect(await call('auth:login', { userId: adminId(), password: PW })).toEqual({ ok: true, data: { status: 'ok', mustChangePassword: false } })
    expect(await call('auth:change-password', { current: 'mala-mala', password: 'Nueva-2026', confirmation: 'Nueva-2026' })).toEqual({
      ok: true,
      data: { status: 'wrong-password' }
    })
    expect(await call('auth:change-password', { password: 'Nueva-2026', confirmation: 'Nueva-2026' })).toEqual({
      ok: true,
      data: { status: 'invalid', fields: { current: 'Escribe tu contraseña actual.' } }
    })
    expect(await call('auth:change-password', { current: PW, password: 'Nueva-2026', confirmation: 'Nueva-2026' })).toEqual({ ok: true, data: { status: 'ok' } })
  })

  it('con la contraseña pendiente se puede cambiar la contraseña y salir (CA6)', async () => {
    await setup()
    await call('auth:logout')
    db.prepare('UPDATE users SET must_change_password = 1').run()
    expect(await call('auth:login', { userId: adminId(), password: PW })).toEqual({ ok: true, data: { status: 'ok', mustChangePassword: true } })
    expect(await call('auth:change-password', { password: 'Nueva-2026', confirmation: 'Nueva-2026' })).toEqual({ ok: true, data: { status: 'ok' } })
    expect(await call('auth:logout')).toEqual({ ok: true, data: null })
  })

  it('rechaza entradas inválidas con INVALID_INPUT (TM9)', async () => {
    await setup()
    const long = (n: number) => 'x'.repeat(n)
    const cases: [string, ...unknown[]][] = [
      ['auth:get-state', {}],
      ['auth:get-state', undefined, 'extra'],
      ['auth:setup-admin', { name: long(41), password: PW, confirmation: PW }],
      ['auth:setup-admin', { name: 'Ana', password: long(129), confirmation: long(129) }],
      ['auth:setup-admin', { name: 'Ana', password: PW, confirmation: PW, role: 'admin' }],
      ['auth:setup-admin', { name: 42, password: PW, confirmation: PW }],
      ['auth:login', { userId: 'u-rosa', password: PW }],
      ['auth:login', { userId: adminId(), password: long(129) }],
      ['auth:login', { userId: adminId() }],
      ['auth:login', { userId: adminId(), password: PW }, 'extra'],
      ['auth:logout', { userId: adminId() }],
      ['auth:change-password', { current: PW, password: long(129), confirmation: long(129) }],
      ['auth:change-password', { current: PW, password: 'Nueva-2026', confirmation: 'Nueva-2026', userId: adminId() }],
      ['auth:change-password', 'Nueva-2026']
    ]
    for (const [name, ...args] of cases) expect(await call(name, ...args), name).toEqual(INVALID)
  })

  it('ninguna salida contiene huellas, intentos fallidos ni contraseñas (TM5)', async () => {
    responses.length = 0
    await setup()
    await call('auth:get-state')
    await call('auth:logout')
    await call('auth:login', { userId: adminId(), password: 'mala-mala' })
    await call('auth:get-state')
    const text = JSON.stringify(responses)
    for (const leak of ['scrypt$', 'password_hash', 'passwordHash', 'failed_attempts', 'failedAttempts', 'locked_until', PW, 'mala-mala', 'userId']) {
      expect(text).not.toContain(leak)
    }
  })
})
