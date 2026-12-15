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
  reason: 'role' | 'password-change-required'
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
  /** Lista cerrada de nombres permitidos (por defecto `CHANNELS`). */
  allowed?: readonly string[]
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
 * acceso o no está en la lista cerrada. En cada llamada: operation_id → emisor confiable → regla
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
        return await handleCall(definition, operationId, event, args)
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
