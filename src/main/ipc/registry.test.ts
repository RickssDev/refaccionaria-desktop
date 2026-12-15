import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import type { Logger, LogFields } from '../logging/logger'
import { defineChannel, registerChannels, type ChannelDefinition, type IpcLike, type Session } from './registry'

type Handler = (event: unknown, ...args: unknown[]) => unknown

function fakeIpc() {
  const handlers = new Map<string, Handler>()
  const ipc: IpcLike = { handle: (name, listener) => void handlers.set(name, listener) }
  const invoke = async (name: string, ...args: unknown[]) => {
    const handler = handlers.get(name)
    if (!handler) throw new Error(`sin handler ${name}`)
    return handler({}, ...args)
  }
  return { ipc, invoke, handlers }
}

function recordingLogger() {
  const entries: { level: string; message: string; fields?: LogFields }[] = []
  const at = (level: string) => (message: string, fields?: LogFields) => void entries.push({ level, message, fields })
  const logger: Logger = { level: 'debug', debug: at('debug'), info: at('info'), warn: at('warn'), error: at('error') }
  return { logger, entries }
}

const allowed = ['test:sumar', 'test:admin', 'test:falla'] as const

function setup(definitions: ChannelDefinition[], session: Session | null = null) {
  const { ipc, invoke, handlers } = fakeIpc()
  const { logger, entries } = recordingLogger()
  registerChannels(definitions, { ipc, logger, getSession: () => session, allowed })
  return { invoke, handlers, entries }
}

const sumar = vi.fn((input: { a: number; b: number }) => input.a + input.b)
const sumarChannel = defineChannel({
  name: 'test:sumar',
  access: 'public',
  input: z.object({ a: z.number().int(), b: z.number().int() }).strict(),
  handler: sumar
})

describe('registro de canales IPC', () => {
  it('rechaza registrar un canal sin regla de acceso (CA10, TM6)', () => {
    const sinRegla = { name: 'test:sumar', input: z.undefined(), handler: () => 1 } as unknown as ChannelDefinition
    const { ipc } = fakeIpc()
    const { logger } = recordingLogger()
    expect(() => registerChannels([sinRegla], { ipc, logger, getSession: () => null, allowed })).toThrow('canal test:sumar sin regla de acceso')
  })

  it('rechaza un canal que no está en la lista cerrada (P20)', () => {
    const extra = defineChannel({ name: 'test:otro', access: 'public', input: z.undefined(), handler: () => 1 })
    const { ipc } = fakeIpc()
    const { logger } = recordingLogger()
    expect(() => registerChannels([extra], { ipc, logger, getSession: () => null, allowed })).toThrow('test:otro')
  })

  it('ejecuta el handler con entrada válida y devuelve { ok, data }', async () => {
    const { invoke } = setup([sumarChannel])
    await expect(invoke('test:sumar', { a: 2, b: 3 })).resolves.toEqual({ ok: true, data: 5 })
  })

  it('rechaza entrada inválida sin llamar al handler ni dar detalles, y lo registra (CA9, TM4)', async () => {
    sumar.mockClear()
    const { invoke, entries } = setup([sumarChannel])
    for (const bad of [{ a: '2', b: 3 }, { a: 1, b: 2, extra: true }, 'DROP TABLE x', undefined]) {
      const result = (await invoke('test:sumar', bad)) as { ok: boolean; error: { code: string; operationId: string } }
      expect(result).toEqual({ ok: false, error: { code: 'INVALID_INPUT', operationId: expect.any(String) } })
      const rejected = entries.find((e) => e.fields?.operationId === result.error.operationId)
      expect(rejected).toMatchObject({ level: 'warn', message: 'ipc.rejected', fields: { context: { channel: 'test:sumar', code: 'INVALID_INPUT' } } })
    }
    expect(sumar).not.toHaveBeenCalled()
  })

  it('rechaza argumentos de más', async () => {
    const { invoke } = setup([sumarChannel])
    await expect(invoke('test:sumar', { a: 1, b: 2 }, 'extra')).resolves.toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } })
  })

  it('convierte una excepción del handler en INTERNAL sin mensaje, ruta ni SQL (TM5)', async () => {
    const falla = defineChannel({
      name: 'test:falla',
      access: 'public',
      input: z.undefined(),
      handler: () => {
        throw new Error('SQLITE_ERROR near "SELECT * FROM salarios" at C:\\Users\\x\\refaccionaria.sqlite')
      }
    })
    const { invoke, entries } = setup([falla])
    const result = await invoke('test:falla')
    expect(result).toEqual({ ok: false, error: { code: 'INTERNAL', operationId: expect.any(String) } })
    expect(JSON.stringify(result)).not.toMatch(/SELECT|salarios|Users|sqlite/i)
    expect(entries.some((e) => e.level === 'error' && e.message === 'ipc.failed')).toBe(true)
  })

  it('niega un canal con roles cuando no hay sesión o el rol no está permitido (P9)', async () => {
    const admin = defineChannel({ name: 'test:admin', access: ['admin'], input: z.undefined(), handler: () => 'ok' })
    await expect(setup([admin]).invoke('test:admin')).resolves.toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } })
    await expect(setup([admin], { userId: 'u2', role: 'empleado', mustChangePassword: false }).invoke('test:admin')).resolves.toMatchObject({
      ok: false,
      error: { code: 'FORBIDDEN' }
    })
    await expect(setup([admin], { userId: 'u1', role: 'admin', mustChangePassword: false }).invoke('test:admin')).resolves.toEqual({ ok: true, data: 'ok' })
  })

  it('da un operationId distinto a cada llamada', async () => {
    const { invoke } = setup([sumarChannel])
    const a = (await invoke('test:sumar', null)) as { error: { operationId: string } }
    const b = (await invoke('test:sumar', null)) as { error: { operationId: string } }
    expect(a.error.operationId).not.toBe(b.error.operationId)
  })

  it('los canales de la app declaran regla de acceso y son exactamente CHANNELS (CA7, CA10)', async () => {
    const { appChannels } = await import('./channels/app')
    const { CHANNELS } = await import('@shared/ipc/channels')
    expect(appChannels.map((c) => c.name).sort()).toEqual([...CHANNELS].sort())
    for (const channel of appChannels) expect(channel.access).toBe('public')
  })

  it('con un logger que lanza sigue respondiendo un error con código y operationId, sin mensaje (CA9, TM5)', async () => {
    const { ipc, invoke } = fakeIpc()
    const boom = () => {
      throw new Error('disco lleno')
    }
    const logger: Logger = { level: 'debug', debug: boom, info: boom, warn: boom, error: boom }
    const fallaChannel = defineChannel({ name: 'test:falla', access: 'public', input: z.undefined(), handler: boom })
    registerChannels([sumarChannel, fallaChannel], { ipc, logger, getSession: () => null, allowed })
    for (const call of [invoke('test:falla'), invoke('test:sumar', { a: 'x' })]) {
      const result = (await call) as { ok: boolean; error: Record<string, unknown> }
      expect(result.ok).toBe(false)
      expect(Object.keys(result.error).sort()).toEqual(['code', 'operationId'])
      expect(JSON.stringify(result)).not.toContain('disco lleno')
    }
  })
})
