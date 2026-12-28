import { createHash } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { backupDatabase } from './backup'

export interface Migration {
  version: number
  name: string
  sql: string
}

export type MigrationResult =
  | { status: 'ok'; schemaVersion: number; applied: number[]; backupFile?: string }
  | { status: 'failed'; reason: 'checksum' | 'sql'; version: number; schemaVersion: number; backupFile?: string }

const FILE_NAME = /(?:^|[\\/])(\d{4})-([a-z0-9-]+)\.sql$/

/** Convierte `{ '/migrations/0001-inicial.sql': sql }` en migraciones ordenadas (P8). */
export function parseMigrations(files: Record<string, string>): Migration[] {
  const migrations = Object.entries(files).map(([path, sql]) => {
    const match = FILE_NAME.exec(path)
    if (!match?.[1] || !match[2]) throw new Error(`Nombre de migración inválido: ${path} (se espera NNNN-nombre.sql)`)
    return { version: Number(match[1]), name: match[2], sql }
  })
  migrations.sort((a, b) => a.version - b.version)
  migrations.forEach((m, i) => {
    if (i > 0 && migrations[i - 1]!.version === m.version) throw new Error(`Versión de migración repetida: ${m.version}`)
  })
  return migrations
}

/** SHA-256 del SQL con finales de línea normalizados (un checkout con CRLF no cambia el checksum). */
export function checksum(sql: string): string {
  return createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex')
}

/** Migraciones de `migrations/` incluidas en el bundle del main (sin archivos sueltos en la PC del cliente). */
export function bundledMigrations(): Migration[] {
  return parseMigrations(import.meta.glob<string>('/migrations/*.sql', { query: '?raw', import: 'default', eager: true }))
}

interface AppliedRow {
  version: number
  checksum: string
}

export function createMigrationsTable(db: DatabaseSync): void {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    checksum TEXT NOT NULL,
    applied_at TEXT NOT NULL
  ) STRICT`)
}

/**
 * Aplica las migraciones pendientes (P7, P8):
 * 1. verifica que las ya aplicadas no cambiaron (checksum);
 * 2. si la base ya tenía esquema, la respalda antes de tocarla (sin `backupsDir` no: es una copia
 *    preparada para restaurar, y el original sigue intacto; 005 CA9);
 * 3. aplica todas las pendientes en una sola transacción y las registra.
 * Ante cualquier fallo la base queda exactamente como estaba antes de migrar.
 */
export async function migrate(db: DatabaseSync, migrations: Migration[], options: { backupsDir?: string; now?: Date } = {}): Promise<MigrationResult> {
  createMigrationsTable(db)

  const applied = db.prepare('SELECT version, checksum FROM schema_migrations ORDER BY version').all() as unknown as AppliedRow[]
  const byVersion = new Map(migrations.map((m) => [m.version, m]))
  let schemaVersion = applied.at(-1)?.version ?? 0

  for (const row of applied) {
    const known = byVersion.get(row.version)
    if (!known || checksum(known.sql) !== row.checksum) {
      return { status: 'failed', reason: 'checksum', version: row.version, schemaVersion }
    }
  }

  const appliedVersions = new Set(applied.map((r) => r.version))
  const pending = migrations.filter((m) => !appliedVersions.has(m.version))
  if (pending.length === 0) return { status: 'ok', schemaVersion, applied: [] }
  if (pending[0]!.version < schemaVersion) {
    return { status: 'failed', reason: 'checksum', version: pending[0]!.version, schemaVersion }
  }

  const backupFile = schemaVersion > 0 && options.backupsDir !== undefined ? await backupDatabase(db, options.backupsDir, schemaVersion, options.now) : undefined
  const record = db.prepare('INSERT INTO schema_migrations (version, name, checksum, applied_at) VALUES (?, ?, ?, ?)')

  // Todas las pendientes en una sola transacción: o se aplican todas o ninguna (TM9).
  db.exec('BEGIN IMMEDIATE')
  let current: Migration | undefined
  try {
    for (const migration of pending) {
      current = migration
      db.exec(migration.sql)
      record.run(migration.version, migration.name, checksum(migration.sql), new Date().toISOString())
    }
    db.exec('COMMIT')
  } catch {
    if (db.isTransaction) db.exec('ROLLBACK')
    return { status: 'failed', reason: 'sql', version: current!.version, schemaVersion, ...(backupFile ? { backupFile } : {}) }
  }
  const done = pending.map((m) => m.version)
  schemaVersion = done.at(-1)!

  return { status: 'ok', schemaVersion, applied: done, ...(backupFile ? { backupFile } : {}) }
}
