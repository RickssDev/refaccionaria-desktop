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
  const events = (): AuditRow[] =>
    (db.prepare('SELECT operation_id, actor_user_id, actor_name, action, target_kind, target_id, target_name, result, detail FROM audit_events ORDER BY id').all() as unknown as (AuditRow & { detail: string | null })[]).map(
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
    universal: false,
    fitments: [],
    ...over
  })
  const count = (table: 'products' | 'product_fitments' | 'vehicle_models' | 'categories') => {
    const sql = { products: 'SELECT COUNT(*) AS n FROM products', product_fitments: 'SELECT COUNT(*) AS n FROM product_fitments', vehicle_models: 'SELECT COUNT(*) AS n FROM vehicle_models', categories: 'SELECT COUNT(*) AS n FROM categories' }
    return (db.prepare(sql[table]).get() as { n: number }).n
  }
  return { db, logger, logs, sessions, adminId, deps: { db, sessions, logger, clock: () => NOW }, categoryId, addModel, events, product, count }
}
export type CatalogBase = Awaited<ReturnType<typeof catalogBase>>
