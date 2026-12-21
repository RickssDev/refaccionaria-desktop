import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { bundledMigrations, migrate } from './migrator'

// P8: las migraciones del bundle se aplican sobre una base vacía y sobre las bases de v0.1.0 y v0.2.0.
const fixture = resolve(import.meta.dirname, '../../../test/fixtures/schema-1.sqlite')
const fixture2 = resolve(import.meta.dirname, '../../../test/fixtures/schema-2.sqlite')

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
  it('el bundle incluye las migraciones en orden', () => {
    expect(bundledMigrations().map((m) => [m.version, m.name])).toEqual([
      [1, 'inicial'],
      [2, 'usuarios-y-bitacora'],
      [3, 'catalogo']
    ])
  })

  it('se aplica junto con 0001 sobre una base vacía (CA5, CA14)', async () => {
    const db = open(join(dir, 'nueva.sqlite'))
    const result = await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })
    expect(result).toMatchObject({ status: 'ok', schemaVersion: 3, applied: [1, 2, 3] })
    expectSchema2(db)
  })

  it('se aplica sobre la base de v0.1.0 después de respaldarla (P7, P8)', async () => {
    const file = join(dir, 'refaccionaria.sqlite')
    copyFileSync(fixture, file)
    const db = open(file)
    const result = await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })
    expect(result).toMatchObject({ status: 'ok', schemaVersion: 3, applied: [2, 3] })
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

const all = (db: DatabaseSync, sql: string) => db.prepare(sql).all() as Record<string, unknown>[]
const CATEGORY = 'INSERT INTO categories (id, name, name_key, created_at, updated_at) VALUES (?, ?, ?, 1, 1)'
const MODEL = 'INSERT INTO vehicle_models (id, kind, make, make_key, name, name_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, 1)'
const FITMENT = 'INSERT INTO product_fitments (id, product_id, model_id, year_from, year_to) VALUES (?, ?, ?, ?, ?)'
const insertProduct = (db: DatabaseSync, id: string, codeKey: string, over: { price?: number | bigint; cost?: number | null; category?: string; universal?: number } = {}) =>
  db
    .prepare(
      `INSERT INTO products (id, code, code_key, name, name_key, category_id, price_cents, cost_cents, universal, search_key, created_at, updated_at)
       VALUES (?, ?, ?, 'Balata', 'balata', ?, ?, ?, ?, 'x', 1, 1)`
    )
    .run(id, codeKey, codeKey, over.category ?? 'c1', over.price ?? 100, over.cost === undefined ? null : over.cost, over.universal ?? 0)

