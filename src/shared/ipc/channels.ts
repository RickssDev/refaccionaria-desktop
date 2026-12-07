import type { AppStatus } from '../schemas/app-status'

/** Lista cerrada de canales IPC (P11, P20). Nada fuera de esta lista se registra ni se expone. */
export const CHANNELS = ['app:get-status', 'app:quit'] as const
export type ChannelName = (typeof CHANNELS)[number]

export type IpcErrorCode = 'INVALID_INPUT' | 'FORBIDDEN' | 'INTERNAL'
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: { code: IpcErrorCode; operationId: string } }

/** API que el preload expone al renderer como `window.api`. */
export interface Api {
  getStatus(): Promise<IpcResult<AppStatus>>
  quit(): Promise<IpcResult<null>>
}
