import { randomUUID } from 'node:crypto'
import type { z } from 'zod'
import type { Access, Session } from '@shared/access/policy'
import { CHANNELS, type IpcErrorCode, type IpcResult } from '@shared/ipc/channels'
import type { Logger } from '../logging/logger'

export type { Access, Session } from '@shared/access/policy'
export type { IpcErrorCode, IpcResult } from '@shared/ipc/channels'

export interface ChannelContext {
  operationId: string
  session: Session | null
}

export interface ChannelDefinition<I extends z.ZodType = z.ZodType, O = unknown> {
  name: string
  access: Access
  /** Disponible aunque la sesión deba cambiar la contraseña (estado, salir, cambiar contraseña). */
  allowPendingPassword?: boolean
  input: I
  handler: (input: z.infer<I>, context: ChannelContext) => O | Promise<O>
}

export interface DeniedCall {
  channel: string
  session: Session | null
  operationId: string
  /** `profiles-exist`: opciones del primer arranque con perfiles ya creados (005 CA10). */
  reason: 'role' | 'password-change-required' | 'profiles-exist'
}

/** Mínimo de `ipcMain` que usa el registro (inyectable en tests). */
export interface IpcLike {
  handle(channel: string, listener: (event: unknown, ...args: unknown[]) => unknown): void
}

export interface RegisterOptions {
  ipc: IpcLike
  logger: Logger
  getSession: () => Session | null
  /** ¿El mensaje viene de la ventana principal de la app? (001/R26, TM4). Sin él, nada pasa. */
  isTrustedSender: (event: unknown) => boolean
  /** Se llama con cada rechazo por permiso, para dejarlo en la bitácora (CA9, CA13). */
  onDenied?: (call: DeniedCall) => void
  /** Modo exclusivo al restaurar (005 CA8, TM12). */
  gate?: ExclusiveGate
  /** Lista cerrada de nombres permitidos (por defecto `CHANNELS`). */
  allowed?: readonly string[]
}

/**
 * Modo exclusivo (005 CA8, TM12): deja de aceptar llamadas, espera a que terminen las demás que
 * estaban en curso y solo entonces ejecuta `fn`. Así ninguna escritura cae entre el respaldo
 * previo y la publicación, ni sobre lo restaurado. Si no terminan a tiempo, no ejecuta nada.
 */
export interface ExclusiveGate {
  run<T>(operationId: string, fn: () => Promise<T>): Promise<{ status: 'done'; value: T } | { status: 'busy' }>
  /** Lo usa el registro. */
  isClosed(): boolean
  track<T>(operationId: string, call: () => Promise<T>): Promise<T>
}

export const EXCLUSIVE_WAIT_MS = 30_000

export function createExclusiveGate(options: { wait?: (ms: number) => Promise<void> } = {}): ExclusiveGate {
  const calls = new Map<string, Promise<unknown>>()
  let closed = false
  const timeout = (ms: number) => {
    if (options.wait) return { expired: options.wait(ms), cancel: () => undefined }
    let timer: NodeJS.Timeout | undefined
    const expired = new Promise<void>((resolve) => (timer = setTimeout(resolve, ms)))
    return { expired, cancel: () => clearTimeout(timer) }
  }
  return {
    isClosed: () => closed,
    async track(operationId, call) {
      const pending = call()
      calls.set(operationId, pending)
      try {
        return await pending
      } finally {
        calls.delete(operationId)
      }
    },
    async run(operationId, fn) {
      if (closed) return { status: 'busy' }
      closed = true
      try {
        const others = [...calls].filter(([id]) => id !== operationId).map(([, call]) => call.catch(() => undefined))
        if (others.length > 0) {
          const { expired, cancel } = timeout(EXCLUSIVE_WAIT_MS)
          const finished = await Promise.race([Promise.all(others).then(() => true), expired.then(() => false)])
          cancel()
          if (!finished) return { status: 'busy' }
        }
        return { status: 'done', value: await fn() }
      } finally {
        closed = false
      }
    }
  }
}

