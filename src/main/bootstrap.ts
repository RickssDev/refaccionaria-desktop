import type { AppStatus } from '@shared/schemas/app-status'
import type { StartupResult } from './db/startup'
import type { Logger } from './logging/logger'

/** Dependencias del arranque (Electron real en `index.ts`, dobles en los tests). */
export interface BootstrapDeps {
  logger: Logger
  startDatabase: () => Promise<StartupResult>
  registerChannels: (status: AppStatus) => void
  createWindow: () => void
  exit: (code: number) => void
}

/**
 * Arranque tras `ready` (CA10, TM6): base de datos → canales IPC → ventana. Si algo falla (p. ej.
 * un canal sin regla de acceso), se registra `app.fatal` con el motivo, se cierra la base y la app
 * sale con código 1 en lugar de quedarse sin ventana.
 */
export async function bootstrap(deps: BootstrapDeps): Promise<{ close: () => void } | null> {
  let close: () => void = () => undefined
  try {
    const started = await deps.startDatabase()
    close = started.close
    deps.registerChannels(started.status)
    deps.createWindow()
    return { close }
  } catch (error) {
    deps.logger.error('app.fatal', {
      context: { error: error instanceof Error ? error.name : 'desconocido', message: error instanceof Error ? error.message : String(error) }
    })
    try {
      close()
    } catch {
      // la base ya estaba cerrada
    }
    deps.exit(1)
    return null
  }
}
