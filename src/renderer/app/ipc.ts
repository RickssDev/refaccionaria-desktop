import type { IpcResult } from '@shared/ipc/channels'

/** Texto de un fallo de infraestructura (no de negocio): solo el código, para soporte. */
export function failureText(result: IpcResult<unknown> | undefined): string {
  if (result && !result.ok && result.error.code === 'BUSY') return 'Se está restaurando un respaldo. Espera un momento.'
  const code = result && !result.ok ? ` Código: ${result.error.operationId}` : ''
  return `No se pudo completar la operación. Inténtalo de nuevo; si se repite, comunícate con soporte.${code}`
}

/** Llama al puente y convierte una promesa rechazada en un fallo sin código. */
export async function call<T>(promise: Promise<IpcResult<T>>): Promise<IpcResult<T> | undefined> {
  try {
    return await promise
  } catch {
    return undefined
  }
}
