import type { DatabaseSync } from 'node:sqlite'
import type { Role } from '@shared/access/policy'
import { comparableKey, passwordProblems } from '@shared/domain/password-rules'
import { appendAudit } from '../audit/audit-log'
import { newId } from '../db/ids'
import type { Logger } from '../logging/logger'
import type { SessionStore } from './session'
import { hashPassword, verifyPassword } from './passwords'

export const MAX_FAILED_ATTEMPTS = 5
export const LOCK_MS = 5 * 60 * 1000
export const NAME_MAX = 40

export interface AuthDeps {
  db: DatabaseSync
  sessions: SessionStore
  logger: Logger
  clock?: () => number
  /** Inyectables para los tests (coste bajo, contar llamadas). */
  passwords?: { hash: typeof hashPassword; verify: typeof verifyPassword }
}

/** Contexto de la operación IPC que se registra con cada evento. */
export interface OperationContext {
  operationId?: string
}

export interface ProfileSummary {
  id: string
  name: string
  role: Role
  /** Segundos de espera restantes tras 5 fallos; `null` sin espera. */
  waitSeconds: number | null
}

export interface AuthState {
  setupRequired: boolean
  profiles: ProfileSummary[]
  session: { name: string; role: Role; mustChangePassword: boolean } | null
}

export type FieldProblems = Partial<Record<'name' | 'password' | 'confirmation' | 'current', string>>

export type SetupResult = { status: 'ok' } | { status: 'invalid'; fields: FieldProblems } | { status: 'not-allowed' }
export type LoginResult = { status: 'ok'; mustChangePassword: boolean } | { status: 'wrong-password' } | { status: 'locked'; waitSeconds: number }
export type ChangePasswordResult = { status: 'ok' } | { status: 'invalid'; fields: FieldProblems } | { status: 'wrong-password' }

export interface AuthService {
  getState(): AuthState
  setupAdmin(input: { name: string; password: string; confirmation: string }, ctx?: OperationContext): Promise<SetupResult>
  login(input: { userId: string; password: string }, ctx?: OperationContext): Promise<LoginResult>
  logout(ctx?: OperationContext): void
  changePassword(input: { current?: string; password: string; confirmation: string }, ctx?: OperationContext): Promise<ChangePasswordResult>
}

export const NO_SESSION_NAME = 'sin sesión'

interface UserRow {
  id: string
  name: string
  role: Role
  password_hash: string
  must_change_password: number
  active: number
  failed_attempts: number
  locked_until: number | null
}

/** Nombre del perfil: obligatorio, sin espacios a los lados, hasta 40 caracteres. */
export function nameProblem(name: string): string | undefined {
  const trimmed = name.trim()
  if (trimmed.length === 0) return 'Escribe tu nombre.'
  if ([...trimmed].length > NAME_MAX) return `Usa como máximo ${NAME_MAX} caracteres.`
  return undefined
}

