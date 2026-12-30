import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import type { Logger, LogFields } from '../logging/logger'
import { createExclusiveGate, defineChannel, registerChannels, type ChannelDefinition, type IpcLike, type Session } from './registry'

type Handler = (event: unknown, ...args: unknown[]) => unknown

function fakeIpc() {
  const handlers = new Map<string, Handler>()
  const ipc: IpcLike = { handle: (name, listener) => void handlers.set(name, listener) }
  const invokeFrom = async (event: unknown, name: string, ...args: unknown[]) => {
    const handler = handlers.get(name)
    if (!handler) throw new Error(`sin handler ${name}`)
    return handler(event, ...args)
  }
  const invoke = (name: string, ...args: unknown[]) => invokeFrom(TRUSTED, name, ...args)
  return { ipc, invoke, invokeFrom, handlers }
}

function recordingLogger() {
  const entries: { level: string; message: string; fields?: LogFields }[] = []
  const at = (level: string) => (message: string, fields?: LogFields) => void entries.push({ level, message, fields })
  const logger: Logger = { level: 'debug', debug: at('debug'), info: at('info'), warn: at('warn'), error: at('error') }
  return { logger, entries }
}

const allowed = ['test:sumar', 'test:admin', 'test:falla', 'test:salir'] as const
/** Evento de la ventana principal; cualquier otro es un emisor no confiable (TM4). */
const TRUSTED = { from: 'ventana-principal' }
const isTrustedSender = (event: unknown) => event === TRUSTED

