import type { DatabaseSync } from 'node:sqlite'
import { rolesFor } from '@shared/access/policy'
import { AuditListInput, AuditPage } from '@shared/schemas/audit'
import { listAudit } from '../../audit/audit-log'
import { defineChannel } from '../registry'

/** Canal `audit:list` (CA14): solo administradores, de lo más reciente a lo más antiguo. */
export function createAuditChannels(deps: { db: DatabaseSync }) {
  return [
    defineChannel({
      name: 'audit:list',
      access: rolesFor('audit.read'),
      input: AuditListInput,
      handler: (input) => AuditPage.parse(listAudit(deps.db, input))
    })
  ]
}
