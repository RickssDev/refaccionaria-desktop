import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { hashPassword, verifyPassword } from '../auth/passwords'
import { createSessionStore, type SessionStore } from '../auth/session'
import { bundledMigrations, migrate } from '../db/migrator'
import type { LogFields, Logger } from '../logging/logger'
import { createUsersService, type UsersDeps } from './users-service'

const FAST = { N: 1024 }
const TEMP = 'Temporal-2026'

interface LogLine {
  message: string
  fields?: LogFields
}
const captureLogger = (lines: LogLine[]): Logger => {
  const push = (message: string, fields?: LogFields) => {
    lines.push({ message, fields })
  }
  return { level: 'debug', debug: push, info: push, warn: push, error: push }
}

let dir: string
let db: DatabaseSync
let sessions: SessionStore
let logs: LogLine[]
const now = Date.UTC(2026, 11, 14, 9, 0)
const extra: DatabaseSync[] = []

const service = (overrides: Partial<UsersDeps> = {}) =>
  createUsersService({ db, sessions, logger: captureLogger(logs), clock: () => now, passwords: { hash: (pw) => hashPassword(pw, FAST) }, ...overrides })

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'refaccionaria-users-'))
  db = new DatabaseSync(join(dir, 'base.sqlite'))
  db.exec('PRAGMA busy_timeout = 5000')
  await migrate(db, bundledMigrations(), { backupsDir: join(dir, 'backups') })
  sessions = createSessionStore()
  logs = []
})
afterEach(() => {
  for (const d of [db, ...extra.splice(0)]) d.close()
  rmSync(dir, { recursive: true, force: true })
})

function insert(name: string, role: 'admin' | 'empleado', active = true) {
  const id = `u-${name.toLowerCase().replace(/\s+/g, '-')}`
  db.prepare(
    "INSERT INTO users (id, name, name_key, role, password_hash, active, created_at, updated_at) VALUES (?, ?, ?, ?, 'scrypt$x', ?, ?, ?)"
  ).run(id, name, name.toLowerCase(), role, active ? 1 : 0, now, now)
  return id
}

/** Rosa (admin, con sesión). */
function asAdmin() {
  const rosa = insert('Rosa', 'admin')
  sessions.start({ userId: rosa, role: 'admin', mustChangePassword: false })
  return rosa
}

const user = (id: string) =>
  db.prepare('SELECT name, role, active, must_change_password, password_hash, failed_attempts, locked_until FROM users WHERE id = ?').get(id) as {
    name: string
    role: string
    active: number
    must_change_password: number
    password_hash: string
    failed_attempts: number
    locked_until: number | null
  }
const audit = () => db.prepare('SELECT actor_user_id, actor_name, action, target_name, result, detail, operation_id FROM audit_events ORDER BY id').all() as {
  actor_user_id: string | null
  actor_name: string
  action: string
  target_name: string | null
  result: string
  detail: string | null
  operation_id: string | null
}[]

describe('lista', () => {
  it('muestra todos los perfiles con rol, estado, si es uno mismo y si es el último admin', () => {
    const rosa = asAdmin()
    const luis = insert('Luis', 'empleado')
    const juan = insert('Juan', 'empleado', false)
    expect(service().list()).toEqual([
      { id: juan, name: 'Juan', role: 'empleado', active: false, isSelf: false, isLastAdmin: false },
      { id: luis, name: 'Luis', role: 'empleado', active: true, isSelf: false, isLastAdmin: false },
      { id: rosa, name: 'Rosa', role: 'admin', active: true, isSelf: true, isLastAdmin: true }
    ])
  })
})

