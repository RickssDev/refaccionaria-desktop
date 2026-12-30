import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { LedgerSaveInput } from '@shared/schemas/ledger'
import { catalogBase, NOW, type CatalogBase } from '../catalog/test-support'
import { newId } from '../db/ids'
import { createLedgerService, type LedgerService } from './ledger-service'

let base: CatalogBase
let service: LedgerService
beforeEach(async () => {
  base = await catalogBase()
  service = createLedgerService(base.deps)
})
afterEach(() => base.db.close())

type Entry = LedgerSaveInput['entry']
const TODAY = '2026-12-21'
const RENT: Entry = { kind: 'gasto', category: 'renta', date: '2026-12-01', concept: 'Renta de diciembre', amount: '6,500', method: 'transferencia' }
const LABOR: Entry = { kind: 'ingreso', category: 'mano-de-obra', date: TODAY, concept: 'Cambio de clutch', amount: '450', method: 'efectivo' }
const add = (entry: Entry = RENT) => {
  const id = newId()
  expect(service.save({ id, entry })).toEqual({ status: 'ok' })
  return id
}
const rows = (sql: string) => base.db.prepare(sql).all().map((r) => ({ ...r }))
const snapshot = () => [rows('SELECT * FROM ledger_entries'), rows('SELECT * FROM audit_events')]
const nothing = (run: () => unknown) => {
  const before = snapshot()
  const result = run()
  expect(snapshot()).toEqual(before)
  return result
}
const SAVED = 'SELECT seq, id, entry_id, version, action, kind, category, happened_on, concept, amount_cents, method, reason, actor_user_id, actor_name, occurred_at FROM ledger_entries ORDER BY seq'
const who = () => ({ actor_user_id: base.adminId, actor_name: 'Rosa', occurred_at: NOW })
const event = (action: string, id: string, name: string, detail: unknown, kind = 'gasto') => ({
  operation_id: 'op-1', actor_user_id: base.adminId, actor_name: 'Rosa', action, target_kind: kind, target_id: id, target_name: name, result: 'ok', detail
})

describe('anotar (010 CA1, CA11, CA13)', () => {
  it('guarda un gasto con su evento y sin datos en el log', () => {
    const id = newId()
    expect(service.save({ id, entry: { ...RENT, concept: '  Renta de diciembre ' } }, { operationId: 'op-1' })).toEqual({ status: 'ok' })
    expect(rows(SAVED)).toEqual([
      { seq: 1, id, entry_id: id, version: 1, action: 'alta', kind: 'gasto', category: 'renta', happened_on: '2026-12-01', concept: 'Renta de diciembre', amount_cents: 650_000, method: 'transferencia', reason: null, ...who() }
    ])
    expect(base.events()).toEqual([event('expense.created', id, 'Renta de diciembre', { category: 'renta', date: '2026-12-01', concept: 'Renta de diciembre', amountCents: 650_000, method: 'transferencia' })])
    expect(base.logs).toEqual([{ level: 'info', message: 'expense.created', fields: { operationId: 'op-1', actorId: base.adminId, context: { targetId: id, kind: 'gasto' } } }])
  })

  it('guarda otro ingreso con el suyo', () => {
    const id = add(LABOR)
    expect(rows(SAVED)).toMatchObject([{ kind: 'ingreso', category: 'mano-de-obra', amount_cents: 45_000 }])
    expect(base.events()).toMatchObject([{ action: 'income.created', target_kind: 'ingreso', target_id: id }])
  })

  it('confirmar dos veces anota uno solo; el mismo identificador con otros datos se rechaza (TM4)', () => {
    const id = add()
    expect(nothing(() => service.save({ id, entry: { ...RENT, concept: ' Renta de diciembre', amount: '$6,500.00' } }))).toEqual({ status: 'ok' })
    for (const over of [{ amount: '6,501' }, { concept: 'Otra renta' }, { date: TODAY }, { method: 'efectivo' }, { category: 'otro' }] as Partial<Entry>[])
      expect(nothing(() => service.save({ id, entry: { ...RENT, ...over } })), JSON.stringify(over)).toEqual({ status: 'already-saved' })
    expect(nothing(() => service.save({ id, entry: { ...LABOR } }))).toEqual({ status: 'already-saved' })
    expect(nothing(() => service.remove({ id, entryId: id, version: 1, reason: 'Se repitió' }))).toEqual({ status: 'already-saved' })
  })

  it('lo inválido vuelve con su mensaje y no guarda nada (CA9)', () => {
    expect(nothing(() => service.save({ id: newId(), entry: { ...RENT, date: '2026-12-22', amount: '0', concept: 'Tarjeta 4152313398765432' } }))).toEqual({
      status: 'invalid',
      fields: { amount: 'Debe ser mayor que $0.00.', date: 'No puede ser después de hoy.', concept: 'Quita ese número: parece el de una tarjeta.' }
    })
    expect(base.logs.at(-1)).toMatchObject({ level: 'warn', message: 'ledger.rejected', fields: { context: { reason: 'invalid' } } })
  })

  it('un empleado o nadie no puede, aunque llegue hasta aquí (TM1)', () => {
    base.enter(base.employee(), 'empleado')
    expect(() => nothing(() => service.save({ id: newId(), entry: RENT }))).toThrow(/administrador/)
    expect(() => nothing(() => service.remove({ id: newId(), entryId: newId(), version: 1, reason: 'Se repitió' }))).toThrow(/administrador/)
    base.sessions.end()
    expect(() => service.save({ id: newId(), entry: RENT })).toThrow()
    expect(rows(SAVED)).toEqual([])
  })
})

