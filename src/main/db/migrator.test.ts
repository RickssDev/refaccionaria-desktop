import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { checksum, migrate, parseMigrations, bundledMigrations, type Migration } from './migrator'
import { startDatabase } from './startup'
import type { Logger } from '../logging/logger'

const fixture = resolve(import.meta.dirname, '../../../test/fixtures/schema-1.sqlite')
const silent: Logger = { level: 'error', debug() {}, info() {}, warn() {}, error() {} }

let dir: string
// En Windows un archivo abierto no se puede borrar: se cierran todas las bases al terminar cada test.
const opened: DatabaseSync[] = []
const open = (file: string, options?: ConstructorParameters<typeof DatabaseSync>[1]) => {
  const db = options ? new DatabaseSync(file, options) : new DatabaseSync(file)
  opened.push(db)
  return db
}
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'refaccionaria-db-'))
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

const backupsDir = () => join(dir, 'backups')
const backups = () => (existsSync(backupsDir()) ? readdirSync(backupsDir()) : [])
const rows = (db: DatabaseSync, sql: string) => db.prepare(sql).all().map((r) => ({ ...r }))
// El mecanismo se prueba con la 0001 real y migraciones de prueba a partir de la versión 2;
// la 0002 real se prueba en migrations.test.ts.
const v1 = () => bundledMigrations().filter((m) => m.version === 1)
const pending: Migration = { version: 2, name: 'prueba', sql: 'CREATE TABLE prueba (id INTEGER PRIMARY KEY) STRICT;' }

function fixtureCopy(): DatabaseSync {
  const file = join(dir, 'refaccionaria.sqlite')
  copyFileSync(fixture, file)
  return open(file)
}

describe('parseMigrations', () => {
  it('ordena por versión y toma el nombre del archivo', () => {
    const list = parseMigrations({ '/migrations/0002-b.sql': 'B', '/migrations/0001-inicial.sql': 'A' })
    expect(list.map((m) => [m.version, m.name, m.sql])).toEqual([
      [1, 'inicial', 'A'],
      [2, 'b', 'B']
    ])
  })

  it('rechaza nombres que no siguen NNNN-nombre.sql y versiones repetidas', () => {
    expect(() => parseMigrations({ '/migrations/inicial.sql': 'A' })).toThrow()
    expect(() => parseMigrations({ '/migrations/0001-a.sql': 'A', '/migrations/0001-b.sql': 'B' })).toThrow()
  })

  it('incluye en el bundle las migraciones de migrations/', () => {
    expect(bundledMigrations().map((m) => m.version)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })
})

describe('migrate (P8)', () => {
  it('sobre una base vacía aplica todo, registra checksums y no respalda (no hay datos)', async () => {
    const db = open(join(dir, 'nueva.sqlite'))
    const result = await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })
    expect(result).toMatchObject({ status: 'ok', schemaVersion: 7, applied: [1, 2, 3, 4, 5, 6, 7] })
    const [m1, m2, m3, m4, m5, m6, m7] = bundledMigrations()
    expect(rows(db, 'SELECT version, name, checksum FROM schema_migrations')).toEqual([
      { version: 1, name: 'inicial', checksum: checksum(m1!.sql) },
      { version: 2, name: 'usuarios-y-bitacora', checksum: checksum(m2!.sql) },
      { version: 3, name: 'catalogo', checksum: checksum(m3!.sql) },
      { version: 4, name: 'existencias', checksum: checksum(m4!.sql) },
      { version: 5, name: 'ventas', checksum: checksum(m5!.sql) },
      { version: 6, name: 'devoluciones', checksum: checksum(m6!.sql) },
      { version: 7, name: 'cuentas', checksum: checksum(m7!.sql) }
    ])
    expect(backups()).toEqual([])
    db.close()
  })

  it('sin migraciones pendientes no hace nada ni respalda', async () => {
    const db = fixtureCopy()
    const result = await migrate(db, v1(), { backupsDir: backupsDir() })
    expect(result).toEqual({ status: 'ok', schemaVersion: 1, applied: [] })
    expect(backups()).toEqual([])
    db.close()
  })

  it('con la base de la versión anterior respalda antes de migrar y conserva los datos (CA4)', async () => {
    const db = fixtureCopy()
    const before = rows(db, 'SELECT key, value FROM app_meta ORDER BY key')
    expect(before.length).toBeGreaterThan(0)
    const result = await migrate(db, [...v1(), pending], { backupsDir: backupsDir(), now: new Date(2026, 11, 4, 10, 0, 0) })
    expect(result).toMatchObject({ status: 'ok', schemaVersion: 2, applied: [2] })
    expect(backups()).toEqual(['refaccionaria-20261204-100000-esquema-1.sqlite'])
    const copy = open(join(backupsDir(), backups()[0]!))
    // La copia lleva además su fecha y su tipo (005).
    expect(rows(copy, 'SELECT key, value FROM app_meta ORDER BY key')).toEqual([{ key: 'backup_created_at', value: String(new Date(2026, 11, 4, 10).getTime()) }, { key: 'backup_kind', value: 'update' }, ...before])
    expect(rows(copy, 'SELECT MAX(version) AS v FROM schema_migrations')).toEqual([{ v: 1 }])
    copy.close()
    expect(rows(db, 'SELECT key, value FROM app_meta ORDER BY key')).toEqual(before)
    db.close()
  })

  it('si una migración falla a medio camino revierte todo lo suyo (CA5, TM9)', async () => {
    const db = fixtureCopy()
    const broken: Migration = { version: 2, name: 'rota', sql: 'CREATE TABLE a (x INTEGER); INSERT INTO app_meta (key, value) VALUES (\'k\', \'v\'); SELECT * FROM tabla_que_no_existe;' }
    const result = await migrate(db, [...v1(), broken], { backupsDir: backupsDir() })
    expect(result).toMatchObject({ status: 'failed', reason: 'sql', version: 2, schemaVersion: 1 })
    expect(rows(db, "SELECT name FROM sqlite_master WHERE name = 'a'")).toEqual([])
    expect(rows(db, "SELECT key FROM app_meta WHERE key = 'k'")).toEqual([])
    expect(rows(db, 'SELECT MAX(version) AS v FROM schema_migrations')).toEqual([{ v: 1 }])
    expect(backups()).toHaveLength(1)
    db.close()
  })

  it('con varias pendientes, si falla la segunda tampoco queda la primera (CA5, TM9)', async () => {
    const db = fixtureCopy()
    const broken: Migration = { version: 3, name: 'rota', sql: 'SELECT * FROM tabla_que_no_existe;' }
    const result = await migrate(db, [...v1(), pending, broken], { backupsDir: backupsDir() })
    expect(result).toMatchObject({ status: 'failed', reason: 'sql', version: 3, schemaVersion: 1 })
    expect(rows(db, "SELECT name FROM sqlite_master WHERE name = 'prueba'")).toEqual([])
    expect(rows(db, 'SELECT MAX(version) AS v FROM schema_migrations')).toEqual([{ v: 1 }])
    expect(backups()).toHaveLength(1)
    db.close()
  })

  it('si una migración ya aplicada cambió, no aplica nada ni toca la base (CA5, TM9)', async () => {
    const db = fixtureCopy()
    const [m1] = bundledMigrations()
    const edited: Migration = { ...m1!, sql: `${m1!.sql}\n-- editada` }
    const result = await migrate(db, [edited, pending], { backupsDir: backupsDir() })
    expect(result).toMatchObject({ status: 'failed', reason: 'checksum', version: 1, schemaVersion: 1 })
    expect(rows(db, "SELECT name FROM sqlite_master WHERE name = 'prueba'")).toEqual([])
    expect(backups()).toEqual([])
    db.close()
  })
})

