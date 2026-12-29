import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { bundledMigrations, migrate } from './migrator'

// P8: las migraciones del bundle se aplican sobre una base vacía y sobre las bases de v0.1.0, v0.2.0 y v0.3.0.
const fixture = resolve(import.meta.dirname, '../../../test/fixtures/schema-1.sqlite')
const fixture2 = resolve(import.meta.dirname, '../../../test/fixtures/schema-2.sqlite')
const fixture3 = resolve(import.meta.dirname, '../../../test/fixtures/schema-3.sqlite')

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
      [3, 'catalogo'],
      [4, 'existencias'],
      [5, 'ventas']
    ])
  })

  it('se aplica junto con 0001 sobre una base vacía (CA5, CA14)', async () => {
    const db = open(join(dir, 'nueva.sqlite'))
    const result = await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })
    expect(result).toMatchObject({ status: 'ok', schemaVersion: 5, applied: [1, 2, 3, 4, 5] })
    expectSchema2(db)
  })

  it('se aplica sobre la base de v0.1.0 después de respaldarla (P7, P8)', async () => {
    const file = join(dir, 'refaccionaria.sqlite')
    copyFileSync(fixture, file)
    const db = open(file)
    const result = await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })
    expect(result).toMatchObject({ status: 'ok', schemaVersion: 5, applied: [2, 3, 4, 5] })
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
    expect(await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })).toMatchObject({ status: 'ok', schemaVersion: 5 })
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
    expect(await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })).toMatchObject({ status: 'ok', schemaVersion: 5, applied: [3, 4, 5] })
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

const movement = (over: Record<string, string | number | null> = {}) => ({
  id: 'm1', product_id: 'p1', kind: 'conteo', change_milli: 5000, before_milli: 0, after_milli: 5000, cost_cents: null, note: null, actor_user_id: 'u1', actor_name: 'Rosa', occurred_at: 1, ...over
})
const INSERT_MOVEMENT = `INSERT INTO stock_movements (id, product_id, kind, change_milli, before_milli, after_milli, cost_cents, note, actor_user_id, actor_name, occurred_at)
  VALUES ($id, $product_id, $kind, $change_milli, $before_milli, $after_milli, $cost_cents, $note, $actor_user_id, $actor_name, $occurred_at)`
const REPLACE_MOVEMENT = INSERT_MOVEMENT.replace('INSERT', 'INSERT OR REPLACE')
/** La misma instrucción, escribiendo también el orden. */
const withSeq = (sql: string, seq: number) => sql.replace('(id,', '(seq, id,').replace('($id,', `(${seq}, $id,`)
const named = (row: Record<string, string | number | null>) => Object.fromEntries(Object.entries(row).map(([k, v]) => [`$${k}`, v]))
const move = (db: DatabaseSync, over: Record<string, string | number | null> = {}, sql = INSERT_MOVEMENT) => db.prepare(sql).run(named(movement(over)))

