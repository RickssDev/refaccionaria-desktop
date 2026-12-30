import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildChannels } from '../../bootstrap'
import { catalogBase, type CatalogBase } from '../../catalog/test-support'
import { newId } from '../../db/ids'
import { registerChannels } from '../registry'

let base: CatalogBase
let as: (role: 'admin' | 'empleado' | null) => void
let call: (name: string, ...args: unknown[]) => Promise<{ ok: boolean; data?: Record<string, unknown>; error?: { code: string } }>
beforeEach(async () => {
  base = await catalogBase()
  const setup = buildChannels({ status: { version: '0.10.0', schemaVersion: 7, state: 'ready' }, db: base.db, logger: base.logger, quit: () => undefined })
  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  registerChannels(setup.definitions, {
    ipc: { handle: (name, listener) => void handlers.set(name, listener) },
    logger: base.logger,
    getSession: setup.getSession,
    isTrustedSender: () => true,
    onDenied: setup.onDenied
  })
  const luis = base.employee()
  as = (role) => (role ? setup.sessions!.start({ userId: role === 'admin' ? base.adminId : luis, role, mustChangePassword: false }) : setup.sessions!.end())
  call = async (name, ...args) => {
    const handler = handlers.get(name)
    expect(handler, `falta el canal ${name}`).toBeDefined()
    return (await handler!({}, ...args)) as Awaited<ReturnType<typeof call>>
  }
  as('admin')
})
afterEach(() => base.db.close())

const entry = (over: object = {}) => ({ kind: 'gasto', category: 'renta', date: '2026-12-01', concept: 'Renta', amount: '6500', method: 'efectivo', ...over })
const DAY = { from: '2026-12-01', to: '2026-12-01' }
const INVALID = { ok: false, error: { code: 'INVALID_INPUT' } }
const FORBIDDEN = { ok: false, error: { code: 'FORBIDDEN' } }
const saved = () => base.db.prepare('SELECT COUNT(*) AS n FROM ledger_entries').get()

describe('canales ledger:* (010 CA8, CA9)', () => {
  it('anotar, ver, corregir y quitar', async () => {
    const id = newId()
    expect((await call('ledger:save', { id, entry: entry() })).data).toEqual({ status: 'ok' })
    expect((await call('ledger:get', DAY)).data).toMatchObject({ status: 'ok', ...DAY, totals: { expensesCents: 650_000 }, entries: [{ entryId: id, version: 1 }], next: null })
    expect((await call('ledger:save', { id: newId(), entry: entry({ amount: '6600' }), replaces: { entryId: id, version: 1 } })).data).toEqual({ status: 'ok' })
    expect((await call('ledger:remove', { id: newId(), entryId: id, version: 2, reason: 'Se repitió' })).data).toEqual({ status: 'ok' })
    expect((await call('ledger:list', { ...DAY, before: { date: '2026-12-02', seq: 1 } })).data).toMatchObject({ entries: [{ version: 3, removed: { reason: 'Se repitió' } }], next: null })
    expect((await call('ledger:get', { period: 'mes' })).data).toMatchObject({ status: 'ok' })
  })

  it('sin permiso no recibe ni un importe, no guarda nada y queda en la bitácora (TM1)', async () => {
    await call('ledger:save', { id: newId(), entry: entry({ amount: '4321.09' }) })
    const attempts: [string, object][] = [
      ['ledger:get', { period: 'mes' }],
      ['ledger:list', { ...DAY, before: { date: '2026-12-02', seq: 1 } }],
      ['ledger:save', { id: newId(), entry: entry() }],
      ['ledger:remove', { id: newId(), entryId: newId(), version: 1, reason: 'Se repitió' }]
    ]
    for (const who of ['empleado', null] as const) {
      as(who)
      for (const [name, input] of attempts) {
        const result = await call(name, input)
        expect(result, `${who} ${name}`).toMatchObject(FORBIDDEN)
        expect(JSON.stringify(result)).not.toContain('432109')
      }
    }
    expect(saved()).toEqual({ n: 1 })
    expect(base.events().filter((e) => e.action === 'access.denied').map((e) => (e.detail as { channel: string }).channel)).toEqual([...attempts, ...attempts].map(([name]) => name))
  })

  it('rechaza formas que la pantalla nunca manda (TM6)', async () => {
    const bad: object[] = [
      {}, { id: 'x', entry: entry() }, { id: newId() }, { id: newId(), entry: entry(), extra: 1 }, { id: newId(), entry: entry({ amountCents: 1 }) }, { id: newId(), entry: entry({ kind: 'nómina' }) },
      { id: newId(), entry: entry({ amount: 6500 }) }, { id: newId(), entry: entry({ concept: 'x'.repeat(1001) }) }, { id: newId(), entry: entry({ amount: '1'.repeat(101) }) }, { id: newId(), entry: entry({ method: 'x'.repeat(101) }) },
      { id: newId(), entry: entry(), replaces: { entryId: 'x', version: 1 } }, { id: newId(), entry: entry(), replaces: { entryId: newId(), version: 0 } }, { id: newId(), entry: entry(), replaces: { entryId: newId(), version: 1, reason: 'x' } }
    ]
    for (const input of bad) expect(await call('ledger:save', input), JSON.stringify(input).slice(0, 80)).toMatchObject(INVALID)
    const reads: object[] = [{}, { period: 'año' }, { period: 'mes', ...DAY }, { from: DAY.from }, { from: 1, to: 2 }, { from: 'x'.repeat(101), to: DAY.to }]
    for (const input of reads) expect(await call('ledger:get', input), JSON.stringify(input).slice(0, 80)).toMatchObject(INVALID)
    for (const input of [{ ...DAY }, { ...DAY, before: { date: 'ayer', seq: 1 } }, { ...DAY, before: { date: DAY.from, seq: 0 } }, { from: 'x', to: 'y', before: { date: DAY.from, seq: 1 } }]) expect(await call('ledger:list', input), JSON.stringify(input)).toMatchObject(INVALID)
    for (const input of [{ id: newId(), entryId: newId(), version: 1 }, { id: newId(), entryId: newId(), version: 1, reason: 'x'.repeat(1001) }]) expect(await call('ledger:remove', input)).toMatchObject(INVALID)
    expect(saved()).toEqual({ n: 0 })
  })

  it('un texto con instrucciones se guarda como texto, y lo que pasa del límite vuelve con mensaje', async () => {
    const concept = `Luz'); DROP TABLE ledger_entries; --`
    expect((await call('ledger:save', { id: newId(), entry: entry({ concept }) })).data).toEqual({ status: 'ok' })
    expect((await call('ledger:get', DAY)).data).toMatchObject({ entries: [{ concept }] })
    expect((await call('ledger:save', { id: newId(), entry: entry({ concept: 'x'.repeat(101), category: 'mano-de-obra' }) })).data).toMatchObject({ status: 'invalid', fields: { category: 'Elige un tipo.' } })
    expect((await call('ledger:get', { from: '2026-12-02', to: '2026-12-01' })).data).toMatchObject({ status: 'invalid' })
    expect(saved()).toEqual({ n: 1 })
  })
})
