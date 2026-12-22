import type { DatabaseSync } from 'node:sqlite'
import type { Role } from '@shared/access/policy'
import { comparableKey, passwordProblems } from '@shared/domain/password-rules'
import { appendAudit, type AuditEntry } from '../audit/audit-log'
import { nameProblem, type OperationContext } from '../auth/auth-service'
import { hashPassword } from '../auth/passwords'
import type { SessionStore } from '../auth/session'
import { newId } from '../db/ids'
import { inTransaction } from '../db/transaction'
import type { Logger } from '../logging/logger'

export const MAX_ACTIVE_PROFILES = 3
export const MAX_ACTIVE_ADMINS = 2

export interface UsersDeps {
  db: DatabaseSync
  sessions: SessionStore
  logger: Logger
  clock?: () => number
  passwords?: { hash: typeof hashPassword }
}

export interface UserListItem {
  id: string
  name: string
  role: Role
  active: boolean
  isSelf: boolean
  isLastAdmin: boolean
}

export type LimitKind = 'profiles' | 'admins'
export type CreateResult =
  | { status: 'ok'; id: string }
  | { status: 'invalid'; fields: Partial<Record<'name' | 'temporaryPassword', string>> }
  | { status: 'limit'; limit: LimitKind }
  | { status: 'duplicate-name' }
export type ChangeResult = { status: 'ok' } | { status: 'limit'; limit: LimitKind } | { status: 'last-admin' } | { status: 'self' }
export type ResetResult = { status: 'ok' } | { status: 'invalid'; fields: Partial<Record<'temporaryPassword', string>> } | { status: 'self' }

export interface UsersService {
  list(): UserListItem[]
  create(input: { name: string; role: Role; temporaryPassword: string }, ctx?: OperationContext): Promise<CreateResult>
  setRole(input: { userId: string; role: Role }, ctx?: OperationContext): ChangeResult
  setActive(input: { userId: string; active: boolean }, ctx?: OperationContext): ChangeResult
  resetPassword(input: { userId: string; temporaryPassword: string }, ctx?: OperationContext): Promise<ResetResult>
}

interface Row {
  id: string
  name: string
  role: Role
  active: number
}

const temporaryProblem = (password: string, name: string) => passwordProblems({ password, confirmation: password, name }).password

/**
 * Gestión de perfiles (CA5–CA7). Las reglas de límite, último administrador y «uno mismo» se
 * comprueban dentro de `BEGIN IMMEDIATE` para que dos llamadas a la vez no las rompan (TM7).
 */
