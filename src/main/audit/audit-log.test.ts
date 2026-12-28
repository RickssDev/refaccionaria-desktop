import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { bundledMigrations, migrate } from '../db/migrator'
import { appendAudit, AUDIT_PAGE_MAX, listAudit, type AuditEntry } from './audit-log'

let db: DatabaseSync
beforeEach(async () => {
  db = new DatabaseSync(':memory:')
  await migrate(db, bundledMigrations(), { backupsDir: 'no-se-usa' })
})
afterEach(() => db.close())

const base: AuditEntry = { actorUserId: 'u-admin', actorName: 'Rosa', action: 'user.created', targetUserId: 'u-2', targetName: 'Luis', result: 'ok' }
const count = () => (db.prepare('SELECT COUNT(*) AS n FROM audit_events').get() as { n: number }).n

describe('bitácora (CA13, CA14, TM6)', () => {
  it('anexa un evento con quién, qué, sobre quién, resultado, cuándo y operation_id', () => {
    const at = Date.UTC(2026, 11, 14, 9, 30)
    const id = appendAudit(db, { ...base, operationId: 'op-1', detail: { from: 'empleado', to: 'admin' } }, at)
    const row = db.prepare('SELECT * FROM audit_events WHERE id = ?').get(id) as Record<string, unknown>
    expect(row).toMatchObject({
      occurred_at: at,
      operation_id: 'op-1',
      actor_user_id: 'u-admin',
      actor_name: 'Rosa',
      action: 'user.created',
      target_user_id: 'u-2',
      target_name: 'Luis',
      result: 'ok'
    })
    expect(JSON.parse(row.detail as string)).toEqual({ from: 'empleado', to: 'admin' })
  })

  it('un detalle ilegible no impide abrir la bitácora (005 TM8)', () => {
    db.prepare("INSERT INTO audit_events (id, occurred_at, actor_name, action, result, detail) VALUES ('roto', 5, 'X', 'user.created', 'ok', '{roto'), ('lista', 6, 'X', 'user.created', 'ok', '[1]')").run()
    appendAudit(db, { ...base, detail: { to: 'admin' } }, 7)
    expect(listAudit(db).events.map((e) => e.detail)).toEqual([{ to: 'admin' }, null, null])
  })

  it('guarda el tipo y el id del producto, modelo o categoría (CA14, TM4)', () => {
    const id = appendAudit(db, { actorUserId: 'u-admin', actorName: 'Rosa', action: 'product.created', targetKind: 'producto', targetId: 'p-1', targetName: '0001 · Balata', result: 'ok' })
    expect(db.prepare('SELECT target_kind, target_id, target_user_id, target_name FROM audit_events WHERE id = ?').get(id)).toEqual({
      target_kind: 'producto',
      target_id: 'p-1',
      target_user_id: null,
      target_name: '0001 · Balata'
    })
    const profile = appendAudit(db, base)
    expect(db.prepare('SELECT target_kind, target_id, target_user_id FROM audit_events WHERE id = ?').get(profile)).toEqual({ target_kind: null, target_id: null, target_user_id: 'u-2' })
  })

  it('se anexa dentro de la transacción del llamador: si esta se revierte, no queda el evento', () => {
    db.exec('BEGIN')
    appendAudit(db, base)
    db.exec('ROLLBACK')
    expect(count()).toBe(0)
  })

  it('rechaza un detalle con claves de contraseña (CA10)', () => {
    expect(() => appendAudit(db, { ...base, detail: { temporaryPassword: 'x' } })).toThrow()
    expect(() => appendAudit(db, { ...base, detail: { nested: { contraseña: 'x' } } })).toThrow()
    expect(count()).toBe(0)
  })

  it('la base rechaza modificar o borrar eventos (TM6)', () => {
    appendAudit(db, base)
    expect(() => db.exec("UPDATE audit_events SET actor_name = 'otro'")).toThrow(/solo anexado/)
    expect(() => db.exec('DELETE FROM audit_events')).toThrow(/solo anexado/)
    expect(count()).toBe(1)
  })

  it('lista del más reciente al más antiguo, también con el mismo instante (CA14)', () => {
    const at = Date.UTC(2026, 11, 14)
    const a = appendAudit(db, { ...base, action: 'a' }, at)
    const b = appendAudit(db, { ...base, action: 'b' }, at)
    const c = appendAudit(db, { ...base, action: 'c' }, at + 1000)
    const { events, next } = listAudit(db)
    expect(events.map((e) => e.id)).toEqual([c, b, a])
    expect(events[0]).toEqual({ id: c, occurredAt: at + 1000, actorName: 'Rosa', action: 'c', targetName: 'Luis', result: 'ok', detail: null })
    expect(next).toBeNull()
  })

  it('pagina con `before` y `limit`, y no devuelve más de 100 por página', () => {
    const at = Date.UTC(2026, 11, 14)
    const ids = Array.from({ length: 120 }, (_, i) => appendAudit(db, { ...base, action: `e${i}` }, at + i))
    const first = listAudit(db, { limit: 2 })
    expect(first.events.map((e) => e.id)).toEqual([ids[119], ids[118]])
    expect(first.next).toBe(ids[118])
    const second = listAudit(db, { limit: 2, before: first.next! })
    expect(second.events.map((e) => e.id)).toEqual([ids[117], ids[116]])
    const big = listAudit(db, { limit: 500 })
    expect(big.events).toHaveLength(AUDIT_PAGE_MAX)
    expect(big.next).toBe(ids[20])
    const last = listAudit(db, { limit: 100, before: ids[20]! })
    expect(last.events).toHaveLength(20)
    expect(last.next).toBeNull()
  })
})