describe('migración 0004 · existencias (CA2, CA6, CA7, TM3)', () => {
  async function fresh() {
    const db = open(join(dir, 'e.sqlite'))
    db.exec('PRAGMA foreign_keys = ON')
    await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })
    db.prepare(CATEGORY).run('c1', 'Prueba', 'prueba')
    insertUser(db, 'u1', 'Rosa', 'rosa')
    insertProduct(db, 'p1', '0001')
    return db
  }
  const stock = (db: DatabaseSync, id = 'p1') => (db.prepare('SELECT stock_milli FROM products WHERE id = ?').get(id) as { stock_milli: number | null }).stock_milli
  const sum = (db: DatabaseSync, id = 'p1') => (db.prepare('SELECT SUM(change_milli) AS n FROM stock_movements WHERE product_id = ?').get(id) as { n: number | null }).n

  it('sobre la base de v0.3.0: respalda el esquema 3, conserva todo y deja los productos por pieza, sin mínimo y sin contar (P7, P8)', async () => {
    const file = join(dir, 'refaccionaria.sqlite')
    copyFileSync(fixture3, file)
    const db = open(file)
    const tables = ['users', 'audit_events', 'categories', 'vehicle_models', 'product_fitments']
    const read = () => tables.map((t) => all(db, `SELECT * FROM ${t} ORDER BY id`))
    const before = read()
    const products = all(db, 'SELECT * FROM products ORDER BY id')
    expect(before.map((rows) => rows.length)).toEqual([2, 5, 6, 1, 1])
    expect(products.map((p) => p.active)).toEqual([1, 1, 0])
    expect(await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })).toMatchObject({ status: 'ok', schemaVersion: 5, applied: [4, 5] })
    expect(readdirSync(backupsDir()).some((f) => f.includes('esquema-3'))).toBe(true)
    expect(read()).toEqual(before)
    expect(all(db, 'SELECT * FROM products ORDER BY id')).toEqual(products.map((p) => ({ ...p, unit: 'pieza', min_milli: null, stock_milli: null })))
    expect(all(db, 'SELECT * FROM stock_movements')).toEqual([])
  })

  it('un movimiento escribe la existencia y la suma siempre cuadra', async () => {
    const db = await fresh()
    expect(stock(db)).toBeNull()
    move(db)
    move(db, { id: 'm2', kind: 'merma', change_milli: -2000, before_milli: 5000, after_milli: 3000 })
    move(db, { id: 'm3', change_milli: 0, before_milli: 3000, after_milli: 3000 })
    expect(stock(db)).toBe(3000)
    expect(sum(db)).toBe(3000)
  })

  it('la existencia no se cambia sin un movimiento', async () => {
    const db = await fresh()
    expect(() => db.exec('UPDATE products SET stock_milli = 5000')).toThrow(/solo cambia por movimientos/)
    move(db)
    for (const value of [9000, 0, null]) expect(() => db.prepare('UPDATE products SET stock_milli = ?').run(value), String(value)).toThrow(/solo cambia por movimientos/)
    expect(() => db.exec(`INSERT INTO products (id, code, code_key, name, name_key, category_id, price_cents, search_key, created_at, updated_at, stock_milli) VALUES ('p2', '2', '2', 'x', 'x', 'c1', 1, 'x', 1, 1, 5000)`)).toThrow(/solo cambia por movimientos/)
    expect(stock(db)).toBe(5000)
    // Lo demás del producto se edita igual que antes.
    db.exec('UPDATE products SET price_cents = 200, cost_cents = 100, active = 0, min_milli = 4000')
    expect(stock(db)).toBe(5000)
  })

  it('un producto con movimientos no se reemplaza ni cambia de id', async () => {
    const db = await fresh()
    insertProduct(db, 'p2', '0002')
    move(db)
    const replace = (id: string, code: string) =>
      db.prepare(`INSERT OR REPLACE INTO products (id, code, code_key, name, name_key, category_id, price_cents, search_key, created_at, updated_at, unit) VALUES (?, ?, ?, 'x', 'x', 'c1', 1, 'x', 1, 1, 'litro')`).run(id, code, code)
    for (const keys of ['ON', 'OFF']) {
      db.exec(keys === 'ON' ? 'PRAGMA foreign_keys = ON' : 'PRAGMA foreign_keys = OFF')
      expect(() => replace('p1', '0001'), `por id, ${keys}`).toThrow(/tiene movimientos/)
      expect(() => replace('p9', '0001'), `por código, ${keys}`).toThrow(/tiene movimientos/)
      expect(() => db.exec("UPDATE OR REPLACE products SET id = 'p1' WHERE id = 'p2'"), `id, ${keys}`).toThrow(/no cambia/)
      expect(() => db.exec("UPDATE OR REPLACE products SET code_key = '0001' WHERE id = 'p2'"), `código, ${keys}`).toThrow()
    }
    expect(stock(db)).toBe(sum(db))
    expect(all(db, 'SELECT id, unit FROM products ORDER BY id')).toEqual([{ id: 'p1', unit: 'pieza' }, { id: 'p2', unit: 'pieza' }])
  })

  it('un movimiento no se cambia, no se borra ni se reemplaza', async () => {
    const db = await fresh()
    move(db)
    expect(() => db.exec("UPDATE stock_movements SET note = 'x'")).toThrow(/solo anexado/)
    expect(() => db.exec('DELETE FROM stock_movements')).toThrow(/solo anexado/)
    const same = { change_milli: 1000, before_milli: 5000, after_milli: 6000 }
    expect(() => move(db, same)).toThrow(/solo anexado/)
    expect(() => move(db, same, REPLACE_MOVEMENT)).toThrow(/solo anexado/)
    expect(() => move(db, { ...same, id: 'm9' }, withSeq(REPLACE_MOVEMENT, 1))).toThrow(/solo anexado/)
    expect(all(db, 'SELECT id, after_milli FROM stock_movements')).toEqual([{ id: 'm1', after_milli: 5000 }])
    expect(stock(db)).toBe(5000)
  })

  it('un orden inválido se rechaza y no bloquea el siguiente movimiento', async () => {
    const db = await fresh()
    expect(() => move(db, {}, withSeq(INSERT_MOVEMENT, -1))).toThrow(/CHECK/)
    move(db)
    expect(stock(db)).toBe(5000)
  })

  it('rechaza cuentas que no cuadran, fracciones por pieza, negativos y topes', async () => {
    const db = await fresh()
    expect(() => move(db, { change_milli: 4000 })).toThrow(/CHECK/)
    expect(() => move(db, { change_milli: 4000, before_milli: 1000 })).toThrow(/existencia anterior/)
    expect(() => move(db, { change_milli: 1500, after_milli: 1500 })).toThrow(/piezas completas/)
    expect(() => move(db, { change_milli: -1000, after_milli: -1000 })).toThrow(/CHECK/)
    expect(() => move(db, { change_milli: 99_999_001, after_milli: 99_999_001 })).toThrow()
    expect(() => move(db, { cost_cents: -1 })).toThrow(/CHECK/)
    expect(() => move(db, { product_id: 'no-existe' })).toThrow()
    expect(() => move(db, { actor_user_id: 'no-existe' })).toThrow(/FOREIGN KEY/)
    expect(stock(db)).toBeNull()
    db.exec("UPDATE products SET unit = 'litro'")
    move(db, { change_milli: 1500, after_milli: 1500 })
    expect(stock(db)).toBe(1500)
  })

  it('unidad de la lista, mínimo mayor que cero, y la unidad ya no cambia con movimientos (CA2)', async () => {
    const db = await fresh()
    expect(() => db.exec("UPDATE products SET unit = 'kilo'")).toThrow(/CHECK/)
    for (const min of [0, -1, 99_999_001]) expect(() => db.prepare('UPDATE products SET min_milli = ?').run(min), String(min)).toThrow(/CHECK/)
    db.exec("UPDATE products SET unit = 'metro', min_milli = 500")
    move(db)
    expect(() => db.exec("UPDATE products SET unit = 'pieza'")).toThrow(/unidad/)
    db.exec("UPDATE products SET unit = 'metro', name = 'Otro'")
  })
})