describe('migración 0003 · catálogo (CA10, CA11)', () => {
  async function fresh() {
    const db = open(join(dir, 'c.sqlite'))
    db.exec('PRAGMA foreign_keys = ON')
    await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })
    db.prepare(CATEGORY).run('c1', 'Prueba', 'prueba')
    db.prepare(MODEL).run('m1', 'moto', 'Italika', 'italika', 'FT150', 'ft150')
    return db
  }

  it('empieza con las seis categorías y sin productos ni motos (CA10)', async () => {
    const db = open(join(dir, 'nueva.sqlite'))
    expect(await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })).toMatchObject({ status: 'ok', schemaVersion: 3 })
    expect(all(db, 'SELECT name, name_key FROM categories ORDER BY name_key')).toEqual([
      { name: 'Aceites', name_key: 'aceites' },
      { name: 'Balatas', name_key: 'balatas' },
      { name: 'Baleros', name_key: 'baleros' },
      { name: 'Llantas', name_key: 'llantas' },
      { name: 'Piezas de motor', name_key: 'piezasdemotor' },
      { name: 'Tornillería', name_key: 'tornilleria' }
    ])
    for (const { id } of all(db, 'SELECT id FROM categories')) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    for (const table of ['products', 'vehicle_models', 'product_fitments']) expect(names(db, 'table')).toContain(table)
    expect(all(db, 'SELECT (SELECT COUNT(*) FROM products) AS p, (SELECT COUNT(*) FROM vehicle_models) AS m')).toEqual([{ p: 0, m: 0 }])
  })

  it('sobre la base de v0.2.0: respalda el esquema 2 y conserva perfiles y bitácora (P7, P8)', async () => {
    const file = join(dir, 'refaccionaria.sqlite')
    copyFileSync(fixture2, file)
    const db = open(file)
    const users = all(db, 'SELECT * FROM users ORDER BY id')
    const events = all(db, 'SELECT * FROM audit_events ORDER BY id')
    expect(users).toHaveLength(2)
    expect(events).toHaveLength(3)
    expect(await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })).toMatchObject({ status: 'ok', schemaVersion: 3, applied: [3] })
    expect(readdirSync(backupsDir()).some((f) => f.includes('esquema-2'))).toBe(true)
    expect(all(db, 'SELECT * FROM users ORDER BY id')).toEqual(users)
    expect(all(db, 'SELECT * FROM audit_events ORDER BY id')).toEqual(events.map((e) => ({ ...e, target_kind: null, target_id: null })))
    expect(() => db.exec("UPDATE audit_events SET result = 'ok'")).toThrow(/solo anexado/)
    expect(() => db.exec('DELETE FROM audit_events')).toThrow(/solo anexado/)
  })

  it('un producto no se borra (CA11)', async () => {
    const db = await fresh()
    insertProduct(db, 'p1', '0001')
    expect(() => db.exec('DELETE FROM products')).toThrow(/no se borran/)
  })

  it('código, categoría y modelo no se repiten', async () => {
    const db = await fresh()
    insertProduct(db, 'p1', '0001')
    expect(() => insertProduct(db, 'p2', '0001')).toThrow(/UNIQUE/)
    expect(() => db.prepare(CATEGORY).run('c2', 'PRUEBA', 'prueba')).toThrow(/UNIQUE/)
    expect(() => db.prepare(MODEL).run('m2', 'moto', 'ITALIKA', 'italika', 'FT-150', 'ft150')).toThrow(/UNIQUE/)
    db.prepare(MODEL).run('m3', 'moto', 'Vento', 'vento', 'FT150', 'ft150')
  })

  it('la base rechaza importes, tipos y años incoherentes (TM5)', async () => {
    const db = await fresh()
    for (const price of [0, -1, 100_000_000]) expect(() => insertProduct(db, 'p', 'k', { price }), `precio ${price}`).toThrow(/CHECK/)
    for (const cost of [-1, 100_000_000]) expect(() => insertProduct(db, 'p', 'k', { cost }), `costo ${cost}`).toThrow(/CHECK/)
    expect(() => insertProduct(db, 'p', 'k', { price: 1.5 })).toThrow(/INTEGER/)
    expect(() => insertProduct(db, 'p', 'k', { universal: 2 })).toThrow(/CHECK/)
    expect(() => db.prepare(MODEL).run('m2', 'carro', 'X', 'x', 'Y', 'y')).toThrow(/CHECK/)
    insertProduct(db, 'p1', '0001', { price: 99_999_999, cost: 0 })
    db.prepare(FITMENT).run('f1', 'p1', 'm1', null, null)
    db.prepare(FITMENT).run('f2', 'p1', 'm1', 2015, null)
    expect(() => db.prepare(FITMENT).run('f3', 'p1', 'm1', 2024, 2019)).toThrow(/CHECK/)
    expect(() => db.prepare(FITMENT).run('f4', 'p1', 'm1', null, 2019)).toThrow(/CHECK/)
  })

  it('una categoría o un modelo en uso no se pueden eliminar', async () => {
    const db = await fresh()
    insertProduct(db, 'p1', '0001')
    db.prepare(FITMENT).run('f1', 'p1', 'm1', null, null)
    expect(() => db.exec("DELETE FROM categories WHERE id = 'c1'")).toThrow(/FOREIGN KEY/)
    expect(() => db.exec("DELETE FROM vehicle_models WHERE id = 'm1'")).toThrow(/FOREIGN KEY/)
    expect(() => insertProduct(db, 'p2', '0002', { category: 'no-existe' })).toThrow(/FOREIGN KEY/)
  })
})
