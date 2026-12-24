import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'
import type { BackupKind } from '@shared/schemas/backups'

/** Los de la carpeta de la app son los del contrato (005 CA3); `update` es el que hace el migrador. */
export type CopyKind = BackupKind | 'usb'
export interface BackupItem {
  file: string
  at: number
  kind: BackupKind
  bytes: number
}

export const DAILY_KEEP = 30
export const PARTIAL = '.parcial'
const SUFFIX: Record<BackupKind, string> = { daily: '-diario', update: '', 'before-restore': '-antes-de-restaurar', support: '-antes-de-soporte' }
const NAME = /^refaccionaria-(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)-esquema-\d{1,6}(|-diario|-antes-de-restaurar|-antes-de-soporte)\.sqlite$/

const pad = (n: number) => String(n).padStart(2, '0')

/** `refaccionaria-AAAAMMDD-HHmmss-esquema-N[-tipo].sqlite` (hora local). */
export function backupFileName(schemaVersion: number, now: Date, kind: BackupKind = 'update'): string {
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  return `refaccionaria-${date}-${time}-esquema-${schemaVersion}${SUFFIX[kind]}.sqlite`
}

/** Fecha local en milisegundos, o `null` si no existe (30 de febrero, 25 horas). */
export function localTime(parts: readonly number[]): number | null {
  const [y, mo, d, h, mi, s] = parts as [number, number, number, number, number, number]
  const date = new Date(y, mo - 1, d, h, mi, s)
  const same = date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d && h < 24 && mi < 60 && s < 60
  return same ? date.getTime() : null
}

/** Tipo y fecha de un nombre exacto de la app; cualquier otro (o una ruta) es `null`. */
export function parseBackupName(name: string): { kind: BackupKind; at: number } | null {
  const match = NAME.exec(name)
  if (!match) return null
  const at = localTime(match.slice(1, 7).map(Number))
  const kind = (Object.keys(SUFFIX) as BackupKind[]).find((k) => SUFFIX[k] === match[7])
  return at === null || !kind ? null : { kind, at }
}

/** Respaldos de la carpeta, del más reciente al más antiguo. */
export function listBackups(dir: string): BackupItem[] {
  if (!existsSync(dir)) return []
  const items = readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const parsed = entry.isFile() ? parseBackupName(entry.name) : null
    if (!parsed) return []
    try {
      return [{ file: entry.name, ...parsed, bytes: statSync(join(dir, entry.name)).size }]
    } catch {
      return [] // se borró mientras se leía la carpeta
    }
  })
  return items.sort((a, b) => b.at - a.at || (a.file < b.file ? 1 : -1))
}

function syncToDisk(file: string): void {
  const fd = openSync(file, 'r+')
  try {
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
}

/** Relee la copia desde el disco (005 CA1, CA4). */
function isSound(file: string): boolean {
  const copy = new DatabaseSync(file, { readOnly: true })
  try {
    const row = copy.prepare('PRAGMA integrity_check').get() as { integrity_check: string } | undefined
    return row?.integrity_check === 'ok'
  } finally {
    copy.close()
  }
}

/** Marca la copia con su fecha, tipo y persona, y la deja en un solo archivo (sin WAL). */
function stamp(file: string, mark: { at: number; kind: CopyKind; by?: string }): void {
  const copy = new DatabaseSync(file)
  try {
    copy.exec('PRAGMA journal_mode = DELETE')
    if (!copy.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'app_meta'").get()) return
    const set = copy.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    set.run('backup_created_at', String(mark.at))
    set.run('backup_kind', mark.kind)
    if (mark.by !== undefined) set.run('backup_by', mark.by)
  } finally {
    copy.close()
  }
}

function removeWithSides(file: string): void {
  for (const side of ['', '-journal', '-wal', '-shm']) {
    try {
      rmSync(file + side, { force: true })
    } catch {
      // la USB ya no está: no hay nada que borrar
    }
  }
}

/**
 * Copia en caliente la base a `target`: provisional → marcada → vaciada a disco → releída →
 * nombre final. Si algo falla no queda ningún archivo con el nombre final (005 CA1, CA4, CA5) y
 * nunca reemplaza uno que ya existe.
 */
export async function createCopy(
  db: DatabaseSync,
  target: string,
  mark: { at: number; kind: CopyKind; by?: string },
  options: { check?: (file: string) => boolean } = {}
): Promise<void> {
  if (existsSync(target)) throw Object.assign(new Error('Ya existe un archivo con ese nombre'), { code: 'EEXIST' })
  const partial = target + PARTIAL
  removeWithSides(partial)
  try {
    await backup(db, partial)
    stamp(partial, mark)
    syncToDisk(partial)
    if (!(options.check ?? isSound)(partial)) throw new Error('La copia no pasó la comprobación')
    renameSync(partial, target)
  } catch (error) {
    removeWithSides(partial)
    throw error
  }
}

/** Copia en caliente la base a `backupsDir` y devuelve la ruta del respaldo (P7). */
export async function backupDatabase(
  db: DatabaseSync,
  backupsDir: string,
  schemaVersion: number,
  now = new Date(),
  kind: BackupKind = 'update',
  copy: typeof createCopy = createCopy
): Promise<string> {
  mkdirSync(backupsDir, { recursive: true })
  let at = now
  // Dos respaldos del mismo tipo en el mismo segundo: el segundo toma el siguiente libre.
  while (existsSync(join(backupsDir, backupFileName(schemaVersion, at, kind)))) at = new Date(at.getTime() + 1000)
  const file = join(backupsDir, backupFileName(schemaVersion, at, kind))
  await copy(db, file, { at: at.getTime(), kind })
  return file
}

/**
 * Borra los diarios que pasan de 30; los demás tipos nunca se borran solos (005 CA1). `made`, el
 * recién hecho, se conserva siempre: con el reloj atrasado parecería el más viejo.
 */
export function rotateDaily(dir: string, made?: string): string[] {
  const extra = listBackups(dir)
    .filter((b) => b.kind === 'daily' && b.file !== made)
    .slice(made === undefined ? DAILY_KEEP : DAILY_KEEP - 1)
    .map((b) => b.file)
  for (const file of extra) rmSync(join(dir, file), { force: true })
  return extra
}

/** Quita las copias provisionales que dejó un corte de luz. */
export function cleanPartials(dir: string): void {
  if (!existsSync(dir)) return
  for (const name of readdirSync(dir)) {
    const cut = name.indexOf(PARTIAL)
    if (cut > 0 && parseBackupName(name.slice(0, cut)) && /^\.parcial(-journal|-wal|-shm)?$/.test(name.slice(cut))) rmSync(join(dir, name), { force: true })
  }
}
