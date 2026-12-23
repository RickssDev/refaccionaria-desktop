import { dirname, join } from 'node:path'
import { BrowserWindow, app, dialog, ipcMain, session, type IpcMainInvokeEvent, type OpenDialogOptions } from 'electron'
import type { AppStatus } from '@shared/schemas/app-status'
import type { DatabaseSync } from 'node:sqlite'
import { cleanPrepared } from './backups/backup-file'
import { createDisk, testDiskIsOther } from './backups/disk'
import { bootstrap, buildChannels, type ChannelSetup } from './bootstrap'
import { cleanPartials } from './db/backup'
import { backupsDir, dataFile, startDatabase } from './db/startup'
import { registerChannels } from './ipc/registry'
import { createLogger, levelFor } from './logging/logger'
import { createMainWindow, isAppUrl } from './window/create-main-window'
import { installNetworkGuard } from './window/network-guard'
import { SUPPORT_PUBLIC_KEY } from './support/public-key'
import { applySupportReset, ensureInstallId } from './support/support-reset'

// Pruebas y desarrollo: carpeta de datos aislada. La versión de entrega nunca la acepta.
if (!app.isPackaged && process.env.REFACCIONARIA_USER_DATA) app.setPath('userData', process.env.REFACCIONARIA_USER_DATA)

const DAILY_CHECK_MS = 60_000
/** Lo más que se espera, al salir, a una copia o restauración en curso. */
const QUIT_WAIT_MS = 30_000

// El candado se toma por carpeta de datos: va después de fijarla (CA6, TM10).
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  const logger = createLogger({ dir: join(app.getPath('userData'), 'logs'), level: levelFor(app.isPackaged) })
  let mainWindow: BrowserWindow | null = null
  let closeDatabase: () => void = () => undefined
  let database: DatabaseSync | undefined
  let setup: ChannelSetup | undefined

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

  /** Copias a medias y el respaldo preparado para restaurar no sobreviven al programa (005). */
  const cleanLeftovers = () => {
    const userDataDir = app.getPath('userData')
    try {
      cleanPartials(backupsDir(userDataDir))
      cleanPrepared(dirname(dataFile(userDataDir)))
    } catch (error) {
      logger.warn('backup.clean-failed', { context: { error: error instanceof Error ? error.name : 'desconocido' } })
    }
  }

  // Cerrar la base a media copia la dejaría fallida: se espera a que termine, con un tope.
  let dailyTimer: NodeJS.Timeout | undefined
  let waited = false
  app.on('will-quit', (event) => {
    clearInterval(dailyTimer)
    const running = waited ? null : (setup?.idle?.() ?? null)
    if (running) {
      event.preventDefault()
      waited = true
      void Promise.race([running, new Promise((resolve) => setTimeout(resolve, QUIT_WAIT_MS))]).then(() => app.quit())
      return
    }
    closeDatabase()
    closeDatabase = () => undefined
    cleanLeftovers()
  })

  const pick = async (options: OpenDialogOptions): Promise<string | null> => {
    const result = mainWindow ? await dialog.showOpenDialog(mainWindow, options) : null
    return result && !result.canceled ? (result.filePaths[0] ?? null) : null
  }

  void app.whenReady().then(async () => {
    logger.info('app.start', { context: { version: app.getVersion(), packaged: app.isPackaged } })
    installNetworkGuard(session.defaultSession, logger)
    cleanLeftovers()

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
        const userDataDir = app.getPath('userData')
        const disk = createDisk()
        if (testDiskIsOther(process.env, app.isPackaged)) disk.compare = async () => 'other'
        setup = buildChannels({
          status,
          db: database,
          logger,
          quit: () => app.quit(),
          backups: {
            dataDir: dirname(dataFile(userDataDir)),
            dbFile: dataFile(userDataDir),
            backupsDir: backupsDir(userDataDir),
            disk,
            pickFolder: () => pick({ title: 'Elige la USB o la carpeta para la copia', buttonLabel: 'Guardar aquí', properties: ['openDirectory'] }),
            pickFile: () => pick({ title: 'Elige el respaldo', buttonLabel: 'Elegir', properties: ['openFile'], filters: [{ name: 'Respaldos de Refaccionaria', extensions: ['sqlite'] }] })
          }
        })
        registerChannels(setup.definitions, { ipc: ipcMain, logger, getSession: setup.getSession, isTrustedSender, onDenied: setup.onDenied, gate: setup.gate })
      },
      createWindow: () => {
        mainWindow = createMainWindow(logger)
        mainWindow.on('closed', () => {
          mainWindow = null
        })
      },
      exit: (code) => app.exit(code)
    })
    if (!started) return
    closeDatabase = started.close
    // Respaldo diario (005 CA1): con la ventana ya abierta, y cada minuto por si cambia el día.
    const daily = () =>
      void setup?.runDaily?.().catch((error: unknown) => logger.error('backup.failed', { context: { kind: 'daily', error: error instanceof Error ? error.name : 'desconocido' } }))
    daily()
    dailyTimer = setInterval(daily, DAILY_CHECK_MS)
  })
}
