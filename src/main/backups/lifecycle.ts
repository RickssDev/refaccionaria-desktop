import type { Logger } from '../logging/logger'

export const DAILY_CHECK_MS = 60_000
/** Lo más que se espera, al salir, a una copia o restauración en curso. */
export const QUIT_WAIT_MS = 30_000

export interface LifecycleDeps {
  logger: Logger
  runDaily: () => Promise<unknown> | undefined
  idle: () => Promise<unknown> | null
  /** Quita copias a medias y el respaldo preparado para restaurar. */
  clean: () => void
  closeDatabase: () => void
  quit: () => void
  relaunch: () => void
}

export interface BackupLifecycle {
  /** Al abrir: nada a medias sobrevive al programa. */
  clean(): void
  /** Respaldo diario (005 CA1): con la ventana ya abierta, y cada minuto por si cambia el día. */
  start(): void
  /** Cerrar la base a media copia la dejaría fallida: se espera a que termine, con un tope. */
  willQuit(event: { preventDefault: () => void }): void
  /** Alguien volvió a abrir el programa. */
  reopened(): void
}

const errorName = (error: unknown) => (error instanceof Error ? error.name : 'desconocido')

/** Lo que los respaldos hacen al abrir, con el programa abierto y al salir (005 CA1, CA8). */
export function createBackupLifecycle(deps: LifecycleDeps): BackupLifecycle {
  const { logger } = deps
  let timer: NodeJS.Timeout | undefined
  let state: 'open' | 'waiting' | 'waited' = 'open'
  let reopen = false

  const daily = () => void deps.runDaily()?.catch((error: unknown) => logger.error('backup.failed', { context: { kind: 'daily', error: errorName(error) } }))
  const clean = () => {
    try {
      deps.clean()
    } catch (error) {
      logger.warn('backup.clean-failed', { context: { error: errorName(error) } })
    }
  }
  return {
    clean,
    start() {
      daily()
      timer = setInterval(daily, DAILY_CHECK_MS)
    },
    willQuit(event) {
      clearInterval(timer)
      if (state === 'waiting') return event.preventDefault()
      const running = state === 'open' ? deps.idle() : null
      if (running) {
        event.preventDefault()
        state = 'waiting'
        void Promise.race([running, new Promise((resolve) => setTimeout(resolve, QUIT_WAIT_MS))]).then(() => {
          state = 'waited'
          deps.quit()
        })
        return
      }
      deps.closeDatabase()
      clean()
      if (reopen) deps.relaunch()
    },
    reopened() {
      // La ventana ya se cerró: se abre de nuevo en cuanto termine lo que está en curso.
      if (state === 'waiting') reopen = true
    }
  }
}