function setup(definitions: ChannelDefinition[], session: Session | null = null) {
  const { ipc, invoke, invokeFrom, handlers } = fakeIpc()
  const { logger, entries } = recordingLogger()
  const onDenied = vi.fn()
  registerChannels(definitions, { ipc, logger, getSession: () => session, allowed, isTrustedSender, onDenied })
  return { invoke, invokeFrom, handlers, entries, onDenied }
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
    expect(() => registerChannels([sinRegla], { ipc, logger, getSession: () => null, allowed, isTrustedSender })).toThrow('canal test:sumar sin regla de acceso')
  })

  it('rechaza un canal que no está en la lista cerrada (P20)', () => {
    const extra = defineChannel({ name: 'test:otro', access: 'public', input: z.undefined(), handler: () => 1 })
    const { ipc } = fakeIpc()
    const { logger } = recordingLogger()
    expect(() => registerChannels([extra], { ipc, logger, getSession: () => null, allowed, isTrustedSender })).toThrow('test:otro')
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
    const { createAuthChannels } = await import('./channels/auth')
    const { createUsersChannels } = await import('./channels/users')
    const { createAuditChannels } = await import('./channels/audit')
    const { createCatalogChannels } = await import('./channels/catalog')
    const { createStockChannels } = await import('./channels/stock')
    const { createSalesChannels } = await import('./channels/sales')
    const { createLedgerChannels } = await import('./channels/ledger')
    const { createBackupChannels } = await import('./channels/backups')
    const { CHANNELS } = await import('@shared/ipc/channels')
    // Las fábricas solo arman las definiciones; los servicios no se usan aquí.
    const all = [...appChannels, ...createAuthChannels({} as never), ...createUsersChannels({} as never), ...createAuditChannels({} as never), ...createCatalogChannels({} as never), ...createStockChannels({} as never), ...createSalesChannels({} as never), ...createLedgerChannels({} as never), ...createBackupChannels({} as never)]
    expect(all.map((c) => c.name).sort()).toEqual([...CHANNELS].sort())
    for (const channel of all) expect(channel.access === 'public' || (Array.isArray(channel.access) && channel.access.length > 0)).toBe(true)
    for (const channel of appChannels) expect(channel.access).toBe('public')
  })

  it('con un logger que lanza sigue respondiendo un error con código y operationId, sin mensaje (CA9, TM5)', async () => {
    const { ipc, invoke } = fakeIpc()
    const boom = () => {
      throw new Error('disco lleno')
    }
    const logger: Logger = { level: 'debug', debug: boom, info: boom, warn: boom, error: boom }
    const fallaChannel = defineChannel({ name: 'test:falla', access: 'public', input: z.undefined(), handler: boom })
    registerChannels([sumarChannel, fallaChannel], { ipc, logger, getSession: () => null, allowed, isTrustedSender })
    for (const call of [invoke('test:falla'), invoke('test:sumar', { a: 'x' })]) {
      const result = (await call) as { ok: boolean; error: Record<string, unknown> }
      expect(result.ok).toBe(false)
      expect(Object.keys(result.error).sort()).toEqual(['code', 'operationId'])
      expect(JSON.stringify(result)).not.toContain('disco lleno')
    }
  })

  describe('controles de la spec 002', () => {
    const admin = defineChannel({ name: 'test:admin', access: ['admin'], input: z.undefined(), handler: vi.fn(() => 'ok') })
    const salir = defineChannel({ name: 'test:salir', access: ['admin', 'empleado'], allowPendingPassword: true, input: z.undefined(), handler: () => 'fuera' })
    const adminSession: Session = { userId: 'u1', role: 'admin', mustChangePassword: false }

    it('rechaza a un emisor que no es la ventana principal sin ejecutar el handler, y lo registra (TM4)', async () => {
      const handler = vi.fn(() => 5)
      const channel = defineChannel({ name: 'test:sumar', access: 'public', input: z.undefined(), handler })
      const { invokeFrom, entries } = setup([channel, admin], adminSession)
      for (const event of [{}, { sender: 'otra-ventana' }, null]) {
        await expect(invokeFrom(event, 'test:sumar')).resolves.toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } })
        await expect(invokeFrom(event, 'test:admin')).resolves.toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } })
      }
      expect(handler).not.toHaveBeenCalled()
      const untrusted = entries.filter((e) => e.message === 'ipc.untrusted-sender')
      expect(untrusted).toHaveLength(6)
      expect(untrusted[0]).toMatchObject({ level: 'warn', fields: { context: { channel: 'test:sumar' } } })
    })

    it('un emisor que hace fallar la comprobación se trata como no confiable', async () => {
      const { ipc, invokeFrom } = fakeIpc()
      const { logger } = recordingLogger()
      registerChannels([sumarChannel], {
        ipc,
        logger,
        getSession: () => null,
        allowed,
        isTrustedSender: () => {
          throw new Error('senderFrame destruido')
        }
      })
      await expect(invokeFrom(TRUSTED, 'test:sumar', { a: 1, b: 2 })).resolves.toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } })
    })

    it('con la contraseña pendiente solo pasan los canales marcados (TM3, CA6)', async () => {
      const pending: Session = { userId: 'u2', role: 'admin', mustChangePassword: true }
      const { invoke, onDenied, entries } = setup([admin, salir, sumarChannel], pending)
      await expect(invoke('test:admin')).resolves.toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } })
      await expect(invoke('test:salir')).resolves.toEqual({ ok: true, data: 'fuera' })
      // Los canales públicos (estado, salir de la app) siguen disponibles.
      await expect(invoke('test:sumar', { a: 1, b: 1 })).resolves.toEqual({ ok: true, data: 2 })
      expect(onDenied).toHaveBeenCalledWith(expect.objectContaining({ channel: 'test:admin', session: pending, reason: 'password-change-required' }))
      expect(entries).toContainEqual(
        expect.objectContaining({ message: 'access.denied', fields: expect.objectContaining({ actorId: 'u2', context: { channel: 'test:admin', reason: 'password-change-required' } }) })
      )
    })

    it('un rechazo por permiso llama a onDenied y deja access.denied en el log (CA9, CA13, OB1.a)', async () => {
      const empleado: Session = { userId: 'u3', role: 'empleado', mustChangePassword: false }
      const { invoke, onDenied, entries } = setup([admin], empleado)
      const result = (await invoke('test:admin')) as { error: { operationId: string } }
      expect(onDenied).toHaveBeenCalledWith({ channel: 'test:admin', session: empleado, operationId: result.error.operationId, reason: 'role' })
      expect(entries).toContainEqual({
        level: 'warn',
        message: 'access.denied',
        fields: { operationId: result.error.operationId, actorId: 'u3', context: { channel: 'test:admin', reason: 'role' } }
      })
      const sinSesion = setup([admin], null)
      await sinSesion.invoke('test:admin')
      expect(sinSesion.onDenied).toHaveBeenCalledWith(expect.objectContaining({ session: null, reason: 'role' }))
    })

    it('si onDenied falla, la respuesta sigue siendo FORBIDDEN', async () => {
      const { ipc, invoke } = fakeIpc()
      const { logger } = recordingLogger()
      registerChannels([admin], {
        ipc,
        logger,
        getSession: () => null,
        allowed,
        isTrustedSender,
        onDenied: () => {
          throw new Error('base bloqueada')
        }
      })
      await expect(invoke('test:admin')).resolves.toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } })
    })
  })

  describe('modo exclusivo al restaurar (005 CA8, TM12)', () => {
    const gated = (definitions: ChannelDefinition[], wait?: (ms: number) => Promise<void>) => {
      const { ipc, invoke } = fakeIpc()
      const { logger, entries } = recordingLogger()
      const gate = createExclusiveGate(wait ? { wait } : {})
      registerChannels(definitions, { ipc, logger, getSession: () => null, allowed: [...allowed, 'app:get-status'], isTrustedSender, gate })
      return { invoke, gate, entries }
    }
    const never = () => new Promise<void>(() => undefined)
    /** Un handler que se queda a medias hasta que el test lo suelta. */
    const held = (name: string) => {
      let release!: () => void
      const done = new Promise<void>((r) => (release = r))
      const order: string[] = []
      const channel = defineChannel({ name, access: 'public', input: z.undefined(), handler: async () => { await done; order.push('handler') } })
      return { channel, order, release }
    }

    it('espera a las llamadas en curso y rechaza las nuevas con BUSY sin ejecutar su handler', async () => {
      const slow = held('test:salir')
      const handler = vi.fn(() => 1)
      const other = defineChannel({ name: 'test:falla', access: 'public', input: z.undefined(), handler })
      const status = defineChannel({ name: 'app:get-status', access: 'public', input: z.undefined(), handler: () => 'aquí' })
      const { invoke, gate, entries } = gated([slow.channel, other, status], never)
      const pending = invoke('test:salir')
      const result = gate.run('op', async () => {
        slow.order.push('exclusivo')
        return 5
      })
      await expect(invoke('test:falla')).resolves.toEqual({ ok: false, error: { code: 'BUSY', operationId: expect.any(String) } })
      await expect(invoke('app:get-status')).resolves.toEqual({ ok: true, data: 'aquí' })
      expect(handler).not.toHaveBeenCalled()
      expect(entries).toContainEqual(expect.objectContaining({ message: 'ipc.rejected', fields: expect.objectContaining({ context: { channel: 'test:falla', code: 'BUSY' } }) }))
      slow.release()
      await expect(result).resolves.toEqual({ status: 'done', value: 5 })
      await pending
      expect(slow.order).toEqual(['handler', 'exclusivo'])
      await expect(invoke('test:falla')).resolves.toEqual({ ok: true, data: 1 })
    })

    it('no espera a la propia operación que lo pide', async () => {
      const { ipc, invoke } = fakeIpc()
      const { logger } = recordingLogger()
      const gate = createExclusiveGate({ wait: never })
      const own = defineChannel({ name: 'test:salir', access: 'public', input: z.undefined(), handler: (_i, ctx) => gate.run(ctx.operationId, async () => 'dentro') })
      registerChannels([own], { ipc, logger, getSession: () => null, allowed, isTrustedSender, gate })
      await expect(invoke('test:salir')).resolves.toEqual({ ok: true, data: { status: 'done', value: 'dentro' } })
    })

    it('si una llamada no termina en 30 s, no ejecuta nada y todo vuelve a responder', async () => {
      const slow = held('test:salir')
      const waits: number[] = []
      const { invoke, gate } = gated([slow.channel, sumarChannel], async (ms) => void waits.push(ms))
      const pending = invoke('test:salir')
      const fn = vi.fn(async () => 1)
      await expect(gate.run('op', fn)).resolves.toEqual({ status: 'busy' })
      expect(waits).toEqual([30_000])
      expect(fn).not.toHaveBeenCalled()
      await expect(invoke('test:sumar', { a: 1, b: 1 })).resolves.toEqual({ ok: true, data: 2 })
      slow.release()
      await pending
    })

    it('se libera si lo que se ejecuta falla, y no admite dos a la vez', async () => {
      const { invoke, gate } = gated([sumarChannel], never)
      let stop!: () => void
      const first = gate.run('a', () => new Promise<void>((_r, reject) => (stop = () => reject(new Error('falló')))))
      await Promise.resolve()
      await expect(gate.run('b', async () => 1)).resolves.toEqual({ status: 'busy' })
      stop()
      await expect(first).rejects.toThrow('falló')
      await expect(invoke('test:sumar', { a: 1, b: 1 })).resolves.toEqual({ ok: true, data: 2 })
    })
  })
})