export function createUsersService(deps: UsersDeps): UsersService {
  const { db, sessions, logger } = deps
  const clock = deps.clock ?? Date.now
  const hash = deps.passwords?.hash ?? hashPassword

  const byId = (id: string) => db.prepare('SELECT id, name, role, active FROM users WHERE id = ?').get(id) as Row | undefined
  const activeCount = () => (db.prepare('SELECT COUNT(*) AS n FROM users WHERE active = 1').get() as { n: number }).n
  const activeAdmins = () => (db.prepare("SELECT COUNT(*) AS n FROM users WHERE active = 1 AND role = 'admin'").get() as { n: number }).n

  /** Sesión de administrador: la guarda real está en el registro IPC; aquí se falla cerrado. */
  function actor() {
    const session = sessions.get()
    if (!session || session.role !== 'admin') throw new Error('Se requiere una sesión de administrador')
    const row = byId(session.userId)
    return { id: session.userId, name: row?.name ?? 'sin sesión' }
  }
  function target(id: string) {
    const row = byId(id)
    if (!row) throw new Error('Perfil inexistente')
    return row
  }
  function record(entry: Omit<AuditEntry, 'actorUserId' | 'actorName'>, who: { id: string; name: string }) {
    appendAudit(db, { ...entry, actorUserId: who.id, actorName: who.name }, clock())
  }
  function log(message: string, ctx: OperationContext, who: { id: string }, targetId: string) {
    logger.info(message, { operationId: ctx.operationId, actorId: who.id, context: { targetId } })
  }
  /** Intento rechazado (CA13): evento `rechazado` con su motivo y un log equivalente sin nombres. */
  function reject(
    action: string,
    reason: string,
    ctx: OperationContext,
    who: { id: string; name: string },
    subject: { id?: string; name: string },
    detail: Record<string, unknown> = {}
  ) {
    record({ operationId: ctx.operationId, action, targetUserId: subject.id, targetName: subject.name, result: 'rechazado', detail: { ...detail, reason } }, who)
    logger.warn(`${action}.rejected`, { operationId: ctx.operationId, actorId: who.id, context: { targetId: subject.id, reason } })
  }

  return {
    list() {
      const session = sessions.get()
      const admins = activeAdmins()
      const rows = db.prepare('SELECT id, name, role, active FROM users ORDER BY name_key').all() as unknown as Row[]
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        role: r.role,
        active: r.active === 1,
        isSelf: r.id === session?.userId,
        isLastAdmin: r.role === 'admin' && r.active === 1 && admins === 1
      }))
    },

    async create(input, ctx = {}) {
      const who = actor()
      const name = input.name.trim()
      const fields: Partial<Record<'name' | 'temporaryPassword', string>> = {}
      const nameIssue = nameProblem(input.name)
      if (nameIssue) fields.name = nameIssue
      const pwIssue = temporaryProblem(input.temporaryPassword, name)
      if (pwIssue) fields.temporaryPassword = pwIssue
      if (Object.keys(fields).length > 0) return { status: 'invalid', fields }

      const passwordHash = await hash(input.temporaryPassword)
      const now = clock()
      const result = inTransaction(db, (): CreateResult => {
        const key = comparableKey(name)
        if (db.prepare('SELECT 1 FROM users WHERE name_key = ?').get(key)) {
          reject('user.created', 'duplicate-name', ctx, who, { name }, { role: input.role })
          return { status: 'duplicate-name' }
        }
        const limit: LimitKind | null =
          activeCount() >= MAX_ACTIVE_PROFILES ? 'profiles' : input.role === 'admin' && activeAdmins() >= MAX_ACTIVE_ADMINS ? 'admins' : null
        if (limit) {
          reject('user.created', `limit-${limit}`, ctx, who, { name }, { role: input.role })
          return { status: 'limit', limit }
        }
        const id = newId(now)
        db.prepare(
          'INSERT INTO users (id, name, name_key, role, password_hash, must_change_password, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)'
        ).run(id, name, key, input.role, passwordHash, now, now)
        record({ operationId: ctx.operationId, action: 'user.created', targetUserId: id, targetName: name, result: 'ok', detail: { role: input.role } }, who)
        return { status: 'ok', id }
      })
      if (result.status === 'ok') log('user.created', ctx, who, result.id)
      return result
    },

    setRole(input, ctx = {}) {
      const who = actor()
      if (input.userId === who.id) {
        reject('user.role-changed', 'self', ctx, who, who, { to: input.role })
        return { status: 'self' }
      }
      let changed = false
      const result = inTransaction(db, (): ChangeResult => {
        const row = target(input.userId)
        if (row.role === input.role) return { status: 'ok' }
        const refuse = (reason: string, outcome: ChangeResult) => {
          reject('user.role-changed', reason, ctx, who, row, { from: row.role, to: input.role })
          return outcome
        }
        if (input.role === 'admin' && row.active === 1 && activeAdmins() >= MAX_ACTIVE_ADMINS) return refuse('limit-admins', { status: 'limit', limit: 'admins' })
        if (input.role === 'empleado' && row.active === 1 && activeAdmins() <= 1) return refuse('last-admin', { status: 'last-admin' })
        db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(input.role, clock(), row.id)
        record({ operationId: ctx.operationId, action: 'user.role-changed', targetUserId: row.id, targetName: row.name, result: 'ok', detail: { from: row.role, to: input.role } }, who)
        changed = true
        return { status: 'ok' }
      })
      if (changed) log('user.role-changed', ctx, who, input.userId)
      return result
    },

    setActive(input, ctx = {}) {
      const who = actor()
      const action = input.active ? 'user.reactivated' : 'user.deactivated'
      if (input.userId === who.id) {
        reject(action, 'self', ctx, who, who)
        return { status: 'self' }
      }
      let changed = false
      const result = inTransaction(db, (): ChangeResult => {
        const row = target(input.userId)
        if ((row.active === 1) === input.active) return { status: 'ok' }
        const refuse = (reason: string, outcome: ChangeResult) => {
          reject(action, reason, ctx, who, row)
          return outcome
        }
        if (input.active) {
          if (activeCount() >= MAX_ACTIVE_PROFILES) return refuse('limit-profiles', { status: 'limit', limit: 'profiles' })
          if (row.role === 'admin' && activeAdmins() >= MAX_ACTIVE_ADMINS) return refuse('limit-admins', { status: 'limit', limit: 'admins' })
        } else if (row.role === 'admin' && activeAdmins() <= 1) {
          return refuse('last-admin', { status: 'last-admin' })
        }
        db.prepare('UPDATE users SET active = ?, updated_at = ? WHERE id = ?').run(input.active ? 1 : 0, clock(), row.id)
        record({ operationId: ctx.operationId, action: input.active ? 'user.reactivated' : 'user.deactivated', targetUserId: row.id, targetName: row.name, result: 'ok' }, who)
        changed = true
        return { status: 'ok' }
      })
      if (changed) log(input.active ? 'user.reactivated' : 'user.deactivated', ctx, who, input.userId)
      return result
    },

    async resetPassword(input, ctx = {}) {
      const who = actor()
      if (input.userId === who.id) {
        reject('user.password-reset', 'self', ctx, who, who)
        return { status: 'self' }
      }
      const row = target(input.userId)
      const pwIssue = temporaryProblem(input.temporaryPassword, row.name)
      if (pwIssue) return { status: 'invalid', fields: { temporaryPassword: pwIssue } }
      const passwordHash = await hash(input.temporaryPassword)
      inTransaction(db, () => {
        db.prepare('UPDATE users SET password_hash = ?, must_change_password = 1, failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?').run(
          passwordHash,
          clock(),
          row.id
        )
        record({ operationId: ctx.operationId, action: 'user.password-reset', targetUserId: row.id, targetName: row.name, result: 'ok' }, who)
      })
      log('user.password-reset', ctx, who, row.id)
      return { status: 'ok' }
    }
  }
}
