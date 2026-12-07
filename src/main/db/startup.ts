import { basename, join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { AppStatus } from '@shared/schemas/app-status'
import type { Logger } from '../logging/logger'
import { backupDatabase } from './backup'
import { openDatabase } from './connection'
import { bundledMigrations, migrate, type Migration, type MigrationResult } from './migrator'

export interface StartupResult {
  status: AppStatus
  close: () => void
}

export const dataFile = (userDataDir: string) => join(userDataDir, 'data', 'refaccionaria.sqlite')
export const backupsDir = (userDataDir: string) => join(userDataDir, 'backups')

/**
 * Abre `<userData>/data/refaccionaria.sqlite`, respalda si hace falta y migra (CA3–CA5).
 * Si algo falla, la base queda como estaba, se garantiza un respaldo y el estado es
 * `migration-failed` con la carpeta de respaldos.
 */
export async function startDatabase(options: {
  userDataDir: string
  version: string
  logger: Logger
  migrations?: Migration[]
}): Promise<StartupResult> {
  const { logger, version } = options
  const backups = backupsDir(options.userDataDir)
  const failed = (schemaVersion: number): AppStatus => ({ version, schemaVersion, state: 'migration-failed', backupDir: backups })

  let db: DatabaseSync
  try {
    db = openDatabase(dataFile(options.userDataDir))
  } catch (error) {
    logger.error('db.open.failed', { context: { reason: error instanceof Error ? error.name : 'desconocido' } })
    return { status: failed(0), close: () => undefined }
  }
  const close = () => db.close()

  let result: MigrationResult
  try {
    result = await migrate(db, options.migrations ?? bundledMigrations(), { backupsDir: backups })
  } catch (error) {
    logger.error('db.migration.failed', { context: { reason: 'excepción', error: error instanceof Error ? error.name : 'desconocido' } })
    return { status: failed(0), close }
  }

  if (result.backupFile) logger.info('db.backup.created', { context: { schemaVersion: result.schemaVersion, file: basename(result.backupFile) } })

  if (result.status === 'failed') {
    logger.error('db.migration.failed', { context: { version: result.version, reason: result.reason } })
    if (!result.backupFile && result.schemaVersion > 0) {
      // El mensaje de la pantalla promete un respaldo: si el migrador no llegó a hacerlo, se hace ahora.
      try {
        const file = await backupDatabase(db, backups, result.schemaVersion)
        logger.info('db.backup.created', { context: { schemaVersion: result.schemaVersion, file: basename(file) } })
      } catch (error) {
        logger.error('db.backup.failed', { context: { error: error instanceof Error ? error.name : 'desconocido' } })
      }
    }
    return { status: failed(result.schemaVersion), close }
  }

  const names = new Map((options.migrations ?? bundledMigrations()).map((m) => [m.version, m.name]))
  for (const applied of result.applied) logger.info('db.migration.applied', { context: { version: applied, name: names.get(applied) } })
  return { status: { version, schemaVersion: result.schemaVersion, state: 'ready' }, close }
}
