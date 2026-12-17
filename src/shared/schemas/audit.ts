import { z } from 'zod'
import { Id } from './users'

export const AUDIT_PAGE_MAX = 100
export const AuditListInput = z.object({ before: Id.optional(), limit: z.number().int().min(1).max(AUDIT_PAGE_MAX).optional() }).strict()

/** Evento visible para el admin: sin ids de perfil ni operation_id. */
export const AuditEvent = z.object({
  id: z.string(),
  occurredAt: z.number().int(),
  actorName: z.string(),
  action: z.string(),
  targetName: z.string().nullable(),
  result: z.enum(['ok', 'rechazado']),
  detail: z.record(z.string(), z.unknown()).nullable()
})
export type AuditEvent = z.infer<typeof AuditEvent>
export const AuditPage = z.object({ events: z.array(AuditEvent), next: z.string().nullable() })
export type AuditPage = z.infer<typeof AuditPage>
