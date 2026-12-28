import { rolesFor } from '@shared/access/policy'
import { Empty } from '@shared/schemas/app-status'
import {
  BackupOverview,
  CopyResult,
  DiscardInput,
  OpenBackupInput,
  OpenBackupResult,
  RestoreInput,
  RestoreResult,
  SetupOpenResult,
  SetupRestoreInput,
  SetupRestoreResult
} from '@shared/schemas/backups'
import type { BackupService } from '../../backups/backup-service'
import type { RestoreService } from '../../backups/restore-service'
import type { Logger } from '../../logging/logger'
import { defineChannel, type ChannelContext, type DeniedCall } from '../registry'

export interface BackupChannelsDeps {
  backups: BackupService
  restores: RestoreService
  /** Selectores de Windows: la ruta elegida nunca pasa por el renderer (TM5). */
  pickFolder: () => Promise<string | null>
  pickFile: () => Promise<string | null>
  logger: Logger
  onDenied: (call: DeniedCall) => void
}

const manage = rolesFor('backups.manage')

/**
 * Canales de respaldos (005). `backup:*` son del administrador; `setup:*` son públicos porque en
 * una PC nueva no hay quien entre, y el servicio los rechaza en cuanto existe un perfil (CA10, TM2).
 */
export function createBackupChannels(deps: BackupChannelsDeps) {
  const { backups, restores, pickFolder, pickFile } = deps
  const setupResult = <T extends { status: string }>(channel: string, { operationId, session }: ChannelContext, result: T): T => {
    if (result.status === 'not-allowed') {
      deps.logger.warn('access.denied', { operationId, actorId: session?.userId, context: { channel, reason: 'profiles-exist' } })
      deps.onDenied({ channel, session, operationId, reason: 'profiles-exist' })
    }
    return result
  }
  return [
    defineChannel({ name: 'backup:overview', access: manage, input: Empty, handler: () => BackupOverview.parse(backups.overview()) }),
    defineChannel({ name: 'backup:copy', access: manage, input: Empty, handler: async (_input, { operationId }) => CopyResult.parse(await backups.copyToUsb(pickFolder, { operationId })) }),
    defineChannel({
      name: 'backup:open',
      access: manage,
      input: OpenBackupInput,
      handler: async (input, { operationId }) => OpenBackupResult.parse(await restores.open(input, pickFile, { operationId }))
    }),
    defineChannel({ name: 'backup:restore', access: manage, input: RestoreInput, handler: async (input, { operationId }) => RestoreResult.parse(await restores.restore(input, { operationId })) }),
    defineChannel({
      name: 'backup:discard',
      access: manage,
      input: DiscardInput,
      handler: (input) => {
        restores.discard(input)
        return null
      }
    }),
    defineChannel({
      name: 'setup:open-backup',
      access: 'public',
      input: Empty,
      handler: async (_input, ctx) => SetupOpenResult.parse(setupResult('setup:open-backup', ctx, await restores.openOnSetup(pickFile, { operationId: ctx.operationId })))
    }),
    defineChannel({
      name: 'setup:restore',
      access: 'public',
      input: SetupRestoreInput,
      handler: async (input, ctx) => SetupRestoreResult.parse(setupResult('setup:restore', ctx, await restores.restoreOnSetup(input, { operationId: ctx.operationId })))
    })
  ]
}