describe('corregir (010 CA3, CA11)', () => {
  it('añade una versión con lo nuevo y anota solo lo que cambió, antes y después', () => {
    const id = add()
    const next = newId()
    expect(service.save({ id: next, entry: { ...RENT, amount: '6,600.50', method: 'efectivo' }, replaces: { entryId: id, version: 1 } }, { operationId: 'op-1' })).toEqual({ status: 'ok' })
    expect(rows(SAVED)).toMatchObject([{ id, version: 1, amount_cents: 650_000 }, { id: next, entry_id: id, version: 2, action: 'correccion', amount_cents: 660_050, method: 'efectivo', reason: null, ...who() }])
    expect(base.events().at(-1)).toEqual(
      event('expense.corrected', id, 'Renta de diciembre', { changes: { amountCents: { from: 650_000, to: 660_050 }, method: { from: 'transferencia', to: 'efectivo' } } })
    )
    const all = { ...RENT, category: 'otro', date: '2026-12-02', concept: 'Renta y depósito', amount: '7000', method: 'tarjeta' }
    expect(service.save({ id: newId(), entry: all, replaces: { entryId: id, version: 2 } })).toEqual({ status: 'ok' })
    expect(base.events().at(-1)).toMatchObject({
      target_name: 'Renta y depósito',
      detail: { changes: { category: { from: 'renta', to: 'otro' }, date: { from: '2026-12-01', to: '2026-12-02' }, concept: { from: 'Renta de diciembre', to: 'Renta y depósito' }, amountCents: { to: 700_000 }, method: { to: 'tarjeta' } } }
    })
  })

  it('repetir la misma corrección no la guarda otra vez; sin cambios no guarda nada', () => {
    const id = add(LABOR)
    const input = { id: newId(), entry: { ...LABOR, amount: '500' }, replaces: { entryId: id, version: 1 } }
    expect(service.save(input)).toEqual({ status: 'ok' })
    expect(base.events().at(-1)).toMatchObject({ action: 'income.corrected' })
    expect(nothing(() => service.save(input))).toEqual({ status: 'ok' })
    expect(nothing(() => service.save({ ...input, replaces: undefined }))).toEqual({ status: 'already-saved' })
    expect(nothing(() => service.save({ ...input, id: newId(), replaces: { entryId: id, version: 2 } }))).toEqual({ status: 'ok' })
  })

  it('no pisa un cambio que no se había visto, ni cambia de gasto a ingreso (TM4)', () => {
    const id = add()
    const over = (version: number, entry: Entry = { ...RENT, amount: '1' }) => nothing(() => service.save({ id: newId(), entry, replaces: { entryId: id, version } }))
    expect(over(2)).toEqual({ status: 'changed' })
    expect(service.save({ id: newId(), entry: { ...RENT, amount: '2' }, replaces: { entryId: id, version: 1 } })).toEqual({ status: 'ok' })
    expect(over(1)).toEqual({ status: 'changed' })
    expect(over(2, LABOR)).toEqual({ status: 'changed' })
    expect(nothing(() => service.save({ id: newId(), entry: RENT, replaces: { entryId: newId(), version: 1 } }))).toEqual({ status: 'changed' })
    expect(over(2, { ...RENT, amount: '' })).toMatchObject({ status: 'invalid', fields: { amount: 'Escribe cuánto fue.' } })
  })
})

