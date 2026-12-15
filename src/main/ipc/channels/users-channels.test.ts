import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createAuthService } from '../../auth/auth-service'
import { hashPassword, verifyPassword } from '../../auth/passwords'
import { createSessionStore } from '../../auth/session'
import { bundledMigrations, migrate } from '../../db/migrator'
import type { Logger } from '../../logging/logger'
import { createUsersService } from '../../users/users-service'
import { registerChannels } from '../registry'
import { createUsersChannels } from './users'

const silent: Logger = { level: 'debug', debug: () => undefined, info: () => undefined, warn: () => undefined, error: () => undefined }
const fast = (pw: string) => hashPassword(pw, { N: 1024 })
const TEMP = 'Temporal-2026'

let dir: string
let db: DatabaseSync
let call: (name: string, ...args: unknown[]) => Promise<unknown>
let rosaId: string
const responses: unknown[] = []

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'refaccionaria-users-ch-'))
  db = new DatabaseSync(join(dir, 'base.sqlite'))
  await migrate(db, bundledMigrations(), { backupsDir: join(dir, 'backups') })
  const sessions = createSessionStore()
  const auth = createAuthService({ db, sessions, logger: silent, passwords: { hash: fast, verify: verifyPassword } })
  await auth.setupAdmin({ name: 'Rosa', password: 'Clave-Rosa-2026', confirmation: 'Clave-Rosa-2026' })
  rosaId = sessions.get()!.userId
  const users = createUsersService({ db, sessions, logger: silent, passwords: { hash: fast } })
  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  registerChannels(createUsersChannels(users), {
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

const INVALID = { ok: false, error: { code: 'INVALID_INPUT', operationId: expect.any(String) } }

describe('canales users:*', () => {
  it('crean, listan, cambian rol, activan y restablecen con el resultado de negocio en data', async () => {
    const created = (await call('users:create', { name: 'Luis', role: 'empleado', temporaryPassword: TEMP })) as { ok: true; data: { status: string; id: string } }
    expect(created).toEqual({ ok: true, data: { status: 'ok', id: expect.stringMatching(/^[0-9a-f-]{36}$/) } })
    const luis = created.data.id
    expect(await call('users:create', { name: 'luis', role: 'empleado', temporaryPassword: TEMP })).toEqual({ ok: true, data: { status: 'duplicate-name' } })
    expect(await call('users:list')).toEqual({
      ok: true,
      data: [
        { id: luis, name: 'Luis', role: 'empleado', active: true, isSelf: false, isLastAdmin: false },
        { id: rosaId, name: 'Rosa', role: 'admin', active: true, isSelf: true, isLastAdmin: true }
      ]
    })
    expect(await call('users:set-role', { userId: rosaId, role: 'empleado' })).toEqual({ ok: true, data: { status: 'self' } })
    expect(await call('users:set-role', { userId: luis, role: 'admin' })).toEqual({ ok: true, data: { status: 'ok' } })
    expect(await call('users:set-active', { userId: luis, active: false })).toEqual({ ok: true, data: { status: 'ok' } })
    expect(await call('users:reset-password', { userId: luis, temporaryPassword: 'corta' })).toEqual({
      ok: true,
      data: { status: 'invalid', fields: { temporaryPassword: 'Escribe al menos 8 caracteres.' } }
    })
    expect(await call('users:reset-password', { userId: luis, temporaryPassword: TEMP })).toEqual({ ok: true, data: { status: 'ok' } })
  })

  it('rechaza entradas inválidas con INVALID_INPUT (TM9)', async () => {
    const id = rosaId
    const cases: [string, ...unknown[]][] = [
      ['users:list', { all: true }],
      ['users:create', { name: 'x'.repeat(41), role: 'empleado', temporaryPassword: TEMP }],
      ['users:create', { name: 'Luis', role: 'dueño', temporaryPassword: TEMP }],
      ['users:create', { name: 'Luis', role: 'empleado', temporaryPassword: 'x'.repeat(129) }],
      ['users:create', { name: 'Luis', role: 'empleado', temporaryPassword: TEMP, active: false }],
      ['users:create', { name: 'Luis', role: 'empleado', temporaryPassword: TEMP }, 'extra'],
      ['users:set-role', { userId: 'u-rosa', role: 'admin' }],
      ['users:set-role', { userId: id, role: 'root' }],
      ['users:set-active', { userId: id, active: 'false' }],
      ['users:set-active', { userId: id }],
      ['users:reset-password', { userId: id, temporaryPassword: 12345678 }],
      ['users:reset-password', { userId: id, temporaryPassword: TEMP, mustChange: false }]
    ]
    for (const [name, ...args] of cases) expect(await call(name, ...args), name).toEqual(INVALID)
  })

  it('ninguna salida contiene huellas, intentos fallidos ni contraseñas (TM5)', async () => {
    responses.length = 0
    await call('users:create', { name: 'Luis', role: 'empleado', temporaryPassword: TEMP })
    await call('users:list')
    const text = JSON.stringify(responses)
    for (const leak of ['scrypt$', 'password_hash', 'passwordHash', 'failed_attempts', 'locked_until', 'must_change', TEMP]) expect(text).not.toContain(leak)
  })
})
