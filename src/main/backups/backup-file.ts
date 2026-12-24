import { closeSync, openSync, readSync, rmSync, statSync } from 'node:fs'
import { copyFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { AuditEvent } from '@shared/schemas/audit'
import { Id } from '@shared/schemas/users'
import type { RejectReason } from '@shared/schemas/backups'
import { toAuditEvent, type AuditRow } from '../audit/audit-log'
import { localTime, parseBackupName, type CopyKind } from '../db/backup'
import { checksum, createMigrationsTable, migrate, type Migration } from '../db/migrator'

/** Copia aparte del archivo elegido, dentro de `data/`: el original nunca se abre como base. */
export const PREPARED_FILE = 'restaurar.tmp'
export const MAX_BYTES = 2 * 1024 ** 3

export interface PreparedBackup {
  at: number
  kind: CopyKind | 'other'
  /** Quién hizo la copia en USB, si lo dice. */
  by: string | null
  brings: { products: number; users: number }
}
export type PrepareResult = ({ status: 'ready' } & PreparedBackup) | { status: 'rejected'; reason: RejectReason; backupAt?: number }

export interface PrepareOptions {
  source: string
  dataDir: string
  /** Base actual: su tamaño y su bitácora. */
  db: DatabaseSync
  migrations: Migration[]
  freeBytes: (dir: string) => number
}

class Rejected extends Error {
  constructor(readonly reason: RejectReason) {
    super(reason)
  }
}

export function cleanPrepared(dataDir: string): void {
  for (const side of ['', '-journal', '-wal', '-shm']) rmSync(join(dataDir, PREPARED_FILE + side), { force: true })
}

export function databaseBytes(db: DatabaseSync): number {
  const { page_count } = db.prepare('PRAGMA page_count').get() as { page_count: number }
  const { page_size } = db.prepare('PRAGMA page_size').get() as { page_size: number }
  return page_count * page_size
}

const USB_NAME = /^Refaccionaria (\d{4})-(\d\d)-(\d\d) (\d\d)(\d\d)(\d\d)(?: \(\d+\))?\.sqlite/
const KINDS: readonly string[] = ['daily', 'update', 'before-restore', 'support', 'usb'] satisfies CopyKind[]

function fromName(name: string): { at: number; kind: CopyKind } | null {
  const usb = USB_NAME.exec(name)
  const at = usb ? localTime(usb.slice(1, 7).map(Number)) : null
  return at !== null ? { at, kind: 'usb' } : parseBackupName(name)
}

interface SchemaRow {
  type: string
  name: string
  tbl_name: string
  sql: string | null
}
const schemaOf = (db: DatabaseSync) => db.prepare('SELECT type, name, tbl_name, sql FROM sqlite_schema').all() as unknown as SchemaRow[]
const TOKENS = /'(?:[^']|'')*'|"(?:[^"]|"")*"|`[^`]*`|\[[^\]]*\]|--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|[ \t\n\f\r]+|[(),;]|[\s\S]/g
/**
 * El mismo SQL con otros espacios o comentarios es la misma estructura (`ALTER TABLE` los cambia).
 * Los comentarios se quitan como los lee SQLite, antes de juntar líneas: si no, mover un salto de
 * línea escondería lo que sigue dentro de un comentario. Los textos y nombres quedan tal cual.
 */
function sameSql(sql: string): string {
  let out = ''
  let gap = false
  /** Junto a un signo, el espacio no cuenta. */
  let afterMark = true
  for (const [token] of sql.matchAll(TOKENS)) {
    if (/^(?:[ \t\n\f\r]|--|\/\*)/.test(token)) {
      gap = true
      continue
    }
    const mark = /^[(),;]$/.test(token)
    if (gap && !mark && !afterMark) out += ' '
    gap = false
    afterMark = mark
    out += token
  }
  return out
}
/** Muy por encima de lo que escriben las migraciones; más que eso solo haría lenta la comparación (TM6). */
const MAX_SQL = 10_000
/** SQLite deja de leer en un byte NUL, así que lo que sigue engañaría a quien lo compare completo. */
const isReadable = ({ sql }: SchemaRow) => sql === null || (sql.length <= MAX_SQL && !sql.includes('\0'))
const normalize = (row: SchemaRow) => [row.type, row.name, row.tbl_name, sameSql(row.sql ?? '')].join('\n')

