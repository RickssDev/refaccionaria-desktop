import { join } from 'node:path'
import { BrowserWindow, app, ipcMain, session, type IpcMainInvokeEvent } from 'electron'
import type { AppStatus } from '@shared/schemas/app-status'
import type { DatabaseSync } from 'node:sqlite'
import { bootstrap, buildChannels } from './bootstrap'
import { backupsDir, startDatabase } from './db/startup'
import { registerChannels } from './ipc/registry'
import { createLogger, levelFor } from './logging/logger'
import { createMainWindow, isAppUrl } from './window/create-main-window'
import { installNetworkGuard } from './window/network-guard'
import { SUPPORT_PUBLIC_KEY } from './support/public-key'
import { applySupportReset, ensureInstallId } from './support/support-reset'

// Pruebas y desarrollo: carpeta de datos aislada. La versión de entrega nunca la acepta.
if (!app.isPackaged && process.env.REFACCIONARIA_USER_DATA) app.setPath('userData', process.env.REFACCIONARIA_USER_DATA)

// El candado se toma por carpeta de datos: va después de fijarla (CA6, TM10).
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  const logger = createLogger({ dir: join(app.getPath('userData'), 'logs'), level: levelFor(app.isPackaged) })
  let mainWindow: BrowserWindow | null = null
  let closeDatabase: () => void = () => undefined
  let database: DatabaseSync | undefined

  process.on('uncaughtException', (error) => logger.error('app.uncaught', { context: { error: error.name } }))
  process.on('unhandledRejection', (reason) => logger.error('app.unhandled', { context: { error: reason instanceof Error ? reason.name : 'desconocido' } }))

  app.on('second-instance', () => {
    logger.info('app.second-instance')
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  })

  /** Solo la ventana principal, en su `index.html`, puede llamar canales (001/R26, TM4). */
  const isTrustedSender = (event: unknown): boolean => {
    const { sender, senderFrame } = event as IpcMainInvokeEvent
    if (!mainWindow || mainWindow.isDestroyed() || sender !== mainWindow.webContents) return false
    return senderFrame != null && senderFrame === sender.mainFrame && isAppUrl(senderFrame.url, process.env.ELECTRON_RENDERER_URL)
  }

  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => closeDatabase())

  void app.whenReady().then(async () => {
    logger.info('app.start', { context: { version: app.getVersion(), packaged: app.isPackaged } })
    installNetworkGuard(session.defaultSession, logger)

    const started = await bootstrap({
      logger,
      startDatabase: async () => {
        const userDataDir = app.getPath('userData')
        const started = await startDatabase({ userDataDir, version: app.getVersion(), logger })
        database = started.db
        if (database) {
          // Soporte al arrancar, tras las migraciones (CA11). Un fallo no impide abrir la app.
          try {
            ensureInstallId(database, userDataDir)
            await applySupportReset({ db: database, userDataDir, backupsDir: backupsDir(userDataDir), logger, publicKey: SUPPORT_PUBLIC_KEY })
          } catch (error) {
            logger.error('support.reset.failed', { context: { error: error instanceof Error ? error.name : 'desconocido' } })
          }
        }
        return started
      },
      // Con `migration-failed` solo existen los canales app:* (estado y salir): la app no permite operar.
      registerChannels: (status: AppStatus) => {
        const setup = buildChannels({ status, db: database, logger, quit: () => app.quit() })
        registerChannels(setup.definitions, { ipc: ipcMain, logger, getSession: setup.getSession, isTrustedSender, onDenied: setup.onDenied })
      },
      createWindow: () => {
        mainWindow = createMainWindow(logger)
        mainWindow.on('closed', () => {
          mainWindow = null
        })
      },
      exit: (code) => app.exit(code)
    })
    if (started) closeDatabase = started.close
  })
}
