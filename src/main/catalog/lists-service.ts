import { categoryProblem, makeChange, modelProblems } from '@shared/domain/catalog-rules'
import { lookupKey } from '@shared/domain/lookup-key'
import type { DeleteListResult, SaveCategoryResult, SaveModelResult, VehicleKind } from '@shared/schemas/catalog'
import type { OperationContext } from '../auth/auth-service'
import { newId } from '../db/ids'
import { inTransaction } from '../db/transaction'
import { createCatalogContext, type CatalogDeps, type CatalogOperation, type Target } from './catalog-context'

export interface ListsService {
  saveModel(input: { modelId?: string; kind: VehicleKind; make: string; name: string }, ctx?: OperationContext): SaveModelResult
  deleteModel(input: { modelId: string }, ctx?: OperationContext): DeleteListResult
  saveCategory(input: { categoryId?: string; name: string }, ctx?: OperationContext): SaveCategoryResult
  deleteCategory(input: { categoryId: string }, ctx?: OperationContext): DeleteListResult
}

interface ModelRow {
  id: string
  kind: VehicleKind
  make: string
  name: string
}

/** Motos, cuatrimotos y categorías (CA9, CA10), con un evento por cambio y por rechazo (CA14). */
export function createListsService(deps: CatalogDeps): ListsService {
  const { db, clock, operation } = createCatalogContext(deps)
  const modelTarget = (id: string | null, m: { make: string; name: string }): Target => ({ kind: 'modelo', id, name: `${m.make} ${m.name}` })
  const categoryTarget = (id: string | null, name: string): Target => ({ kind: 'categoria', id, name })

  /** Transacción de un cambio; los logs salen solo si se confirmó. */
  function change<T>(ctx: OperationContext, work: (op: CatalogOperation) => T): T {
    const op = operation(ctx)
    const result = inTransaction(db, () => work(op))
    op.flushLogs()
    return result
  }

  return {
    saveModel(input, ctx = {}) {
      return change(ctx, (op): SaveModelResult => {
        const fields = modelProblems(input)
        if (Object.keys(fields).length > 0) return { status: 'invalid', fields }
        const all = db.prepare('SELECT id, kind, make, name FROM vehicle_models ORDER BY id').all() as unknown as ModelRow[]
        const before = input.modelId === undefined ? undefined : all.find((m) => m.id === input.modelId)
        if (input.modelId !== undefined && !before) throw new Error('Modelo inexistente')

        const change = makeChange(all, before?.id, input.make)
        const after = { kind: input.kind, make: change.make, name: input.name.trim() }
        const makeKey = lookupKey(after.make)
        const nameKey = lookupKey(after.name)
        // Al corregir la marca en todos, los demás modelos de la marca actual también quedan en la nueva.
        const joins = (m: ModelRow) => lookupKey(m.make) === makeKey || (change.everyModel && lookupKey(m.make) === lookupKey(before!.make))
        if (all.some((m) => m.id !== before?.id && joins(m) && lookupKey(m.name) === nameKey)) {
          op.reject(before ? 'model.updated' : 'model.created', modelTarget(before?.id ?? null, before ?? after), { reason: 'duplicate' })
          return { status: 'duplicate' }
        }

        const now = clock()
        if (!before) {
          const id = newId(now)
          db.prepare('INSERT INTO vehicle_models (id, kind, make, make_key, name, name_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
            id,
            after.kind,
            after.make,
            makeKey,
            after.name,
            nameKey,
            now,
            now
          )
          op.record('model.created', modelTarget(id, after), undefined)
          return { status: 'ok', id }
        }

        if (before.make === after.make && before.name === after.name && before.kind === after.kind) return { status: 'ok', id: before.id }
        db.prepare('UPDATE vehicle_models SET kind = ?, make = ?, make_key = ?, name = ?, name_key = ?, updated_at = ? WHERE id = ?').run(
          after.kind,
          after.make,
          makeKey,
          after.name,
          nameKey,
          now,
          before.id
        )
        if (change.everyModel) {
          db.prepare('UPDATE vehicle_models SET make = ?, make_key = ?, updated_at = ? WHERE make_key = ? AND id <> ?').run(after.make, makeKey, now, lookupKey(before.make), before.id)
        }
        const label = (m: Omit<ModelRow, 'id'>) => `${m.make} ${m.name}${before.kind === after.kind ? '' : ` (${m.kind})`}`
        op.record('model.updated', modelTarget(before.id, after), { from: label(before), to: label(after), models: Math.max(change.models, 1) })
        return { status: 'ok', id: before.id }
      })
    },

    deleteModel({ modelId }, ctx = {}) {
      return change(ctx, (op): DeleteListResult => {
        const model = db.prepare('SELECT id, kind, make, name FROM vehicle_models WHERE id = ?').get(modelId) as ModelRow | undefined
        if (!model) throw new Error('Modelo inexistente')
        const { products } = db.prepare('SELECT COUNT(DISTINCT product_id) AS products FROM product_fitments WHERE model_id = ?').get(modelId) as { products: number }
        if (products > 0) {
          op.reject('model.deleted', modelTarget(modelId, model), { reason: 'in-use', products })
          return { status: 'in-use', products }
        }
        db.prepare('DELETE FROM vehicle_models WHERE id = ?').run(modelId)
        op.record('model.deleted', modelTarget(modelId, model), undefined)
        return { status: 'ok' }
      })
    },

    saveCategory(input, ctx = {}) {
      return change(ctx, (op): SaveCategoryResult => {
        const problem = categoryProblem(input.name)
        if (problem) return { status: 'invalid', fields: { name: problem } }
        const id = input.categoryId ?? null
        const before = id === null ? undefined : (db.prepare('SELECT name FROM categories WHERE id = ?').get(id) as { name: string } | undefined)
        if (id !== null && !before) throw new Error('Categoría inexistente')
        const name = input.name.trim()
        if (db.prepare('SELECT 1 FROM categories WHERE name_key = ? AND id IS NOT ?').get(lookupKey(name), id)) {
          op.reject(before ? 'category.updated' : 'category.created', categoryTarget(id, before?.name ?? name), { reason: 'duplicate' })
          return { status: 'duplicate' }
        }
        const now = clock()
        if (id === null || !before) {
          const created = newId(now)
          db.prepare('INSERT INTO categories (id, name, name_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(created, name, lookupKey(name), now, now)
          op.record('category.created', categoryTarget(created, name), undefined)
          return { status: 'ok', id: created }
        }
        if (before.name === name) return { status: 'ok', id }
        db.prepare('UPDATE categories SET name = ?, name_key = ?, updated_at = ? WHERE id = ?').run(name, lookupKey(name), now, id)
        op.record('category.updated', categoryTarget(id, name), { from: before.name, to: name })
        return { status: 'ok', id }
      })
    },

    deleteCategory({ categoryId }, ctx = {}) {
      return change(ctx, (op): DeleteListResult => {
        const category = db.prepare('SELECT name FROM categories WHERE id = ?').get(categoryId) as { name: string } | undefined
        if (!category) throw new Error('Categoría inexistente')
        const { products } = db.prepare('SELECT COUNT(*) AS products FROM products WHERE category_id = ?').get(categoryId) as { products: number }
        if (products > 0) {
          op.reject('category.deleted', categoryTarget(categoryId, category.name), { reason: 'in-use', products })
          return { status: 'in-use', products }
        }
        db.prepare('DELETE FROM categories WHERE id = ?').run(categoryId)
        op.record('category.deleted', categoryTarget(categoryId, category.name), undefined)
        return { status: 'ok' }
      })
    }
  }
}
