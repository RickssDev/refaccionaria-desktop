import { DatabaseSync } from 'node:sqlite'
import { lookupKey } from '@shared/domain/lookup-key'
import type { ProductInput } from '@shared/schemas/catalog'
import { createSessionStore } from '../auth/session'
import { newId } from '../db/ids'
import { bundledMigrations, migrate } from '../db/migrator'
import type { LogFields, Logger } from '../logging/logger'

/** Solo para tests del catálogo: base en memoria con sesión de administradora, y datos de ejemplo. */
export const NOW = Date.UTC(2026, 11, 21, 18)

export interface AuditRow {
  operation_id: string | null
  actor_user_id: string | null
  actor_name: string
  action: string
  target_kind: string | null
  target_id: string | null
  target_name: string | null
  result: string
  detail: unknown
}

export async function catalogBase() {
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  await migrate(db, bundledMigrations(), { backupsDir: 'no-se-usa' })
  const logs: { level: string; message: string; fields?: LogFields }[] = []
  const at = (level: string) => (message: string, fields?: LogFields) => void logs.push({ level, message, fields })
  const logger: Logger = { level: 'debug', debug: at('debug'), info: at('info'), warn: at('warn'), error: at('error') }
  const sessions = createSessionStore()
  const adminId = newId()
  db.prepare("INSERT INTO users (id, name, name_key, role, password_hash, created_at, updated_at) VALUES (?, 'Rosa', 'rosa', 'admin', 'x', 1, 1)").run(adminId)
  sessions.start({ userId: adminId, role: 'admin', mustChangePassword: false })

  const categoryId = (name: string) => (db.prepare('SELECT id FROM categories WHERE name_key = ?').get(lookupKey(name)) as { id: string }).id
  const addModel = (make: string, name: string, kind = 'moto') => {
    const id = newId()
    db.prepare('INSERT INTO vehicle_models (id, kind, make, make_key, name, name_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, 1)').run(id, kind, make, lookupKey(make), name, lookupKey(name))
    return id
  }
  // Por orden de inserción: con el reloj fijo de los tests, el id no distingue dos operaciones.
  const events = (): AuditRow[] =>
    (db.prepare('SELECT operation_id, actor_user_id, actor_name, action, target_kind, target_id, target_name, result, detail FROM audit_events ORDER BY rowid').all() as unknown as (AuditRow & { detail: string | null })[]).map(
      (e) => ({ ...e, detail: e.detail === null ? null : (JSON.parse(e.detail) as unknown) })
    )
  const product = (over: Partial<ProductInput> = {}): ProductInput => ({
    code: '0001',
    name: 'Balatas delanteras',
    categoryId: categoryId('Balatas'),
    partNumber: '',
    brand: '',
    size: '',
    location: '',
    notes: '',
    price: '185',
    cost: '',
    unit: 'pieza',
    minimum: '',
    universal: false,
    fitments: [],
    ...over
  })
  /** Unidad, mínimo y existencia escritos con SQL: no dependen de los servicios que se prueban. */
  const stock = (productId: string, over: { unit?: string; minMilli?: number | null; stockMilli?: number; kind?: string; at?: number }) => {
    if (over.unit !== undefined) db.prepare('UPDATE products SET unit = ? WHERE id = ?').run(over.unit, productId)
    if (over.minMilli !== undefined) db.prepare('UPDATE products SET min_milli = ? WHERE id = ?').run(over.minMilli, productId)
    if (over.stockMilli !== undefined)
      db.prepare(
        `INSERT INTO stock_movements (id, product_id, kind, change_milli, before_milli, after_milli, actor_user_id, actor_name, occurred_at)
         SELECT $id, id, $kind, $after - COALESCE(stock_milli, 0), COALESCE(stock_milli, 0), $after, $actor, 'Rosa', $at FROM products WHERE id = $product`
      ).run({ $id: newId(), $kind: over.kind ?? 'conteo', $after: over.stockMilli, $actor: adminId, $at: over.at ?? NOW, $product: productId })
  }
  /** Una pieza con existencia y otra persona que atiende, escritas con SQL. */
  const piece = (code: string, over: { name?: string; unit?: string; priceCents?: number; costCents?: number | null; stockMilli?: number; active?: number } = {}) => {
    const id = newId()
    db.prepare(
      `INSERT INTO products (id, code, code_key, name, name_key, category_id, price_cents, cost_cents, unit, active, search_key, created_at, updated_at)
       VALUES ($id, $code, $code, $name, $name, $category, $price, $cost, $unit, $active, $code, 1, 1)`
    ).run({ $id: id, $code: code, $name: over.name ?? `Pieza ${code}`, $category: categoryId('Balatas'), $price: over.priceCents ?? 10_000, $cost: over.costCents ?? null, $unit: over.unit ?? 'pieza', $active: over.active ?? 1 })
    stock(id, { stockMilli: over.stockMilli })
    return id
  }
  const employee = (name = 'Luis') => {
    const id = newId()
    db.prepare("INSERT INTO users (id, name, name_key, role, password_hash, created_at, updated_at) VALUES (?, ?, ?, 'empleado', 'x', 1, 1)").run(id, name, name.toLowerCase())
    return id
  }
  const enter = (userId: string, role: 'admin' | 'empleado') => sessions.start({ userId, role, mustChangePassword: false })
  const count = (table: 'stock_movements' | 'products' | 'product_fitments' | 'vehicle_models' | 'categories') => {
    const sql = { stock_movements: 'SELECT COUNT(*) AS n FROM stock_movements', products: 'SELECT COUNT(*) AS n FROM products', product_fitments: 'SELECT COUNT(*) AS n FROM product_fitments', vehicle_models: 'SELECT COUNT(*) AS n FROM vehicle_models', categories: 'SELECT COUNT(*) AS n FROM categories' }
    return (db.prepare(sql[table]).get() as { n: number }).n
  }
  return { db, logger, logs, sessions, adminId, deps: { db, sessions, logger, clock: () => NOW }, categoryId, addModel, events, product, stock, piece, employee, enter, count }
}
export type CatalogBase = Awaited<ReturnType<typeof catalogBase>>