describe('crear perfil (CA5, CA6)', () => {
  it('crea el perfil con contraseña temporal y cambio obligatorio, y lo registra', async () => {
    const rosa = asAdmin()
    const result = await service().create({ name: ' Luis Ortega ', role: 'empleado', temporaryPassword: TEMP }, { operationId: 'op-1' })
    expect(result).toEqual({ status: 'ok', id: expect.any(String) })
    const id = (result as { id: string }).id
    expect(user(id)).toMatchObject({ name: 'Luis Ortega', role: 'empleado', active: 1, must_change_password: 1 })
    expect(await verifyPassword(TEMP, user(id).password_hash)).toBe(true)
    expect(audit()).toEqual([
      expect.objectContaining({ action: 'user.created', result: 'ok', actor_user_id: rosa, actor_name: 'Rosa', target_name: 'Luis Ortega', operation_id: 'op-1' })
    ])
    expect(JSON.parse(audit()[0]!.detail!)).toEqual({ role: 'empleado' })
    expect(logs).toContainEqual({ message: 'user.created', fields: { operationId: 'op-1', actorId: rosa, context: { targetId: id } } })
  })

  it('valida nombre y contraseña temporal por campo', async () => {
    asAdmin()
    expect(await service().create({ name: '', role: 'empleado', temporaryPassword: 'corta' })).toEqual({
      status: 'invalid',
      fields: { name: 'Escribe tu nombre.', temporaryPassword: 'Escribe al menos 8 caracteres.' }
    })
    expect(await service().create({ name: 'Luis Ortega', role: 'empleado', temporaryPassword: 'luis ortega' })).toEqual({
      status: 'invalid',
      fields: { temporaryPassword: 'No puede ser igual al nombre del perfil.' }
    })
  })

  it('no supera 3 perfiles activos ni 2 administradores', async () => {
    asAdmin()
    insert('Ana', 'admin')
    expect(await service().create({ name: 'Otro admin', role: 'admin', temporaryPassword: TEMP })).toEqual({ status: 'limit', limit: 'admins' })
    expect(await service().create({ name: 'Luis', role: 'empleado', temporaryPassword: TEMP })).toMatchObject({ status: 'ok' })
    expect(await service().create({ name: 'Cuarto', role: 'empleado', temporaryPassword: TEMP })).toEqual({ status: 'limit', limit: 'profiles' })
    const rejected = audit().filter((e) => e.result === 'rechazado')
    expect(rejected.map((e) => [e.action, JSON.parse(e.detail!)])).toEqual([
      ['user.created', { role: 'admin', reason: 'limit-admins' }],
      ['user.created', { role: 'empleado', reason: 'limit-profiles' }]
    ])
  })

  it('los desactivados no cuentan para el límite', async () => {
    asAdmin()
    insert('Luis', 'empleado')
    insert('Juan', 'empleado', false)
    expect(await service().create({ name: 'Pedro', role: 'empleado', temporaryPassword: TEMP })).toMatchObject({ status: 'ok' })
  })

  it('rechaza un nombre repetido sin importar mayúsculas ni acentos, también contra desactivados', async () => {
    asAdmin()
    insert('José', 'empleado', false)
    db.prepare("UPDATE users SET name_key = 'jose' WHERE name = 'José'").run()
    expect(await service().create({ name: 'JOSE', role: 'empleado', temporaryPassword: TEMP })).toEqual({ status: 'duplicate-name' })
    expect(await service().create({ name: 'rosa', role: 'empleado', temporaryPassword: TEMP })).toEqual({ status: 'duplicate-name' })
  })

  it('dos altas simultáneas desde dos conexiones no superan el límite (TM7)', async () => {
    asAdmin()
    insert('Luis', 'empleado')
    const other = new DatabaseSync(join(dir, 'base.sqlite'))
    other.exec('PRAGMA busy_timeout = 5000')
    extra.push(other)
    const results = await Promise.all([
      service().create({ name: 'Pedro', role: 'empleado', temporaryPassword: TEMP }),
      service({ db: other }).create({ name: 'Pablo', role: 'empleado', temporaryPassword: TEMP })
    ])
    expect(results.map((r) => r.status).sort()).toEqual(['limit', 'ok'])
    expect((db.prepare('SELECT COUNT(*) AS n FROM users WHERE active = 1').get() as { n: number }).n).toBe(3)
  })
})

describe('rol (CA7)', () => {
  it('cambia el rol y registra antes → después', () => {
    asAdmin()
    const luis = insert('Luis', 'empleado')
    expect(service().setRole({ userId: luis, role: 'admin' }, { operationId: 'op-2' })).toEqual({ status: 'ok' })
    expect(user(luis).role).toBe('admin')
    expect(audit().at(-1)).toMatchObject({ action: 'user.role-changed', target_name: 'Luis', operation_id: 'op-2' })
    expect(JSON.parse(audit().at(-1)!.detail!)).toEqual({ from: 'empleado', to: 'admin' })
    expect(logs.map((l) => l.message)).toContain('user.role-changed')
  })

  it('no permite un tercer administrador', () => {
    asAdmin()
    insert('Ana', 'admin')
    const luis = insert('Luis', 'empleado')
    expect(service().setRole({ userId: luis, role: 'admin' })).toEqual({ status: 'limit', limit: 'admins' })
    expect(user(luis).role).toBe('empleado')
  })

  it('no quita el rol al último administrador activo', () => {
    asAdmin()
    const ana = insert('Ana', 'admin', false)
    sessions.start({ userId: insert('Beto', 'admin'), role: 'admin', mustChangePassword: false })
    db.prepare("UPDATE users SET active = 0 WHERE name = 'Rosa'").run()
    void ana
    const beto = 'u-beto'
    expect(service().setRole({ userId: beto, role: 'empleado' })).toEqual({ status: 'self' })
    sessions.start({ userId: 'u-rosa', role: 'admin', mustChangePassword: false })
    expect(service().setRole({ userId: beto, role: 'empleado' })).toEqual({ status: 'last-admin' })
    expect(user(beto).role).toBe('admin')
  })

  it('un admin no se cambia el rol a sí mismo (A7)', () => {
    const rosa = asAdmin()
    insert('Ana', 'admin')
    expect(service().setRole({ userId: rosa, role: 'empleado' })).toEqual({ status: 'self' })
  })
})

