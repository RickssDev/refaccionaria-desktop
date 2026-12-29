import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildChannels } from '../../bootstrap'
import { catalogBase, type CatalogBase } from '../../catalog/test-support'
import { newId } from '../../db/ids'
import { registerChannels } from '../registry'

let base: CatalogBase
let productId: string
let call: (name: string, ...args: unknown[]) => Promise<{ ok: boolean; data?: Record<string, unknown>; error?: { code: string } }>

beforeEach(async () => {
  base = await catalogBase()
  const setup = buildChannels({ status: { version: '0.4.0', schemaVersion: 4, state: 'ready' }, db: base.db, logger: base.logger, quit: () => undefined })
  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  registerChannels(setup.definitions, {
    ipc: { handle: (name, listener) => void handlers.set(name, listener) },
    logger: base.logger,
    getSession: setup.getSession,
    isTrustedSender: () => true,
    onDenied: setup.onDenied
  })
  setup.sessions!.start({ userId: base.adminId, role: 'admin', mustChangePassword: false })
  call = async (name, ...args) => {
    const handler = handlers.get(name)
    expect(handler, `falta el canal ${name}`).toBeDefined()
    return (await handler!({}, ...args)) as Awaited<ReturnType<typeof call>>
  }
  productId = (await call('catalog:create-product', { product: base.product(), accepted: false })).data!.id as string
})
afterEach(() => base.db.close())

const entry = { kind: 'entrada', quantity: '6', cost: '', note: '' }
const save = (over: object = {}) => call('stock:save-movement', { id: newId(), productId, accepted: true, movement: entry, ...over })

describe('canales stock:* (CA6, CA12)', () => {
  it('registra y devuelve el historial en data', async () => {
    expect((await save()).data).toEqual({ status: 'ok', stockMilli: 6000 })
    expect((await save({ accepted: false, movement: { ...entry, cost: '999' } })).data).toEqual({ status: 'confirm', warnings: ['cost-above-price'] })
    expect((await call('stock:history', { productId })).data).toMatchObject({ next: null, movements: [{ kind: 'entrada', changeMilli: 6000, beforeMilli: null }] })
  })

  it('rechaza tipos, argumentos de más y lo que pasa del tope, sin tocar la base (TM5, TM8)', async () => {
    const bad: object[] = [
      { id: 'x' },
      { id: undefined },
      { productId: "' OR 1=1 --" },
      { accepted: 'sí' },
      { actorName: 'Otra' },
      { occurredAt: 1 },
      { movement: { ...entry, quantity: 6 } },
      { movement: { ...entry, quantity: '1'.repeat(1001) } },
      { movement: { ...entry, note: 'a'.repeat(1001) } },
      { movement: { ...entry, changeMilli: 5 } },
      { movement: { ...entry, kind: 'venta' } },
      { movement: { kind: 'cancelacion', quantity: '1', note: '' } },
      { movement: { kind: 'devolucion', quantity: '1', note: '' } },
      { movement: { kind: 'entrada', quantity: '6', note: '' } },
      { movement: { kind: 'conteo', quantity: '6', note: '', cost: '1' } },
      { movement: { kind: 'merma', quantity: '6', note: '', cost: '' } },
      { movement: null }
    ]
    for (const over of bad) expect(await save(over), JSON.stringify(over).slice(0, 80)).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } })
    for (const input of [{}, { productId: 'x' }, { productId, before: 0 }, { productId, before: 1.5 }, { productId, before: '9' }, { productId, limit: 9999 }])
      expect(await call('stock:history', input), JSON.stringify(input)).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } })
    expect(base.count('stock_movements')).toBe(0)
  })

  it('un texto entre su límite y el tope vuelve con el error en su campo', async () => {
    expect((await save({ movement: { ...entry, quantity: '9'.repeat(1000), note: 'n'.repeat(201) } })).data).toEqual({ status: 'invalid', fields: { quantity: 'El máximo es 99,999.', note: 'Usa como máximo 200 caracteres.' } })
  })

  it('comillas, instrucciones y marcado en la nota se guardan literales (TM6)', async () => {
    const note = `<img src=x onerror=alert(1)> '); DROP TABLE stock_movements; -- "`
    expect((await save({ movement: { ...entry, note } })).data).toMatchObject({ status: 'ok' })
    expect((await call('stock:history', { productId })).data).toMatchObject({ movements: [{ note }] })
    expect(base.count('stock_movements')).toBe(1)
  })
})