describe('quitar (010 CA3, CA11)', () => {
  it('conserva lo que decía, con su motivo, y ya no se corrige ni se quita', () => {
    const id = add()
    const off = { id: newId(), entryId: id, version: 1, reason: ' Se anotó dos veces ' }
    expect(service.remove(off, { operationId: 'op-1' })).toEqual({ status: 'ok' })
    expect(rows(SAVED).at(-1)).toEqual({ seq: 2, id: off.id, entry_id: id, version: 2, action: 'baja', kind: 'gasto', category: 'renta', happened_on: '2026-12-01', concept: 'Renta de diciembre', amount_cents: 650_000, method: 'transferencia', reason: 'Se anotó dos veces', ...who() })
    expect(base.events().at(-1)).toEqual(
      event('expense.removed', id, 'Renta de diciembre', { category: 'renta', date: '2026-12-01', concept: 'Renta de diciembre', amountCents: 650_000, method: 'transferencia', reason: 'Se anotó dos veces' })
    )
    expect(nothing(() => service.remove(off))).toEqual({ status: 'ok' })
    expect(nothing(() => service.remove({ ...off, reason: 'Otro motivo' }))).toEqual({ status: 'already-saved' })
    for (const version of [1, 2]) {
      expect(nothing(() => service.remove({ id: newId(), entryId: id, version, reason: 'Otra vez' }))).toEqual({ status: 'changed' })
      expect(nothing(() => service.save({ id: newId(), entry: { ...RENT, amount: '1' }, replaces: { entryId: id, version } }))).toEqual({ status: 'changed' })
    }
  })

  it('sin motivo no quita nada', () => {
    const id = add(LABOR)
    expect(nothing(() => service.remove({ id: newId(), entryId: id, version: 1, reason: ' ' }))).toEqual({ status: 'invalid', fields: { reason: 'Escribe por qué se quita.' } })
    expect(service.remove({ id: newId(), entryId: id, version: 1, reason: 'No se cobró' })).toEqual({ status: 'ok' })
    expect(base.events().at(-1)).toMatchObject({ action: 'income.removed', target_kind: 'ingreso', detail: { reason: 'No se cobró' } })
  })
})

it('si el evento no se puede registrar, no se guarda nada (010 CA11, TM3)', () => {
  const id = add()
  base.db.exec("CREATE TRIGGER falla BEFORE INSERT ON audit_events BEGIN SELECT RAISE(ABORT, 'sin bitácora'); END")
  const before = snapshot()
  const logs = base.logs.length
  expect(() => service.save({ id: newId(), entry: LABOR })).toThrow(/sin bitácora/)
  expect(() => service.save({ id: newId(), entry: { ...RENT, amount: '1' }, replaces: { entryId: id, version: 1 } })).toThrow(/sin bitácora/)
  expect(() => service.remove({ id: newId(), entryId: id, version: 1, reason: 'Se repitió' })).toThrow(/sin bitácora/)
  expect(snapshot()).toEqual(before)
  expect(base.logs).toHaveLength(logs)
})
