import { checkEntry, removalProblem, type EntryKind, type EntryValues } from '@shared/domain/ledger-rules'
import { dateOf } from '@shared/domain/sales-rules'
import type { LedgerAuditDetail, LedgerRemoveInput, LedgerRemoveResult, LedgerSaveInput, LedgerSaveResult } from '@shared/schemas/ledger'
import type { OperationContext } from '../auth/auth-service'
import { createCatalogContext, type CatalogDeps } from '../catalog/catalog-context'
import { inTransaction } from '../db/transaction'

export interface LedgerService {
  save(input: LedgerSaveInput, ctx?: OperationContext): LedgerSaveResult
  remove(input: LedgerRemoveInput, ctx?: OperationContext): LedgerRemoveResult
}

interface VersionRow extends EntryValues {
  entryId: string
  version: number
  action: 'alta' | 'correccion' | 'baja'
  kind: EntryKind
  reason: string | null
  actorId: string
}
const FIELDS = ['category', 'date', 'concept', 'amountCents', 'method'] as const
const valuesOf = ({ category, date, concept, amountCents, method }: EntryValues): EntryValues => ({ category, date, concept, amountCents, method })
const sameValues = (a: EntryValues, b: EntryValues) => FIELDS.every((field) => a[field] === b[field])

/**
 * Gastos y otros ingresos (010 CA1, CA3, CA9–CA11, CA13). Corregir y quitar añaden una versión: lo
 * anterior nunca se toca. La versión y su evento se guardan en la misma transacción (P15).
 */
export function createLedgerService(deps: CatalogDeps): LedgerService {
  const { db, clock, operation } = createCatalogContext(deps)
  type Operation = ReturnType<typeof operation>

  const savedAs = (id: string) =>
    db
      .prepare(
        `SELECT entry_id AS entryId, version, action, kind, category, happened_on AS date, concept, amount_cents AS amountCents, method, reason, actor_user_id AS actorId
         FROM ledger_entries WHERE id = ?`
      )
      .get(id) as VersionRow | undefined
  /** La versión vigente, si es la que se vio y no se ha quitado. */
  function current(entryId: string, version: number): VersionRow | undefined {
    const last = db
      .prepare(
        `SELECT entry_id AS entryId, version, action, kind, category, happened_on AS date, concept, amount_cents AS amountCents, method, reason, actor_user_id AS actorId
         FROM ledger_entries WHERE entry_id = ? ORDER BY version DESC LIMIT 1`
      )
      .get(entryId) as VersionRow | undefined
    return last?.version === version && last.action !== 'baja' ? last : undefined
  }

  function insert(op: Operation, id: string, row: Omit<VersionRow, 'actorId'>) {
    db.prepare(
      `INSERT INTO ledger_entries (id, entry_id, version, action, kind, category, happened_on, concept, amount_cents, method, reason, actor_user_id, actor_name, occurred_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, row.entryId, row.version, row.action, row.kind, row.category, row.date, row.concept, row.amountCents, row.method, row.reason, op.actor.id, op.actor.name, clock())
  }
  function record<E extends 'created' | 'corrected' | 'removed'>(op: Operation, what: E, row: { entryId: string; kind: EntryKind; concept: string }, detail: LedgerAuditDetail[`expense.${E}`]) {
    const target = { kind: row.kind, id: row.entryId, name: row.concept }
    if (row.kind === 'gasto') op.record(`expense.${what}`, target, detail as never, { kind: row.kind })
    else op.record(`income.${what}`, target, detail as never, { kind: row.kind })
  }
  function finish<R extends { status: string }>(op: Operation, ctx: OperationContext, result: R): R {
    op.flushLogs()
    if (result.status !== 'ok') deps.logger.warn('ledger.rejected', { operationId: ctx.operationId, actorId: op.actor.id, context: { reason: result.status } })
    return result
  }

  return {
    save({ id, entry, replaces }, ctx = {}) {
      const op = operation(ctx, 'ledger.manage')
      const result = inTransaction(db, (): LedgerSaveResult => {
        const checked = checkEntry(entry, dateOf(clock()))
        const saved = savedAs(id)
        if (saved) {
          const same =
            saved.action === (replaces ? 'correccion' : 'alta') &&
            saved.actorId === op.actor.id &&
            saved.kind === entry.kind &&
            (!replaces || (saved.entryId === replaces.entryId && saved.version === replaces.version + 1)) &&
            checked.ok &&
            sameValues(saved, checked.values)
          return { status: same ? 'ok' : 'already-saved' }
        }
        if (!checked.ok) return { status: 'invalid', fields: checked.fields }
        const { values } = checked
        if (!replaces) {
          insert(op, id, { ...values, entryId: id, version: 1, action: 'alta', kind: entry.kind, reason: null })
          record(op, 'created', { entryId: id, kind: entry.kind, concept: values.concept }, values)
          return { status: 'ok' }
        }
        const last = current(replaces.entryId, replaces.version)
        if (last?.kind !== entry.kind) return { status: 'changed' }
        if (sameValues(last, values)) return { status: 'ok' }
        insert(op, id, { ...last, ...values, version: last.version + 1, action: 'correccion', reason: null })
        const changes = Object.fromEntries(FIELDS.filter((field) => last[field] !== values[field]).map((field) => [field, { from: last[field], to: values[field] }]))
        record(op, 'corrected', { ...last, concept: values.concept }, { changes })
        return { status: 'ok' }
      })
      return finish(op, ctx, result)
    },

    remove({ id, entryId, version, reason: written }, ctx = {}) {
      const op = operation(ctx, 'ledger.manage')
      const reason = written.trim()
      const result = inTransaction(db, (): LedgerRemoveResult => {
        const saved = savedAs(id)
        if (saved) {
          const same = saved.action === 'baja' && saved.actorId === op.actor.id && saved.entryId === entryId && saved.version === version + 1 && saved.reason === reason
          return { status: same ? 'ok' : 'already-saved' }
        }
        const problem = removalProblem(written)
        if (problem) return { status: 'invalid', fields: { reason: problem } }
        const last = current(entryId, version)
        if (!last) return { status: 'changed' }
        insert(op, id, { ...last, version: last.version + 1, action: 'baja', reason })
        record(op, 'removed', last, { ...valuesOf(last), reason })
        return { status: 'ok' }
      })
      return finish(op, ctx, result)
    }
  }
}