export function defineChannel<I extends z.ZodType, O>(definition: ChannelDefinition<I, O>): ChannelDefinition<I, O> {
  return definition
}

function isValidAccess(access: unknown): access is Access {
  return access === 'public' || (Array.isArray(access) && access.length > 0 && access.every((r) => r === 'admin' || r === 'empleado'))
}

const allows = (access: Access, session: Session | null) => access === 'public' || (session !== null && access.includes(session.role))

/**
 * Registra los canales IPC (P9, P10, P20). Falla al arrancar si un canal no declara regla de
 * acceso o no está en la lista cerrada. En cada llamada: operation_id → emisor confiable → modo
 * exclusivo → regla
 * de acceso → contraseña pendiente → validación zod → handler; los errores salen con un código
 * fijo, sin detalles internos.
 */
export function registerChannels(definitions: readonly ChannelDefinition[], options: RegisterOptions): string[] {
  const allowed = options.allowed ?? CHANNELS
  const seen = new Set<string>()
  for (const definition of definitions) {
    if (!isValidAccess((definition as { access?: unknown }).access)) throw new Error(`canal ${definition.name} sin regla de acceso`)
    if (!allowed.includes(definition.name)) throw new Error(`canal ${definition.name} no está en la lista cerrada de canales`)
    if (seen.has(definition.name)) throw new Error(`canal ${definition.name} registrado dos veces`)
    seen.add(definition.name)
  }

  const { logger } = options
  for (const definition of definitions) {
    options.ipc.handle(definition.name, async (event, ...args): Promise<IpcResult<unknown>> => {
      const operationId = randomUUID()
      try {
        const call = () => handleCall(definition, operationId, event, args)
        return await (options.gate ? options.gate.track(operationId, call) : call())
      } catch {
        // Red de seguridad (p. ej. el log falló): al renderer solo llega el código.
        return { ok: false, error: { code: 'INTERNAL', operationId } }
      }
    })
  }

  const trusted = (event: unknown) => {
    try {
      return options.isTrustedSender(event) === true
    } catch {
      return false
    }
  }

  async function handleCall(definition: ChannelDefinition, operationId: string, event: unknown, args: unknown[]): Promise<IpcResult<unknown>> {
    const reject = (code: IpcErrorCode): IpcResult<unknown> => {
      logger.warn('ipc.rejected', { operationId, context: { channel: definition.name, code } })
      return { ok: false, error: { code, operationId } }
    }
    const deny = (session: Session | null, reason: DeniedCall['reason']): IpcResult<unknown> => {
      logger.warn('access.denied', { operationId, actorId: session?.userId, context: { channel: definition.name, reason } })
      try {
        options.onDenied?.({ channel: definition.name, session, operationId, reason })
      } catch {
        logger.error('access.denied.audit-failed', { operationId, context: { channel: definition.name } })
      }
      return reject('FORBIDDEN')
    }

    if (!trusted(event)) {
      logger.warn('ipc.untrusted-sender', { operationId, context: { channel: definition.name } })
      return reject('FORBIDDEN')
    }
    if (options.gate?.isClosed() && !definition.name.startsWith('app:')) return reject('BUSY')
    const session = options.getSession()
    if (!allows(definition.access, session)) return deny(session, 'role')
    if (session?.mustChangePassword && !definition.allowPendingPassword && definition.access !== 'public') return deny(session, 'password-change-required')
    if (args.length > 1) return reject('INVALID_INPUT')
    const parsed = definition.input.safeParse(args[0])
    if (!parsed.success) return reject('INVALID_INPUT')

    try {
      const data = await definition.handler(parsed.data, { operationId, session })
      logger.debug('ipc.handled', { operationId, context: { channel: definition.name } })
      return { ok: true, data }
    } catch (error) {
      // El detalle se queda en el log local; al renderer solo llega el código (TM5).
      logger.error('ipc.failed', { operationId, context: { channel: definition.name, error: error instanceof Error ? error.name : 'desconocido' } })
      return { ok: false, error: { code: 'INTERNAL', operationId } }
    }
  }
  return [...seen]
}
