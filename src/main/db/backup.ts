import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { backup, type DatabaseSync } from 'node:sqlite'

const pad = (n: number) => String(n).padStart(2, '0')

/** `refaccionaria-AAAAMMDD-HHmmss-esquema-N.sqlite` (hora local). */
export function backupFileName(schemaVersion: number, now: Date): string {
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  return `refaccionaria-${date}-${time}-esquema-${schemaVersion}.sqlite`
}

/** Copia en caliente la base a `backupsDir` y devuelve la ruta del respaldo (P7). */
export async function backupDatabase(db: DatabaseSync, backupsDir: string, schemaVersion: number, now = new Date()): Promise<string> {
  mkdirSync(backupsDir, { recursive: true })
  const file = join(backupsDir, backupFileName(schemaVersion, now))
  await backup(db, file)
  return file
}
