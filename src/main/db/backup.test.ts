import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { backupDatabase, backupFileName } from './backup'

let dir: string
// En Windows un archivo abierto no se puede borrar: se cierran todas las bases al terminar cada test.
const opened: DatabaseSync[] = []
const open = (file: string, options?: ConstructorParameters<typeof DatabaseSync>[1]) => {
  const db = options ? new DatabaseSync(file, options) : new DatabaseSync(file)
  opened.push(db)
  return db
}
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'refaccionaria-bak-'))
})
afterEach(() => {
  for (const db of opened.splice(0)) {
    try {
      db.close()
    } catch {
      // ya estaba cerrada
    }
  }
  rmSync(dir, { recursive: true, force: true })
})

describe('respaldo (P7)', () => {
  it('nombra el archivo con fecha, hora y versión de esquema', () => {
    expect(backupFileName(3, new Date(2026, 11, 4, 9, 5, 7))).toBe('refaccionaria-20261204-090507-esquema-3.sqlite')
  })

  it('copia la base con sus datos a la carpeta de respaldos, creándola si no existe', async () => {
    const db = open(join(dir, 'base.sqlite'))
    db.exec('CREATE TABLE t (x INTEGER)')
    db.prepare('INSERT INTO t VALUES (?)').run(42)
    const file = await backupDatabase(db, join(dir, 'backups'), 1, new Date(2026, 0, 2, 3, 4, 5))
    expect(file).toBe(join(dir, 'backups', 'refaccionaria-20260102-030405-esquema-1.sqlite'))
    const copy = open(file)
    expect(copy.prepare('SELECT x FROM t').get()).toEqual({ x: 42 })
    copy.close()
    db.close()
  })
})