describe('migración 0005: ventas (008 CA6, CA12, TM3)', () => {
  const fixture4 = resolve(import.meta.dirname, '../../../test/fixtures/schema-4.sqlite')
  async function fresh(): Promise<DatabaseSync> {
    const db = open(join(dir, 'ventas.sqlite'))
    db.exec('PRAGMA foreign_keys = ON')
    await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })
    db.exec("INSERT INTO categories (id, name, name_key, created_at, updated_at) VALUES ('c1', 'Prueba', 'prueba', 1, 1)")
    insertUser(db, 'u1', 'Rosa', 'rosa')
    insertProduct(db, 'p1', '0001')
    insertProduct(db, 'p2', '0002')
    for (const p of ['p1', 'p2']) movement(db, { id: `conteo-${p}`, product_id: p, change_milli: 5000, before_milli: 0, after_milli: 5000 })
    return db
  }
  const INSERT = {
    sales: `INSERT INTO sales (seq, id, method, total_cents, received_cents, operation_number, line_count, actor_user_id, actor_name, occurred_at)
      VALUES ($seq, $id, $method, $total_cents, $received_cents, $operation_number, $line_count, $actor_user_id, $actor_name, $occurred_at)`,
    sale_lines: `INSERT INTO sale_lines (sale_id, position, product_id, code, name, unit, quantity_milli, list_price_cents, price_cents, amount_cents, cost_cents)
      VALUES ($sale_id, $position, $product_id, $code, $name, $unit, $quantity_milli, $list_price_cents, $price_cents, $amount_cents, $cost_cents)`,
    stock_movements: `INSERT INTO stock_movements (id, product_id, kind, change_milli, before_milli, after_milli, actor_user_id, actor_name, occurred_at, sale_id)
      VALUES ($id, $product_id, $kind, $change_milli, $before_milli, $after_milli, $actor_user_id, $actor_name, $occurred_at, $sale_id)`
  }
  const put = (db: DatabaseSync, table: keyof typeof INSERT, row: Record<string, unknown>, how = 'INSERT') => {
    const sql = INSERT[table].replace('INSERT', how)
    return db.prepare(sql).run(Object.fromEntries(Object.entries(row).map(([key, value]) => [`$${key}`, value])) as Record<string, string | number | null>)
  }
  const movement = (db: DatabaseSync, over: Record<string, unknown> = {}) =>
    put(db, 'stock_movements', { id: 'm1', product_id: 'p1', kind: 'conteo', change_milli: 0, before_milli: 5000, after_milli: 5000, actor_user_id: 'u1', actor_name: 'Rosa', occurred_at: 1, sale_id: null, ...over })
  const sale = (db: DatabaseSync, over: Record<string, unknown> = {}, how?: string) =>
    put(db, 'sales', { seq: 1, id: 's1', method: 'efectivo', total_cents: 200, received_cents: 500, operation_number: null, line_count: 1, actor_user_id: 'u1', actor_name: 'Rosa', occurred_at: 1, ...over }, how)
  const line = (db: DatabaseSync, over: Record<string, unknown> = {}, how?: string) =>
    put(db, 'sale_lines', { sale_id: 's1', position: 1, product_id: 'p1', code: '0001', name: 'x', unit: 'pieza', quantity_milli: 2000, list_price_cents: 100, price_cents: 100, amount_cents: 200, cost_cents: null, ...over }, how)
  const out = { id: 'v1', kind: 'venta', change_milli: -2000, before_milli: 5000, after_milli: 3000, sale_id: 's1' }
  const card = { method: 'tarjeta', received_cents: null, operation_number: '123456' }

  it('sobre la base de v0.4.0 a v0.7.0: respalda el esquema 4 y conserva todo (P7, P8)', async () => {
    const file = join(dir, 'refaccionaria.sqlite')
    copyFileSync(fixture4, file)
    const db = open(file)
    const read = () => ['users', 'audit_events', 'categories', 'vehicle_models', 'products', 'product_fitments'].map((t) => all(db, `SELECT * FROM ${t} ORDER BY id`))
    const before = read()
    const movements = all(db, 'SELECT * FROM stock_movements ORDER BY seq')
    expect(before.every((rows) => rows.length > 0) && movements.length > 0).toBe(true)
    expect(await migrate(db, bundledMigrations(), { backupsDir: backupsDir() })).toMatchObject({ status: 'ok', schemaVersion: 5, applied: [5] })
    expect(readdirSync(backupsDir()).some((f) => f.includes('esquema-4'))).toBe(true)
    expect(read()).toEqual(before)
    expect(all(db, 'SELECT * FROM stock_movements ORDER BY seq')).toEqual(movements.map((m) => ({ ...m, sale_id: null })))
    expect(all(db, 'SELECT * FROM sales')).toEqual([])
  })

  it('una venta con su renglón y su movimiento baja la existencia', async () => {
    const db = await fresh()
    sale(db)
    line(db)
    movement(db, out)
    expect(all(db, "SELECT stock_milli FROM products WHERE id = 'p1'")).toEqual([{ stock_milli: 3000 }])
  })

  it('una venta y sus renglones no se cambian, borran ni reemplazan', async () => {
    const db = await fresh()
    sale(db, card)
    line(db)
    const before = [all(db, 'SELECT * FROM sales'), all(db, 'SELECT * FROM sale_lines')]
    for (const keys of ['ON', 'OFF']) {
      db.exec(keys === 'ON' ? 'PRAGMA foreign_keys = ON' : 'PRAGMA foreign_keys = OFF')
      for (const sql of ['UPDATE sales SET total_cents = 1', 'DELETE FROM sales', 'UPDATE sale_lines SET price_cents = 1', 'DELETE FROM sale_lines']) expect(() => db.exec(sql), sql).toThrow(/solo anexado/)
      for (const over of [{ id: 's1', seq: 2 }, { id: 's2', seq: 1 }, { ...card, id: 's2', seq: 2 }]) expect(() => sale(db, over, 'INSERT OR REPLACE'), JSON.stringify(over)).toThrow(/solo anexado/)
      for (const over of [{}, { position: 2 }, { product_id: 'p2' }]) expect(() => line(db, over, 'INSERT OR REPLACE'), JSON.stringify(over)).toThrow()
    }
    expect([all(db, 'SELECT * FROM sales'), all(db, 'SELECT * FROM sale_lines')]).toEqual(before)
  })

  it('una venta completa no admite otro renglón, ni de importe cero', async () => {
    const db = await fresh()
    sale(db, { line_count: 2 })
    line(db)
    expect(() => line(db, { position: 2, product_id: 'p2', amount_cents: 1 })).toThrow(/total/)
    expect(() => line(db, { position: 3, product_id: 'p2', amount_cents: 0 })).toThrow(/renglones/)
    line(db, { position: 2, product_id: 'p2', amount_cents: 0 })
  })

  it('el pago cuadra con su forma: efectivo que alcanza, o número de 6 a 12 cifras sin repetir', async () => {
    const db = await fresh()
    const bad = [
      { received_cents: 199 },
      { received_cents: null },
      { operation_number: '123456' },
      { ...card, received_cents: 200 },
      ...['12345', '1234567890123', '12345a', null].map((operation_number) => ({ ...card, operation_number })),
      { method: 'cheque' },
      { total_cents: -1 },
      { total_cents: 100_000_000 },
      { line_count: 0 },
      { seq: 0 }
    ]
    for (const over of bad) expect(() => sale(db, over), JSON.stringify(over)).toThrow(/CHECK/)
    sale(db, card)
    expect(() => sale(db, { ...card, seq: 2, id: 's2' })).toThrow(/solo anexado/)
  })

  it('un movimiento «venta» exige su venta con esa pieza y esa cantidad; los demás no la llevan', async () => {
    const db = await fresh()
    sale(db)
    line(db)
    const bad = [
      { ...out, sale_id: null },
      { ...out, sale_id: 'no-existe' },
      { ...out, change_milli: -1000, after_milli: 4000 },
      { ...out, product_id: 'p2' },
      { ...out, kind: 'merma' }
    ]
    for (const over of bad) expect(() => movement(db, over), JSON.stringify(over)).toThrow(/venta/)
    movement(db, out)
    expect(() => movement(db, { ...out, id: 'v2', before_milli: 3000, after_milli: 1000 })).toThrow(/venta/)
  })
})
