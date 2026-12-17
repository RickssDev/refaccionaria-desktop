import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bundledMigrations, migrate } from '../db/migrator'
import type { LogFields, Logger } from '../logging/logger'
import { createAuthService, LOCK_MS, type AuthDeps } from './auth-service'
import { hashPassword, verifyPassword } from './passwords'
import { createSessionStore, type SessionStore } from './session'

const FAST = { N: 1024 }
const ADMIN_PW = 'Mostrador-2026'

interface LogLine {
  level: string
  message: string
  fields?: LogFields
}

function captureLogger(lines: LogLine[]): Logger {
  const push = (level: string) => (message: string, fields?: LogFields) => {
    lines.push({ level, message, fields })
  }
  return { level: 'debug', debug: push('debug'), info: push('info'), warn: push('warn'), error: push('error') }
}

let db: DatabaseSync
let sessions: SessionStore
let logs: LogLine[]
let now: number
let verify: ReturnType<typeof vi.fn<typeof verifyPassword>>

function service(overrides: Partial<AuthDeps> = {}) {
  return createAuthService({
    db,
    sessions,
    logger: captureLogger(logs),
    clock: () => now,
    passwords: { hash: (pw) => hashPassword(pw, FAST), verify },
    ...overrides
  })
}

beforeEach(async () => {
  db = new DatabaseSync(':memory:')
  await migrate(db, bundledMigrations(), { backupsDir: 'no-se-usa' })
  sessions = createSessionStore()
  logs = []
  now = Date.UTC(2026, 11, 14, 9, 0)
  verify = vi.fn(verifyPassword)
})

const audit = () =>
  db.prepare('SELECT actor_user_id, actor_name, action, target_name, result, detail, operation_id FROM audit_events ORDER BY occurred_at, id').all() as {
    actor_user_id: string | null
    actor_name: string
    action: string
    target_name: string | null
    result: string
    detail: string | null
    operation_id: string | null
  }[]
const messages = () => logs.map((l) => l.message)