/** Ejecuta `fn` en una transacción de escritura; revierte si lanza. */
export function inTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export function createAuthService(deps: AuthDeps): AuthService {
  const { db, sessions, logger } = deps
  const clock = deps.clock ?? Date.now
  const passwords = deps.passwords ?? { hash: hashPassword, verify: verifyPassword }

  const userById = (id: string) =>
    db
      .prepare('SELECT id, name, role, password_hash, must_change_password, active, failed_attempts, locked_until FROM users WHERE id = ?')
      .get(id) as UserRow | undefined
  const waitSeconds = (row: Pick<UserRow, 'locked_until'>, now: number) =>
    row.locked_until != null && row.locked_until > now ? Math.ceil((row.locked_until - now) / 1000) : null

  function audit(entry: Parameters<typeof appendAudit>[1]) {
    appendAudit(db, entry, clock())
  }

  return {
    getState() {
      const now = clock()
      const rows = db
        .prepare('SELECT id, name, role, locked_until FROM users WHERE active = 1 ORDER BY name_key')
        .all() as unknown as Pick<UserRow, 'id' | 'name' | 'role' | 'locked_until'>[]
      const total = (db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n
      const current = sessions.get()
      const user = current ? userById(current.userId) : undefined
      return {
        setupRequired: total === 0,
        profiles: rows.map((r) => ({ id: r.id, name: r.name, role: r.role, waitSeconds: waitSeconds(r, now) })),
        session: current && user ? { name: user.name, role: current.role, mustChangePassword: current.mustChangePassword } : null
      }
    },

    async setupAdmin(input, ctx = {}) {
      const fields: FieldProblems = {}
      const nameIssue = nameProblem(input.name)
      if (nameIssue) fields.name = nameIssue
      const name = input.name.trim()
      Object.assign(fields, passwordProblems({ password: input.password, confirmation: input.confirmation, name }))
      if (Object.keys(fields).length > 0) return { status: 'invalid', fields }
      const anyUser = () => (db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n > 0
      if (anyUser()) return { status: 'not-allowed' }

      const hash = await passwords.hash(input.password)
      const now = clock()
      const id = newId(now)
      const created = inTransaction(db, () => {
        if (anyUser()) return false
        db.prepare(
          "INSERT INTO users (id, name, name_key, role, password_hash, created_at, updated_at) VALUES (?, ?, ?, 'admin', ?, ?, ?)"
        ).run(id, name, comparableKey(name), hash, now, now)
        audit({ operationId: ctx.operationId, actorUserId: id, actorName: name, action: 'auth.setup', targetUserId: id, targetName: name, result: 'ok' })
        return true
      })
      if (!created) return { status: 'not-allowed' }
      sessions.start({ userId: id, role: 'admin', mustChangePassword: false })
      logger.info('auth.setup', { operationId: ctx.operationId, actorId: id, context: { targetId: id } })
      return { status: 'ok' }
    },

    async login(input, ctx = {}) {
      const now = clock()
      const user = userById(input.userId)
      const rejected = (reason: 'wrong-password' | 'locked', target?: UserRow) =>
        audit({
          operationId: ctx.operationId,
          actorUserId: null,
          actorName: NO_SESSION_NAME,
          action: 'auth.login',
          targetUserId: target?.id ?? null,
          targetName: target?.name ?? null,
          result: 'rechazado',
          detail: { reason }
        })

      if (!user || user.active !== 1) {
        inTransaction(db, () => rejected('wrong-password', user))
        logger.warn('auth.login.failed', { operationId: ctx.operationId, context: { targetId: input.userId, attempts: null } })
        return { status: 'wrong-password' }
      }

      const wait = waitSeconds(user, now)
      if (wait != null) {
        // En espera no se compara la contraseña (TM1, TM11).
        inTransaction(db, () => rejected('locked', user))
        logger.warn('auth.login.locked', { operationId: ctx.operationId, context: { targetId: user.id } })
        return { status: 'locked', waitSeconds: wait }
      }

      const ok = await passwords.verify(input.password, user.password_hash)
      // Mientras se comparaba la contraseña, otro intento pudo dejar el perfil en espera (TM1, R2):
      // cada rama relee la fila dentro de su transacción y nunca borra una espera vigente.
      const lockedMeanwhile = () => {
        const left = waitSeconds(userById(user.id)!, now)
        if (left != null) rejected('locked', user)
        return left
      }
      if (ok) {
        const left = inTransaction(db, () => {
          const pending = lockedMeanwhile()
          if (pending != null) return pending
          db.prepare('UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?').run(user.id)
          audit({ operationId: ctx.operationId, actorUserId: user.id, actorName: user.name, action: 'auth.login', targetUserId: user.id, targetName: user.name, result: 'ok' })
          return null
        })
        if (left != null) {
          logger.warn('auth.login.locked', { operationId: ctx.operationId, context: { targetId: user.id } })
          return { status: 'locked', waitSeconds: left }
        }
        sessions.start({ userId: user.id, role: user.role, mustChangePassword: user.must_change_password === 1 })
        logger.info('auth.login.ok', { operationId: ctx.operationId, actorId: user.id, context: { targetId: user.id } })
        return { status: 'ok', mustChangePassword: user.must_change_password === 1 }
      }

      // Se relee dentro de la transacción: dos intentos simultáneos no comparten la cuenta. La cuenta
      // empieza en 0 solo si la espera anterior ya terminó (A10); una vigente no se toca.
      const outcome = inTransaction(db, (): { pending: number } | { attempts: number; locks: boolean } => {
        const pending = lockedMeanwhile()
        if (pending != null) return { pending }
        const fresh = userById(user.id)!
        const attempts = (fresh.locked_until != null ? 0 : fresh.failed_attempts) + 1
        const locks = attempts >= MAX_FAILED_ATTEMPTS
        if (locks) db.prepare('UPDATE users SET failed_attempts = 0, locked_until = ? WHERE id = ?').run(now + LOCK_MS, user.id)
        else db.prepare('UPDATE users SET failed_attempts = ?, locked_until = NULL WHERE id = ?').run(attempts, user.id)
        rejected('wrong-password', user)
        if (locks) {
          audit({
            operationId: ctx.operationId,
            actorUserId: null,
            actorName: NO_SESSION_NAME,
            action: 'auth.lockout',
            targetUserId: user.id,
            targetName: user.name,
            result: 'ok',
            detail: { attempts, minutes: LOCK_MS / 60_000 }
          })
        }
        return { attempts, locks }
      })
      if ('pending' in outcome) {
        logger.warn('auth.login.locked', { operationId: ctx.operationId, context: { targetId: user.id } })
        return { status: 'locked', waitSeconds: outcome.pending }
      }
      const { attempts, locks } = outcome
      logger.warn('auth.login.failed', { operationId: ctx.operationId, context: { targetId: user.id, attempts } })
      if (locks) {
        logger.warn('auth.lockout', { operationId: ctx.operationId, context: { targetId: user.id } })
        return { status: 'locked', waitSeconds: LOCK_MS / 1000 }
      }
      return { status: 'wrong-password' }
    },

    logout(ctx = {}) {
      const current = sessions.get()
      if (!current) return
      const user = userById(current.userId)
      inTransaction(db, () =>
        audit({
          operationId: ctx.operationId,
          actorUserId: current.userId,
          actorName: user?.name ?? NO_SESSION_NAME,
          action: 'auth.logout',
          targetUserId: current.userId,
          targetName: user?.name ?? null,
          result: 'ok'
        })
      )
      sessions.end()
      logger.info('auth.logout', { operationId: ctx.operationId, actorId: current.userId })
    },

    async changePassword(input, ctx = {}) {
      const current = sessions.get()
      const user = current ? userById(current.userId) : undefined
      if (!current || !user) throw new Error('Sin sesión')
      if (!current.mustChangePassword && !input.current) return { status: 'invalid', fields: { current: 'Escribe tu contraseña actual.' } }
      const problems = passwordProblems({ password: input.password, confirmation: input.confirmation, name: user.name })
      if (Object.keys(problems).length > 0) return { status: 'invalid', fields: problems }
      const base = { operationId: ctx.operationId, actorUserId: user.id, actorName: user.name, action: 'account.password-changed', targetUserId: user.id, targetName: user.name }
      if (!current.mustChangePassword && !(await passwords.verify(input.current ?? '', user.password_hash))) {
        inTransaction(db, () => audit({ ...base, result: 'rechazado', detail: { reason: 'wrong-password' } }))
        logger.warn('auth.password.rejected', { operationId: ctx.operationId, actorId: user.id })
        return { status: 'wrong-password' }
      }
      const hash = await passwords.hash(input.password)
      const now = clock()
      inTransaction(db, () => {
        db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?').run(hash, now, user.id)
        audit({ ...base, result: 'ok' })
      })
      sessions.passwordChanged()
      logger.info('auth.password.changed', { operationId: ctx.operationId, actorId: user.id })
      return { status: 'ok' }
    }
  }
}