describe('activar y desactivar (CA7)', () => {
  it('desactiva y reactiva conservando el perfil, y lo registra', () => {
    asAdmin()
    const luis = insert('Luis', 'empleado')
    expect(service().setActive({ userId: luis, active: false }, { operationId: 'op-3' })).toEqual({ status: 'ok' })
    expect(user(luis).active).toBe(0)
    expect(service().setActive({ userId: luis, active: true })).toEqual({ status: 'ok' })
    expect(user(luis).active).toBe(1)
    expect(audit().map((e) => e.action)).toEqual(['user.deactivated', 'user.reactivated'])
    expect(logs.map((l) => l.message)).toEqual(['user.deactivated', 'user.reactivated'])
  })

  it('no desactiva al último administrador activo ni a sí mismo', () => {
    const rosa = asAdmin()
    expect(service().setActive({ userId: rosa, active: false })).toEqual({ status: 'self' })
    const ana = insert('Ana', 'admin')
    sessions.start({ userId: ana, role: 'admin', mustChangePassword: false })
    expect(service().setActive({ userId: rosa, active: false })).toEqual({ status: 'ok' })
    sessions.start({ userId: rosa, role: 'admin', mustChangePassword: false })
    // Rosa quedó desactivada; con la sesión de Rosa (simulada) Ana es la última admin activa.
    expect(service().setActive({ userId: ana, active: false })).toEqual({ status: 'last-admin' })
  })

  it('reactivar respeta los límites', () => {
    asAdmin()
    insert('Luis', 'empleado')
    insert('Pedro', 'empleado')
    const juan = insert('Juan', 'empleado', false)
    expect(service().setActive({ userId: juan, active: true })).toEqual({ status: 'limit', limit: 'profiles' })
    expect(user(juan).active).toBe(0)
  })
})

describe('restablecer contraseña (CA6)', () => {
  it('pone una temporal con cambio obligatorio, quita la espera y lo registra sin la contraseña', async () => {
    asAdmin()
    const luis = insert('Luis', 'empleado')
    db.prepare('UPDATE users SET failed_attempts = 3, locked_until = ? WHERE id = ?').run(now + 60_000, luis)
    expect(await service().resetPassword({ userId: luis, temporaryPassword: TEMP }, { operationId: 'op-4' })).toEqual({ status: 'ok' })
    expect(user(luis)).toMatchObject({ must_change_password: 1, failed_attempts: 0, locked_until: null })
    expect(await verifyPassword(TEMP, user(luis).password_hash)).toBe(true)
    expect(audit().at(-1)).toMatchObject({ action: 'user.password-reset', target_name: 'Luis', operation_id: 'op-4' })
    expect(JSON.stringify(audit())).not.toContain(TEMP)
    expect(JSON.stringify(logs)).not.toContain(TEMP)
    expect(logs.map((l) => l.message)).toContain('user.password-reset')
  })

  it('valida la temporal y no restablece la propia (A7)', async () => {
    const rosa = asAdmin()
    const luis = insert('Luis', 'empleado')
    expect(await service().resetPassword({ userId: luis, temporaryPassword: 'corta' })).toEqual({
      status: 'invalid',
      fields: { temporaryPassword: 'Escribe al menos 8 caracteres.' }
    })
    expect(await service().resetPassword({ userId: rosa, temporaryPassword: TEMP })).toEqual({ status: 'self' })
  })
})

describe('sin sesión de administrador', () => {
  it('el servicio no opera (la guarda real está en el registro IPC)', async () => {
    const luis = insert('Luis', 'empleado')
    expect(() => service().setActive({ userId: luis, active: false })).toThrow()
    await expect(service().create({ name: 'Pedro', role: 'empleado', temporaryPassword: TEMP })).rejects.toThrow()
  })

  it('los logs no llevan nombres de persona', async () => {
    asAdmin()
    const luis = insert('Luis', 'empleado')
    await service().create({ name: 'Pedro Sánchez', role: 'empleado', temporaryPassword: TEMP })
    service().setActive({ userId: luis, active: false })
    const text = JSON.stringify(logs)
    for (const name of ['Rosa', 'Luis', 'Pedro', 'Sánchez']) expect(text).not.toContain(name)
  })
})

