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
  /** La base abierta, solo con `state: 'ready'`. */
  db?: DatabaseSync
}

export const dataFile = (userDataDir: string) => join(userDataDir, 'data', 'refaccionaria.sqlite')
export const backupsDir = (userDataDir: string) => join(userDataDir, 'backups')

/**
 * Abre `<userData>/data/refaccionaria.sqlite`, respalda si hace falta y migra (CA3–CA5).
 * Si algo falla, la base queda como estaba, se intenta garantizar un respaldo y el estado es
 * `migration-failed`; `backupDir` solo se indica si el respaldo existe de verdad.
 */
export async function startDatabase(options: {
  userDataDir: string
  version: string
  logger: Logger
  migrations?: Migration[]
}): Promise<StartupResult> {
  const { logger, version } = options
  const backups = backupsDir(options.userDataDir)
  const failed = (schemaVersion: number, backedUp: boolean): AppStatus => ({
    version,
    schemaVersion,
    state: 'migration-failed',
    ...(backedUp ? { backupDir: backups } : {})
  })

  let db: DatabaseSync
  try {
    db = openDatabase(dataFile(options.userDataDir))
  } catch (error) {
    logger.error('db.open.failed', { context: { reason: error instanceof Error ? error.name : 'desconocido' } })
    return { status: failed(0, false), close: () => undefined }
  }
  const close = () => db.close()

  /** Respaldo de emergencia: la pantalla solo promete un respaldo si este (o el del migrador) existe. */
  const emergencyBackup = async (schemaVersion: number): Promise<boolean> => {
    if (schemaVersion <= 0) return false
    try {
      const file = await backupDatabase(db, backups, schemaVersion)
      logger.info('db.backup.created', { context: { schemaVersion, file: basename(file) } })
      return true
    } catch (error) {
      logger.error('db.backup.failed', { context: { error: error instanceof Error ? error.name : 'desconocido' } })
      return false
    }
  }

  let result: MigrationResult
  try {
    result = await migrate(db, options.migrations ?? bundledMigrations(), { backupsDir: backups })
  } catch (error) {
    logger.error('db.migration.failed', { context: { reason: 'excepción', error: error instanceof Error ? error.name : 'desconocido' } })
    const schemaVersion = currentSchemaVersion(db)
    return { status: failed(schemaVersion, await emergencyBackup(schemaVersion)), close }
  }

  if (result.backupFile) logger.info('db.backup.created', { context: { schemaVersion: result.schemaVersion, file: basename(result.backupFile) } })

  if (result.status === 'failed') {
    logger.error('db.migration.failed', { context: { version: result.version, reason: result.reason } })
    const backedUp = result.backupFile ? true : await emergencyBackup(result.schemaVersion)
    return { status: failed(result.schemaVersion, backedUp), close }
  }

  const names = new Map((options.migrations ?? bundledMigrations()).map((m) => [m.version, m.name]))
  for (const applied of result.applied) logger.info('db.migration.applied', { context: { version: applied, name: names.get(applied) } })
  return { status: { version, schemaVersion: result.schemaVersion, state: 'ready' }, close, db }
}

/** Versión de esquema registrada, o 0 si no se puede leer. */
function currentSchemaVersion(db: DatabaseSync): number {
  try {
    const row = db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get() as { v: number | null } | undefined
    return row?.v ?? 0
  } catch {
    return 0
  }
}
