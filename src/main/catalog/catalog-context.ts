import type { DatabaseSync } from 'node:sqlite'
import type { CatalogAction, CatalogAuditDetail, CatalogRejection } from '@shared/schemas/catalog'
import type { StockAction, StockAuditDetail } from '@shared/schemas/stock'
import { appendAudit, type AuditEntry } from '../audit/audit-log'
import type { OperationContext } from '../auth/auth-service'
import type { SessionStore } from '../auth/session'
import type { Logger } from '../logging/logger'

export interface CatalogDeps {
  db: DatabaseSync
  sessions: SessionStore
  logger: Logger
  clock?: () => number
}
type Action = CatalogAction | StockAction
type Detail = CatalogAuditDetail & StockAuditDetail
export interface Target {
  kind: NonNullable<AuditEntry['targetKind']>
  /** `null` si el alta se rechazó: no llegó a existir. */
  id: string | null
  name: string
}

/** Lo común de los servicios del catálogo y de existencias: quién lo hace, el evento de la bitácora y el log sin datos (TM4, TM7). */
export function createCatalogContext(deps: CatalogDeps) {
  const { db, sessions, logger } = deps
  const clock = deps.clock ?? Date.now

  /** Un cambio dentro de su transacción: sus eventos se anexan ya; sus logs, solo si se confirma. */
  function operation(ctx: OperationContext) {
    // La guarda real está en el registro IPC; aquí se falla cerrado.
    const session = sessions.get()
    if (!session || session.role !== 'admin') throw new Error('Se requiere una sesión de administrador')
    const row = db.prepare('SELECT name FROM users WHERE id = ?').get(session.userId) as { name: string } | undefined
    const actor = { id: session.userId, name: row?.name ?? 'sin sesión' }
    const pendingLogs: (() => void)[] = []
    const append = (action: Action, target: Target, result: AuditEntry['result'], detail: object | undefined) =>
      appendAudit(
        db,
        {
          operationId: ctx.operationId,
          actorUserId: actor.id,
          actorName: actor.name,
          action,
          targetKind: target.kind,
          targetId: target.id,
          targetName: target.name,
          result,
          detail: detail as Record<string, unknown> | undefined
        },
        clock()
      )
    const base = { operationId: ctx.operationId, actorId: actor.id }
    return {
      actor,
      /** `context`: datos sin contenido para el log (campos que cambiaron, tipo de movimiento). */
      record<A extends Action>(action: A, target: Target, detail: Detail[A], context: Record<string, string> = {}) {
        append(action, target, 'ok', detail)
        pendingLogs.push(() => logger.info(action, { ...base, context: { targetId: target.id, ...context } }))
      },
      reject(action: CatalogAction, target: Target, rejection: CatalogRejection) {
        append(action, target, 'rechazado', rejection)
        pendingLogs.push(() => logger.warn(`${action}.rejected`, { ...base, context: { targetId: target.id, reason: rejection.reason } }))
      },
      flushLogs: () => pendingLogs.forEach((write) => write())
    }
  }
  return { db, clock, operation }
}
export type CatalogOperation = ReturnType<ReturnType<typeof createCatalogContext>['operation']>
