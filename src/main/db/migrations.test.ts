import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { bundledMigrations, migrate } from './migrator'

// P8: las migraciones del bundle se aplican sobre una base vacía y sobre la base de v0.1.0.
const fixture = resolve(import.meta.dirname, '../../../test/fixtures/schema-1.sqlite')

let dir: string
const opened: DatabaseSync[] = []
const open = (file: string) => {
  const db = new DatabaseSync(file)
  opened.push(db)
  return db
}
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'refaccionaria-mig-'))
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
const names = (db: DatabaseSync, type: string) =>
  (db.prepare('SELECT name FROM sqlite_master WHERE type = ? ORDER BY name').all(type) as { name: string }[]).map((r) => r.name)

function expectSchema2(db: DatabaseSync) {
  expect(names(db, 'table')).toEqual(expect.arrayContaining(['app_meta', 'users', 'audit_events']))
  expect(names(db, 'index')).toContain('audit_events_occurred')
  expect(names(db, 'trigger')).toEqual(expect.arrayContaining(['audit_events_no_update', 'audit_events_no_delete']))
}

const now = Date.UTC(2026, 11, 14)
const insertUser = (db: DatabaseSync, id: string, name: string, nameKey: string, role = 'admin') =>
  db
    .prepare(
      'INSERT INTO users (id, name, name_key, role, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(id, name, nameKey, role, 'scrypt$x', now, now)

describe('migración 0002 · usuarios y bitácora', () => {
  it('el bundle incluye 0001 y 0002 en orden', () => {
    expect(bundledMigrations().map((m) => [m.version, m.name])).toEqual([
      [1, 'inicial'],
      [2, 'usuarios-y-bitacora']
    ])
  })

  it('se aplica junto con 0001 sobre una base vacía (CA5, CA14)', async () => {
    const db = open(join(dir, 'nueva.sqlite'))
    const result = await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })
    expect(result).toMatchObject({ status: 'ok', schemaVersion: 2, applied: [1, 2] })
    expectSchema2(db)
  })

  it('se aplica sobre la base de v0.1.0 después de respaldarla (P7, P8)', async () => {
    const file = join(dir, 'refaccionaria.sqlite')
    copyFileSync(fixture, file)
    const db = open(file)
    const result = await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })
    expect(result).toMatchObject({ status: 'ok', schemaVersion: 2, applied: [2] })
    expect(existsSync(backupsDir()) && readdirSync(backupsDir()).some((f) => f.includes('esquema-1'))).toBe(true)
    expectSchema2(db)
  })

  it('users: nombre único por name_key y rol limitado a admin o empleado (CA5)', async () => {
    const db = open(join(dir, 'u.sqlite'))
    await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })
    insertUser(db, 'u1', 'Rosa', 'rosa')
    expect(() => insertUser(db, 'u2', 'ROSA', 'rosa')).toThrow(/UNIQUE/)
    expect(() => insertUser(db, 'u3', 'Luis', 'luis', 'dueño')).toThrow(/CHECK/)
  })

  it('audit_events: los triggers rechazan UPDATE y DELETE (CA14)', async () => {
    const db = open(join(dir, 'a.sqlite'))
    await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })
    db.prepare(
      "INSERT INTO audit_events (id, occurred_at, actor_name, action, result) VALUES ('e1', ?, 'sin sesión', 'auth.login', 'rechazado')"
    ).run(now)
    expect(() => db.exec("UPDATE audit_events SET result = 'ok'")).toThrow(/solo anexado/)
    expect(() => db.exec('DELETE FROM audit_events')).toThrow(/solo anexado/)
  })
})
