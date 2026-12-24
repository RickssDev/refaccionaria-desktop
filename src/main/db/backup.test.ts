import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { backupDatabase, backupFileName, cleanPartials, createCopy, listBackups, parseBackupName, rotateDaily } from './backup'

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

const AT = new Date(2026, 11, 4, 9, 5, 7)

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

describe('tipos y lista de respaldos (005 CA3)', () => {
  it('cada tipo lleva su nombre y se reconoce al leerlo', () => {
    expect(backupFileName(4, AT, 'daily')).toBe('refaccionaria-20261204-090507-esquema-4-diario.sqlite')
    expect(backupFileName(4, AT, 'before-restore')).toBe('refaccionaria-20261204-090507-esquema-4-antes-de-restaurar.sqlite')
    expect(backupFileName(4, AT, 'support')).toBe('refaccionaria-20261204-090507-esquema-4-antes-de-soporte.sqlite')
    for (const kind of ['daily', 'update', 'before-restore', 'support'] as const) expect(parseBackupName(backupFileName(12, AT, kind))).toEqual({ kind, at: AT.getTime() })
  })

  it('rechaza nombres con otro formato, fechas imposibles y rutas', () => {
    for (const name of [
      'refaccionaria-20261204-090507-esquema-4-diario.sqlite.parcial',
      'refaccionaria-20261304-090507-esquema-4-diario.sqlite',
      'refaccionaria-20260230-090507-esquema-4.sqlite',
      'refaccionaria-20261204-250507-esquema-4.sqlite',
      'refaccionaria-20261204-090507-esquema-4-otro.sqlite',
      '../refaccionaria-20261204-090507-esquema-4.sqlite',
      'copia.sqlite',
      ''
    ])
      expect(parseBackupName(name), name).toBeNull()
  })

  it('lista del más reciente al más antiguo, con los de versiones anteriores, e ignora lo demás', () => {
    expect(listBackups(join(dir, 'no-existe'))).toEqual([])
    const backups = join(dir, 'backups')
    mkdirSync(backups)
    const old = 'refaccionaria-20261201-080000-esquema-3.sqlite'
    const daily = backupFileName(4, AT, 'daily')
    writeFileSync(join(backups, old), 'abc')
    writeFileSync(join(backups, daily), 'abcde')
    writeFileSync(join(backups, daily + '.parcial'), 'x')
    writeFileSync(join(backups, 'foto.jpg'), 'x')
    mkdirSync(join(backups, backupFileName(4, new Date(2026, 11, 5), 'daily')))
    expect(listBackups(backups)).toEqual([
      { file: daily, at: AT.getTime(), kind: 'daily', bytes: 5 },
      { file: old, at: new Date(2026, 11, 1, 8).getTime(), kind: 'update', bytes: 3 }
    ])
  })
})

describe('copia provisional, comprobada y definitiva (005 CA1, CA2)', () => {
  const source = () => {
    const db = open(join(dir, 'base.sqlite'))
    db.exec("PRAGMA journal_mode = WAL; CREATE TABLE app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT; INSERT INTO app_meta VALUES ('install_id', 'x')")
    return db
  }

  it('deja un solo archivo, con su fecha, tipo y persona dentro, y la base de origen igual', async () => {
    const db = source()
    const target = join(dir, 'usb', 'copia.sqlite')
    mkdirSync(join(dir, 'usb'))
    await createCopy(db, target, { at: AT.getTime(), kind: 'usb', by: 'Rosa' })
    expect(readdirSync(join(dir, 'usb'))).toEqual(['copia.sqlite'])
    const copy = open(target, { readOnly: true })
    expect(Object.fromEntries(copy.prepare('SELECT key, value FROM app_meta').all().map((r) => [r.key, r.value]))).toEqual({
      install_id: 'x',
      backup_created_at: String(AT.getTime()),
      backup_kind: 'usb',
      backup_by: 'Rosa'
    })
    expect(db.prepare('SELECT COUNT(*) AS n FROM app_meta').get()).toEqual({ n: 1 })
  })

  it('nunca reemplaza un archivo que ya existe', async () => {
    const db = source()
    const target = join(dir, 'copia.sqlite')
    writeFileSync(target, 'otro')
    await expect(createCopy(db, target, { at: 1, kind: 'usb' })).rejects.toThrow()
    expect(readdirSync(dir).filter((f) => f.startsWith('copia'))).toEqual(['copia.sqlite'])
    const a = await backupDatabase(db, join(dir, 'backups'), 4, AT, 'daily')
    const b = await backupDatabase(db, join(dir, 'backups'), 4, AT, 'daily')
    expect(a).not.toBe(b)
    expect(listBackups(join(dir, 'backups'))).toHaveLength(2)
  })

  it('si la copia no se puede terminar o no pasa la comprobación, no queda archivo con nombre final', async () => {
    const db = source()
    const target = join(dir, 'copia.sqlite')
    await expect(createCopy(db, target, { at: 1, kind: 'daily' }, { check: () => false })).rejects.toThrow()
    await expect(createCopy(db, join(dir, 'sin-carpeta', 'copia.sqlite'), { at: 1, kind: 'daily' })).rejects.toThrow()
    expect(readdirSync(dir).filter((f) => f.startsWith('copia'))).toEqual([])
  })
})

describe('rotación y limpieza (005 CA1)', () => {
  it('conserva los 30 diarios más recientes y no toca los demás', () => {
    const daily = Array.from({ length: 33 }, (_, i) => backupFileName(4, new Date(2026, 10, 1 + i, 8), 'daily'))
    const others = [backupFileName(3, new Date(2026, 0, 1)), backupFileName(4, new Date(2026, 0, 2), 'before-restore'), backupFileName(4, new Date(2026, 0, 3), 'support'), 'notas.txt']
    for (const f of [...daily, ...others]) writeFileSync(join(dir, f), 'x')
    expect(rotateDaily(dir).sort()).toEqual(daily.slice(0, 3))
    expect(readdirSync(dir).sort()).toEqual([...daily.slice(3), ...others].sort())
    expect(rotateDaily(dir)).toEqual([])
  })

  it('con el reloj atrasado no borra el que se acaba de hacer (005 CA1)', () => {
    const daily = Array.from({ length: 30 }, (_, i) => backupFileName(4, new Date(2026, 10, 1 + i), 'daily'))
    const made = backupFileName(4, new Date(2020, 0, 1), 'daily')
    for (const f of [...daily, made]) writeFileSync(join(dir, f), 'x')
    expect(rotateDaily(dir, made)).toEqual([daily[0]])
    expect(readdirSync(dir).sort()).toEqual([made, ...daily.slice(1)].sort())
  })

  it('borra solo las copias provisionales de la app', () => {
    const partial = backupFileName(4, AT, 'daily') + '.parcial'
    for (const f of [partial, partial + '-journal', 'mio.parcial', backupFileName(4, AT)]) writeFileSync(join(dir, f), 'x')
    cleanPartials(dir)
    expect(existsSync(join(dir, partial))).toBe(false)
    expect(readdirSync(dir).sort()).toEqual(['mio.parcial', backupFileName(4, AT)].sort())
    expect(() => cleanPartials(join(dir, 'no-existe'))).not.toThrow()
  })
})
