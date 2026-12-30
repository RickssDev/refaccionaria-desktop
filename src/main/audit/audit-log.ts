import type { DatabaseSync } from 'node:sqlite'
import { newId } from '../db/ids'

export interface AuditEntry {
  operationId?: string | null
  actorUserId: string | null
  /** Nombre en ese momento, «sin sesión» o «soporte». */
  actorName: string
  action: string
  targetUserId?: string | null
  /** Producto, modelo, categoría, venta, gasto o ingreso del evento (003 CA14, 008 CA14, 010 CA11); un perfil va en `targetUserId`. */
  targetKind?: 'producto' | 'modelo' | 'categoria' | 'venta' | 'gasto' | 'ingreso' | null
  targetId?: string | null
  targetName?: string | null
  result: 'ok' | 'rechazado'
  /** Datos del evento; nunca contraseñas. */
  detail?: Record<string, unknown>
}

export interface AuditEvent {
  id: string
  occurredAt: number
  actorName: string
  action: string
  targetName: string | null
  result: 'ok' | 'rechazado'
  detail: Record<string, unknown> | null
}

export const AUDIT_PAGE_MAX = 100

const normalize = (key: string) =>
  key
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/** Falla si el detalle trae, a cualquier profundidad, una clave de contraseña (CA10). */
function assertNoPasswords(value: unknown, depth = 0): void {
  if (depth > 8 || !value || typeof value !== 'object') return
  for (const [key, inner] of Object.entries(value)) {
    const k = normalize(key)
    if (k.includes('password') || k.includes('contrasena') || k.includes('hash')) throw new Error('La bitácora no admite contraseñas en el detalle')
    assertNoPasswords(inner, depth + 1)
  }
}

/** Anexa un evento dentro de la transacción del llamador (P15). */
export function appendAudit(db: DatabaseSync, entry: AuditEntry, now: number = Date.now()): string {
  assertNoPasswords(entry.detail)
  const id = newId(now)
  db.prepare(
    `INSERT INTO audit_events (id, occurred_at, operation_id, actor_user_id, actor_name, action, target_user_id, target_name, result, detail, target_kind, target_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    now,
    entry.operationId ?? null,
    entry.actorUserId,
    entry.actorName,
    entry.action,
    entry.targetUserId ?? null,
    entry.targetName ?? null,
    entry.result,
    entry.detail ? JSON.stringify(entry.detail) : null,
    entry.targetKind ?? null,
    entry.targetId ?? null
  )
  return id
}

export interface AuditRow {
  id: string
  occurred_at: number
  actor_name: string
  action: string
  target_name: string | null
  result: 'ok' | 'rechazado'
  detail: string | null
}

/** Un detalle ilegible se muestra sin detalle: uno solo no puede impedir abrir la bitácora. */
function readDetail(detail: string | null): Record<string, unknown> | null {
  try {
    const value = JSON.parse(detail ?? 'null') as unknown
    return typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown> | null) : null
  } catch {
    return null
  }
}

export const toAuditEvent = (r: AuditRow): AuditEvent => ({
  id: r.id,
  occurredAt: r.occurred_at,
  actorName: r.actor_name,
  action: r.action,
  targetName: r.target_name,
  result: r.result,
  detail: readDetail(r.detail)
})

/** Eventos del más reciente al más antiguo, paginados por id (`next` = último id de la página). */
export function listAudit(db: DatabaseSync, options: { before?: string; limit?: number } = {}): { events: AuditEvent[]; next: string | null } {
  const limit = Math.min(Math.max(Math.trunc(options.limit ?? 50), 1), AUDIT_PAGE_MAX)
  const rows = (
    options.before
      ? db
          .prepare(
            `SELECT id, occurred_at, actor_name, action, target_name, result, detail FROM audit_events
             WHERE (occurred_at, id) < (SELECT occurred_at, id FROM audit_events WHERE id = ?)
             ORDER BY occurred_at DESC, id DESC LIMIT ?`
          )
          .all(options.before, limit + 1)
      : db
          .prepare('SELECT id, occurred_at, actor_name, action, target_name, result, detail FROM audit_events ORDER BY occurred_at DESC, id DESC LIMIT ?')
          .all(limit + 1)
  ) as unknown as AuditRow[]
  const page = rows.slice(0, limit)
  return {
    events: page.map(toAuditEvent),
    next: rows.length > limit ? page.at(-1)!.id : null
  }
}