/** Estructura que dejan las migraciones hasta `version` en una base nueva. */
function expectedSchema(migrations: Migration[], version: number): string[] {
  const db = new DatabaseSync(':memory:')
  try {
    createMigrationsTable(db)
    for (const m of migrations) if (m.version <= version) db.exec(m.sql)
    return schemaOf(db).map(normalize).sort()
  } finally {
    db.close()
  }
}

function firstBytes(file: string): string {
  const fd = openSync(file, 'r')
  try {
    const head = Buffer.alloc(16)
    readSync(fd, head, 0, 16, 0)
    return head.toString('latin1')
  } finally {
    closeSync(fd)
  }
}

/** Fecha, tipo y persona que la app escribió dentro de la copia; lo que no tenga formato se ignora. */
function markOf(db: DatabaseSync): { at: number | null; kind: CopyKind | null; by: string | null } {
  const get = (key: string) => (db.prepare('SELECT value FROM app_meta WHERE key = ?').get(key) as { value: string } | undefined)?.value
  const at = get('backup_created_at')
  const kind = get('backup_kind')
  return {
    at: at !== undefined && /^\d{1,15}$/.test(at) ? Number(at) : null,
    kind: kind !== undefined && KINDS.includes(kind) ? (kind as CopyKind) : null,
    by: get('backup_by')?.slice(0, 40) ?? null
  }
}

const MAX_DATE = 8.64e15
/**
 * Un evento que la app no podría mostrar, o con el identificador de uno actual y otro contenido,
 * solo existe si alguien lo cambió. La bitácora no se puede corregir después: no debe entrar.
 */
function hasForgedEvent(prepared: DatabaseSync, current: DatabaseSync): boolean {
  const find = current.prepare('SELECT * FROM audit_events WHERE id = ?')
  for (const event of prepared.prepare('SELECT * FROM audit_events').iterate()) {
    const shown = toAuditEvent(event as unknown as AuditRow)
    if (!Id.safeParse(shown.id).success || !AuditEvent.safeParse(shown).success || Math.abs(shown.occurredAt) > MAX_DATE || (shown.detail === null && event.detail !== null)) return true
    const mine = find.get(event.id as string)
    if (mine && JSON.stringify(mine) !== JSON.stringify(event)) return true
  }
  return false
}

const count = (db: DatabaseSync, table: 'products' | 'users') =>
  (db.prepare(table === 'products' ? 'SELECT COUNT(*) AS n FROM products' : 'SELECT COUNT(*) AS n FROM users').get() as { n: number }).n

export const contents = (db: DatabaseSync) => ({ products: count(db, 'products'), users: count(db, 'users') })

/**
 * Copia el archivo elegido a `data/restaurar.tmp`, lo valida, lo migra y dice qué trae (005 CA7,
 * CA9, CA12). Hasta comparar la estructura con la de las migraciones solo se leen el catálogo de
 * SQLite y tablas cuyo SQL es exactamente el del programa: ninguna vista, trigger, índice ni
 * `CHECK` del archivo se evalúa antes (TM4). Si se rechaza no queda nada.
 */