describe('intentos rechazados (CA13, R1)', () => {
  const rejectedEvents = () =>
    audit()
      .filter((e) => e.result === 'rechazado')
      .map((e) => ({ action: e.action, actor: e.actor_name, target: e.target_name, reason: (JSON.parse(e.detail!) as { reason: string }).reason, op: e.operation_id }))
  const rejectedLogs = () =>
    logs.filter((l) => l.message.endsWith('.rejected')).map((l) => ({ message: l.message, reason: l.fields?.context?.reason, targetId: l.fields?.context?.targetId }))

  it('cada intento rechazado deja un evento con su motivo y un log equivalente sin nombres', async () => {
    const rosa = asAdmin()
    const ana = insert('Ana', 'empleado')
    const luis = insert('Luis', 'empleado')
    const off = insert('Pedro', 'admin', false)
    const s = service()

    expect(await s.create({ name: 'LUIS', role: 'empleado', temporaryPassword: TEMP }, { operationId: 'op-1' })).toEqual({ status: 'duplicate-name' })
    expect(await s.create({ name: 'Cuarto', role: 'empleado', temporaryPassword: TEMP }, { operationId: 'op-2' })).toEqual({ status: 'limit', limit: 'profiles' })
    expect(s.setActive({ userId: off, active: true }, { operationId: 'op-3' })).toEqual({ status: 'limit', limit: 'profiles' })
    expect(s.setRole({ userId: rosa, role: 'empleado' }, { operationId: 'op-4' })).toEqual({ status: 'self' })
    expect(s.setActive({ userId: rosa, active: false }, { operationId: 'op-5' })).toEqual({ status: 'self' })
    expect(await s.resetPassword({ userId: rosa, temporaryPassword: TEMP }, { operationId: 'op-6' })).toEqual({ status: 'self' })
    // Ana pasa a admin (ok) y Luis ya no puede: 2 administradores activos.
    expect(s.setRole({ userId: ana, role: 'admin' }, { operationId: 'op-7' })).toEqual({ status: 'ok' })
    expect(s.setRole({ userId: luis, role: 'admin' }, { operationId: 'op-8' })).toEqual({ status: 'limit', limit: 'admins' })
    // Sin Ana como admin, Rosa vuelve a ser la última: desde la sesión de Ana no se le puede quitar el rol ni desactivar.
    expect(s.setRole({ userId: ana, role: 'empleado' }, { operationId: 'op-9' })).toEqual({ status: 'ok' })
    sessions.start({ userId: ana, role: 'admin', mustChangePassword: false })
    expect(s.setRole({ userId: rosa, role: 'empleado' }, { operationId: 'op-10' })).toEqual({ status: 'last-admin' })
    expect(s.setActive({ userId: rosa, active: false }, { operationId: 'op-11' })).toEqual({ status: 'last-admin' })

    expect(rejectedEvents()).toEqual([
      { action: 'user.created', actor: 'Rosa', target: 'LUIS', reason: 'duplicate-name', op: 'op-1' },
      { action: 'user.created', actor: 'Rosa', target: 'Cuarto', reason: 'limit-profiles', op: 'op-2' },
      { action: 'user.reactivated', actor: 'Rosa', target: 'Pedro', reason: 'limit-profiles', op: 'op-3' },
      { action: 'user.role-changed', actor: 'Rosa', target: 'Rosa', reason: 'self', op: 'op-4' },
      { action: 'user.deactivated', actor: 'Rosa', target: 'Rosa', reason: 'self', op: 'op-5' },
      { action: 'user.password-reset', actor: 'Rosa', target: 'Rosa', reason: 'self', op: 'op-6' },
      { action: 'user.role-changed', actor: 'Rosa', target: 'Luis', reason: 'limit-admins', op: 'op-8' },
      { action: 'user.role-changed', actor: 'Ana', target: 'Rosa', reason: 'last-admin', op: 'op-10' },
      { action: 'user.deactivated', actor: 'Ana', target: 'Rosa', reason: 'last-admin', op: 'op-11' }
    ])
    expect(rejectedLogs()).toEqual([
      { message: 'user.created.rejected', reason: 'duplicate-name', targetId: undefined },
      { message: 'user.created.rejected', reason: 'limit-profiles', targetId: undefined },
      { message: 'user.reactivated.rejected', reason: 'limit-profiles', targetId: off },
      { message: 'user.role-changed.rejected', reason: 'self', targetId: rosa },
      { message: 'user.deactivated.rejected', reason: 'self', targetId: rosa },
      { message: 'user.password-reset.rejected', reason: 'self', targetId: rosa },
      { message: 'user.role-changed.rejected', reason: 'limit-admins', targetId: luis },
      { message: 'user.role-changed.rejected', reason: 'last-admin', targetId: rosa },
      { message: 'user.deactivated.rejected', reason: 'last-admin', targetId: rosa }
    ])
    const text = JSON.stringify(logs)
    for (const name of ['Rosa', 'Ana', 'Luis', 'Pedro', 'Cuarto']) expect(text).not.toContain(name)
  })
})