describe('startDatabase', () => {
  it('crea la base en <userData>/data con las migraciones y queda lista (CA3)', async () => {
    const { status, close } = await startDatabase({ userDataDir: dir, version: '0.1.0', logger: silent })
    close()
    expect(status).toEqual({ version: '0.1.0', schemaVersion: 7, state: 'ready' })
    expect(existsSync(join(dir, 'data', 'refaccionaria.sqlite'))).toBe(true)
  })

  it('con una migración editada queda en migration-failed e indica la carpeta de respaldos (CA5)', async () => {
    const first = await startDatabase({ userDataDir: dir, version: '0.1.0', logger: silent })
    first.close()
    const [m1] = bundledMigrations()
    const { status, close } = await startDatabase({
      userDataDir: dir,
      version: '0.1.0',
      logger: silent,
      migrations: [{ ...m1!, sql: `${m1!.sql} ` }]
    })
    close()
    expect(status).toEqual({ version: '0.1.0', schemaVersion: 7, state: 'migration-failed', backupDir: join(dir, 'backups') })
  })

  it('si el respaldo no se puede crear no indica carpeta de respaldos (CA5)', async () => {
    const first = await startDatabase({ userDataDir: dir, version: '0.1.0', logger: silent })
    first.close()
    // Un archivo llamado `backups` impide crear la carpeta de respaldos.
    writeFileSync(join(dir, 'backups'), '')
    const [m1] = bundledMigrations()
    const { status, close } = await startDatabase({
      userDataDir: dir,
      version: '0.1.0',
      logger: silent,
      migrations: [{ ...m1!, sql: `${m1!.sql} ` }]
    })
    close()
    expect(status).toEqual({ version: '0.1.0', schemaVersion: 7, state: 'migration-failed' })
  })

  it('el fixture de la versión anterior coincide con la migración 0001 vigente', () => {
    const db = open(fixture, { readOnly: true })
    const [m1] = bundledMigrations()
    expect(rows(db, 'SELECT checksum FROM schema_migrations WHERE version = 1')).toEqual([{ checksum: checksum(m1!.sql) }])
    expect(readFileSync(fixture).byteLength).toBeGreaterThan(0)
    db.close()
  })
})

describe('migrar una copia preparada (005 CA9)', () => {
  it('sin carpeta de respaldos migra y no crea ningún archivo', async () => {
    const db = fixtureCopy()
    const before = readdirSync(dir)
    const result = await migrate(db, bundledMigrations())
    expect(result).toEqual({ status: 'ok', schemaVersion: 7, applied: [2, 3, 4, 5, 6, 7] })
    expect(readdirSync(dir)).toEqual(before)
  })
})