export async function prepareBackup(options: PrepareOptions): Promise<PrepareResult> {
  const { source, dataDir, migrations } = options
  const target = join(dataDir, PREPARED_FILE)
  const named = fromName(basename(source))
  let backupAt = named?.at
  let db: DatabaseSync | undefined

  const inspect = async (): Promise<PreparedBackup> => {
    try {
      cleanPrepared(dataDir)
      const info = statSync(source)
      if (!info.isFile()) throw new Rejected('unreadable')
      if (info.size > MAX_BYTES) throw new Rejected('too-big')
      if (firstBytes(source) !== 'SQLite format 3\0') throw new Rejected('not-backup')
      if (options.freeBytes(dataDir) < 2.2 * info.size + 3.3 * databaseBytes(options.db)) throw new Rejected('no-space')
      await copyFile(source, target)
    } catch (error) {
      if (error instanceof Rejected) throw error
      throw new Rejected((error as { code?: string }).code === 'ENOSPC' ? 'no-space' : 'unreadable')
    }
    if (statSync(target).size > MAX_BYTES) throw new Rejected('too-big')

    db = new DatabaseSync(target, { allowExtension: false, enableForeignKeyConstraints: true })
    db.exec('PRAGMA trusted_schema = OFF')
    const schema = schemaOf(db)
    if (!schema.some((r) => r.name === 'schema_migrations')) throw new Rejected('not-backup')
    if (!schema.every(isReadable)) throw new Rejected('altered')
    const latest = migrations.at(-1)!.version
    const program = new Set(expectedSchema(migrations, latest))
    const isProgramTable = (name: string) => schema.some((r) => r.type === 'table' && r.name === name && program.has(normalize(r)))
    if (!isProgramTable('schema_migrations')) throw new Rejected('altered')
    if (isProgramTable('app_meta')) backupAt = markOf(db).at ?? backupAt

    const applied = db.prepare('SELECT version, checksum FROM schema_migrations ORDER BY version').all() as unknown as { version: number; checksum: string }[]
    const version = applied.at(-1)?.version ?? 0
    if (version === 0) throw new Rejected('not-backup')
    if (version > latest) throw new Rejected('newer')
    if (JSON.stringify(schema.map(normalize).sort()) !== JSON.stringify(expectedSchema(migrations, version))) throw new Rejected('altered')
    const known = migrations.filter((m) => m.version <= version)
    if (known.length !== applied.length || known.some((m, i) => m.version !== applied[i]!.version || checksum(m.sql) !== applied[i]!.checksum)) throw new Rejected('altered')

    const integrity = db.prepare('PRAGMA integrity_check').get() as { integrity_check: string } | undefined
    if (integrity?.integrity_check !== 'ok' || db.prepare('PRAGMA foreign_key_check').get()) throw new Rejected('damaged')
    db.exec('PRAGMA journal_mode = DELETE')
    if ((await migrate(db, migrations)).status !== 'ok') throw new Rejected('damaged')

    if (!db.prepare("SELECT 1 FROM users WHERE role = 'admin' AND active = 1").get()) throw new Rejected('no-admin')
    if (hasForgedEvent(db, options.db)) throw new Rejected('altered')
    const mark = markOf(db)
    const lastEvent = (db.prepare('SELECT MAX(occurred_at) AS at FROM audit_events').get() as { at: number | null }).at
    const at = mark.at ?? named?.at ?? lastEvent ?? Math.round(statSync(source).mtimeMs)
    backupAt = at
    return { at, kind: mark.kind ?? named?.kind ?? 'other', by: mark.by, brings: contents(db) }
  }

  const close = () => {
    try {
      db?.close()
    } catch {
      // ya estaba cerrada
    }
  }
  try {
    const prepared = await inspect()
    close()
    return { status: 'ready', ...prepared }
  } catch (error) {
    close()
    try {
      cleanPrepared(dataDir)
    } catch {
      // Windows lo tiene ocupado: se borra al abrir otro, al salir o al abrir el programa.
    }
    const { errcode } = error as { errcode?: number }
    const reason = error instanceof Rejected ? error.reason : errcode === 26 ? 'not-backup' : errcode === 13 ? 'no-space' : 'damaged'
    return { status: 'rejected', reason, ...(backupAt === undefined ? {} : { backupAt }) }
  }
}
