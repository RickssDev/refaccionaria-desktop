import { join } from 'node:path'
import { BrowserWindow, app, ipcMain, session } from 'electron'
import type { AppStatus } from '@shared/schemas/app-status'
import { bootstrap } from './bootstrap'
import { startDatabase } from './db/startup'
import { configureAppChannels, appChannels } from './ipc/channels/app'
import { registerChannels } from './ipc/registry'
import { createLogger, levelFor } from './logging/logger'
import { createMainWindow } from './window/create-main-window'
import { installNetworkGuard } from './window/network-guard'

// Pruebas y desarrollo: carpeta de datos aislada. La versión de entrega nunca la acepta.
if (!app.isPackaged && process.env.REFACCIONARIA_USER_DATA) app.setPath('userData', process.env.REFACCIONARIA_USER_DATA)

// El candado se toma por carpeta de datos: va después de fijarla (CA6, TM10).
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  const logger = createLogger({ dir: join(app.getPath('userData'), 'logs'), level: levelFor(app.isPackaged) })
  let mainWindow: BrowserWindow | null = null
  let closeDatabase: () => void = () => undefined

  process.on('uncaughtException', (error) => logger.error('app.uncaught', { context: { error: error.name } }))
  process.on('unhandledRejection', (reason) => logger.error('app.unhandled', { context: { error: reason instanceof Error ? reason.name : 'desconocido' } }))

  app.on('second-instance', () => {
    logger.info('app.second-instance')
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  })

  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => closeDatabase())

  void app.whenReady().then(async () => {
    logger.info('app.start', { context: { version: app.getVersion(), packaged: app.isPackaged } })
    installNetworkGuard(session.defaultSession, logger)

    const started = await bootstrap({
      logger,
      startDatabase: () => startDatabase({ userDataDir: app.getPath('userData'), version: app.getVersion(), logger }),
      // Con `migration-failed` solo existen los canales app:* (estado y salir): la app no permite operar.
      registerChannels: (status: AppStatus) => {
        configureAppChannels({ getStatus: () => status, quit: () => app.quit() })
        registerChannels(appChannels, { ipc: ipcMain, logger, getSession: () => null })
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