async function addUser(name: string, role: 'admin' | 'empleado', password: string, opts: { active?: boolean; mustChange?: boolean } = {}) {
  const id = `u-${name.toLowerCase().replace(/\s+/g, '-')}`
  db.prepare(
    'INSERT INTO users (id, name, name_key, role, password_hash, must_change_password, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, name, name.toLowerCase(), role, await hashPassword(password, FAST), opts.mustChange ? 1 : 0, opts.active === false ? 0 : 1, now, now)
  return id
}

async function withAdmin() {
  const auth = service()
  await auth.setupAdmin({ name: 'Rosa Méndez', password: ADMIN_PW, confirmation: ADMIN_PW }, { operationId: 'op-setup' })
  const adminId = auth.getState().profiles[0]!.id
  auth.logout()
  logs.length = 0
  return { auth, adminId }
}

describe('estado inicial y primer administrador (CA1)', () => {
  it('sin perfiles pide crear el administrador y no hay sesión', () => {
    expect(service().getState()).toEqual({ setupRequired: true, profiles: [], session: null })
  })

  it('crear el administrador abre su sesión y deja el marco listo (A16)', async () => {
    const auth = service()
    const result = await auth.setupAdmin({ name: '  Rosa Méndez ', password: ADMIN_PW, confirmation: ADMIN_PW }, { operationId: 'op-1' })
    expect(result).toEqual({ status: 'ok' })
    const state = auth.getState()
    expect(state.setupRequired).toBe(false)
    expect(state.profiles).toEqual([{ id: expect.any(String), name: 'Rosa Méndez', role: 'admin', waitSeconds: null }])
    expect(state.session).toEqual({ name: 'Rosa Méndez', role: 'admin', mustChangePassword: false })
    expect(sessions.get()).toEqual({ userId: state.profiles[0]!.id, role: 'admin', mustChangePassword: false })
    const row = db.prepare('SELECT password_hash FROM users').get() as { password_hash: string }
    expect(row.password_hash.startsWith('scrypt$')).toBe(true)
    expect(audit()).toEqual([
      expect.objectContaining({ action: 'auth.setup', result: 'ok', actor_name: 'Rosa Méndez', target_name: 'Rosa Méndez', operation_id: 'op-1' })
    ])
    expect(logs).toContainEqual(expect.objectContaining({ message: 'auth.setup', fields: expect.objectContaining({ operationId: 'op-1' }) }))
  })

  it('valida nombre y contraseña por campo', async () => {
    const auth = service()
    expect(await auth.setupAdmin({ name: '   ', password: 'corta', confirmation: 'otra' })).toEqual({
      status: 'invalid',
      fields: { name: 'Escribe tu nombre.', password: 'Escribe al menos 8 caracteres.', confirmation: 'No coincide con la contraseña nueva.' }
    })
    expect(await auth.setupAdmin({ name: 'x'.repeat(41), password: ADMIN_PW, confirmation: ADMIN_PW })).toEqual({
      status: 'invalid',
      fields: { name: 'Usa como máximo 40 caracteres.' }
    })
    expect(auth.getState().setupRequired).toBe(true)
  })

  it('con perfiles ya creados no permite crear otro administrador por aquí', async () => {
    const { auth } = await withAdmin()
    expect(await auth.setupAdmin({ name: 'Intruso', password: ADMIN_PW, confirmation: ADMIN_PW })).toEqual({ status: 'not-allowed' })
    expect(auth.getState().profiles).toHaveLength(1)
    expect(sessions.get()).toBeNull()
  })
})

describe('entrada (CA2, CA3)', () => {
  it('lista solo los perfiles activos, ordenados por nombre (A9)', async () => {
    const { auth } = await withAdmin()
    await addUser('Luis Ortega', 'empleado', 'Empleado-2026')
    await addUser('Juan Pérez', 'empleado', 'Empleado-2026', { active: false })
    expect(auth.getState().profiles.map((p) => p.name)).toEqual(['Luis Ortega', 'Rosa Méndez'])
  })

  it('con la contraseña correcta abre la sesión y lo registra', async () => {
    const { auth, adminId } = await withAdmin()
    expect(await auth.login({ userId: adminId, password: ADMIN_PW }, { operationId: 'op-2' })).toEqual({ status: 'ok', mustChangePassword: false })
    expect(sessions.get()).toEqual({ userId: adminId, role: 'admin', mustChangePassword: false })
    expect(audit().at(-1)).toMatchObject({ action: 'auth.login', result: 'ok', actor_user_id: adminId, target_name: 'Rosa Méndez', operation_id: 'op-2' })
    const line = logs.find((l) => l.message === 'auth.login.ok')
    expect(line?.fields).toMatchObject({ operationId: 'op-2', actorId: adminId, context: { targetId: adminId } })
  })

  it('con la contraseña incorrecta da un solo mensaje y no abre sesión (TM10)', async () => {
    const { auth, adminId } = await withAdmin()
    expect(await auth.login({ userId: adminId, password: 'equivocada' })).toEqual({ status: 'wrong-password' })
    expect(await auth.login({ userId: 'no-existe', password: ADMIN_PW })).toEqual({ status: 'wrong-password' })
    expect(sessions.get()).toBeNull()
    expect(audit().at(-2)).toMatchObject({ action: 'auth.login', result: 'rechazado', actor_user_id: null, actor_name: 'sin sesión', target_name: 'Rosa Méndez' })
    expect(JSON.parse(audit().at(-2)!.detail!)).toEqual({ reason: 'wrong-password' })
    expect(logs.find((l) => l.message === 'auth.login.failed')?.fields?.context).toEqual({ targetId: adminId, attempts: 1 })
  })

  it('un perfil desactivado no entra ni con su contraseña', async () => {
    const { auth } = await withAdmin()
    const off = await addUser('Juan Pérez', 'empleado', 'Empleado-2026', { active: false })
    expect(await auth.login({ userId: off, password: 'Empleado-2026' })).toEqual({ status: 'wrong-password' })
    expect(sessions.get()).toBeNull()
  })

  it('tras 5 fallos seguidos el perfil espera 5 minutos y un acierto también se rechaza sin comparar (TM1, TM11)', async () => {
    const { auth, adminId } = await withAdmin()
    for (let i = 1; i <= 4; i++) expect(await auth.login({ userId: adminId, password: `mala-${i}` })).toEqual({ status: 'wrong-password' })
    expect(await auth.login({ userId: adminId, password: 'mala-5' })).toEqual({ status: 'locked', waitSeconds: 300 })
    expect(messages()).toContain('auth.lockout')
    expect(audit().filter((e) => e.action === 'auth.lockout')).toHaveLength(1)

    verify.mockClear()
    now += 60_000
    expect(await auth.login({ userId: adminId, password: ADMIN_PW })).toEqual({ status: 'locked', waitSeconds: 240 })
    expect(verify).not.toHaveBeenCalled()
    expect(sessions.get()).toBeNull()
    expect(JSON.parse(audit().at(-1)!.detail!)).toEqual({ reason: 'locked' })
    expect(messages()).toContain('auth.login.locked')
    expect(auth.getState().profiles[0]!.waitSeconds).toBe(240)
  })

  it('la espera sobrevive a reiniciar el servicio', async () => {
    const { auth, adminId } = await withAdmin()
    for (let i = 1; i <= 5; i++) await auth.login({ userId: adminId, password: `mala-${i}` })
    const again = service()
    expect(await again.login({ userId: adminId, password: ADMIN_PW })).toMatchObject({ status: 'locked' })
  })

  it('al terminar la espera la cuenta vuelve a 0: hacen falta otros 5 fallos (A10)', async () => {
    const { auth, adminId } = await withAdmin()
    for (let i = 1; i <= 5; i++) await auth.login({ userId: adminId, password: `mala-${i}` })
    now += LOCK_MS
    expect(auth.getState().profiles[0]!.waitSeconds).toBeNull()
    for (let i = 1; i <= 4; i++) expect(await auth.login({ userId: adminId, password: `otra-${i}` })).toEqual({ status: 'wrong-password' })
    expect(await auth.login({ userId: adminId, password: ADMIN_PW })).toEqual({ status: 'ok', mustChangePassword: false })
  })

  it('un acierto pone la cuenta en 0 (A10)', async () => {
    const { auth, adminId } = await withAdmin()
    for (let i = 1; i <= 4; i++) await auth.login({ userId: adminId, password: `mala-${i}` })
    await auth.login({ userId: adminId, password: ADMIN_PW })
    auth.logout()
    for (let i = 1; i <= 4; i++) expect(await auth.login({ userId: adminId, password: `otra-${i}` })).toEqual({ status: 'wrong-password' })
  })

  it('con contraseña temporal entra con el cambio pendiente (CA6)', async () => {
    const { auth } = await withAdmin()
    const id = await addUser('Luis Ortega', 'empleado', 'Temporal-2026', { mustChange: true })
    expect(await auth.login({ userId: id, password: 'Temporal-2026' })).toEqual({ status: 'ok', mustChangePassword: true })
    expect(sessions.get()).toEqual({ userId: id, role: 'empleado', mustChangePassword: true })
    expect(auth.getState().session).toEqual({ name: 'Luis Ortega', role: 'empleado', mustChangePassword: true })
  })
})

describe('salida (CA4)', () => {
  it('borra la sesión y lo registra', async () => {
    const { auth, adminId } = await withAdmin()
    await auth.login({ userId: adminId, password: ADMIN_PW })
    auth.logout({ operationId: 'op-3' })
    expect(sessions.get()).toBeNull()
    expect(audit().at(-1)).toMatchObject({ action: 'auth.logout', result: 'ok', actor_user_id: adminId, operation_id: 'op-3' })
    expect(messages()).toContain('auth.logout')
  })
})

describe('cambio de contraseña (CA6, CA8)', () => {
  it('exige la contraseña actual y aplica las reglas', async () => {
    const { auth, adminId } = await withAdmin()
    await auth.login({ userId: adminId, password: ADMIN_PW })
    expect(await auth.changePassword({ password: 'Nueva-clave-1', confirmation: 'Nueva-clave-1' })).toEqual({
      status: 'invalid',
      fields: { current: 'Escribe tu contraseña actual.' }
    })
    expect(await auth.changePassword({ current: 'equivocada', password: 'Nueva-clave-1', confirmation: 'Nueva-clave-1' })).toEqual({ status: 'wrong-password' })
    expect(await auth.changePassword({ current: ADMIN_PW, password: 'rosa méndez', confirmation: 'rosa mendez' })).toEqual({
      status: 'invalid',
      fields: { password: 'No puede ser igual al nombre del perfil.', confirmation: 'No coincide con la contraseña nueva.' }
    })
    expect(await auth.changePassword({ current: ADMIN_PW, password: 'Nueva-clave-1', confirmation: 'Nueva-clave-1' }, { operationId: 'op-4' })).toEqual({
      status: 'ok'
    })
    auth.logout()
    expect(await auth.login({ userId: adminId, password: ADMIN_PW })).toEqual({ status: 'wrong-password' })
    expect(await auth.login({ userId: adminId, password: 'Nueva-clave-1' })).toEqual({ status: 'ok', mustChangePassword: false })
    expect(audit().find((e) => e.action === 'account.password-changed' && e.result === 'ok')).toMatchObject({ operation_id: 'op-4' })
    expect(messages()).toContain('auth.password.changed')
  })

  it('con la contraseña pendiente no pide la actual y deja la sesión completa (CA6)', async () => {
    const { auth } = await withAdmin()
    const id = await addUser('Luis Ortega', 'empleado', 'Temporal-2026', { mustChange: true })
    await auth.login({ userId: id, password: 'Temporal-2026' })
    expect(await auth.changePassword({ password: 'Mia-propia-26', confirmation: 'Mia-propia-26' })).toEqual({ status: 'ok' })
    expect(sessions.get()).toEqual({ userId: id, role: 'empleado', mustChangePassword: false })
    const row = db.prepare('SELECT must_change_password FROM users WHERE id = ?').get(id) as { must_change_password: number }
    expect(row.must_change_password).toBe(0)
  })

  it('sin sesión no cambia nada', async () => {
    const { auth } = await withAdmin()
    await expect(auth.changePassword({ password: 'Nueva-clave-1', confirmation: 'Nueva-clave-1' })).rejects.toThrow()
  })
})

describe('ni contraseñas ni nombres fuera de su sitio (CA10, CA13)', () => {
  it('ningún log lleva el nombre de la persona ni una contraseña, y la bitácora no lleva contraseñas', async () => {
    const { auth, adminId } = await withAdmin()
    await auth.login({ userId: adminId, password: 'Intento-Malo-1' })
    await auth.login({ userId: adminId, password: ADMIN_PW })
    await auth.changePassword({ current: ADMIN_PW, password: 'Nueva-clave-1', confirmation: 'Nueva-clave-1' })
    auth.logout()
    const logText = JSON.stringify(logs)
    for (const secret of ['Rosa', 'Méndez', ADMIN_PW, 'Intento-Malo-1', 'Nueva-clave-1']) expect(logText).not.toContain(secret)
    const auditText = JSON.stringify(audit())
    for (const secret of [ADMIN_PW, 'Intento-Malo-1', 'Nueva-clave-1']) expect(auditText).not.toContain(secret)
    expect(messages()).toEqual(expect.arrayContaining(['auth.login.failed', 'auth.login.ok', 'auth.password.changed', 'auth.logout']))
  })
})

describe('intentos simultáneos', () => {
  it('cinco intentos fallidos a la vez cuentan los cinco y dejan el perfil en espera (TM1)', async () => {
    const { auth, adminId } = await withAdmin()
    const results = await Promise.all([1, 2, 3, 4, 5].map((i) => auth.login({ userId: adminId, password: `mala-${i}` })))
    expect(results.filter((r) => r.status === 'locked')).toHaveLength(1)
    expect(await auth.login({ userId: adminId, password: ADMIN_PW })).toMatchObject({ status: 'locked' })
  })
  it('más de cinco fallos a la vez no borran la espera (TM1, R2)', async () => {
    const { auth, adminId } = await withAdmin()
    await Promise.all([1, 2, 3, 4, 5, 6, 7].map((i) => auth.login({ userId: adminId, password: `mala-${i}` })))
    const row = db.prepare('SELECT locked_until FROM users WHERE id = ?').get(adminId) as { locked_until: number | null }
    expect(row.locked_until).toBeGreaterThan(now)
    expect(await auth.login({ userId: adminId, password: ADMIN_PW })).toMatchObject({ status: 'locked' })
    expect(auth.getState().session).toBeNull()
  })

  it('un acierto en vuelo cuando otro intento deja el perfil en espera no entra (CA3, TM1, R2)', async () => {
    const { auth, adminId } = await withAdmin()
    for (const i of [1, 2, 3, 4]) await auth.login({ userId: adminId, password: `mala-${i}` })
    let resolveBad!: (ok: boolean) => void
    let resolveGood!: (ok: boolean) => void
    verify.mockImplementationOnce(() => new Promise<boolean>((r) => (resolveBad = r))).mockImplementationOnce(() => new Promise<boolean>((r) => (resolveGood = r)))
    const bad = auth.login({ userId: adminId, password: 'mala-5' })
    const good = auth.login({ userId: adminId, password: ADMIN_PW })
    resolveBad(false)
    expect(await bad).toMatchObject({ status: 'locked' })
    const locked = db.prepare('SELECT failed_attempts, locked_until FROM users WHERE id = ?').get(adminId)
    resolveGood(true)
    expect(await good).toMatchObject({ status: 'locked' })
    expect(auth.getState().session).toBeNull()
    expect(db.prepare('SELECT failed_attempts, locked_until FROM users WHERE id = ?').get(adminId)).toEqual(locked)
  })
})
