import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { BrowserWindow, Menu, app, session } from 'electron'
import type { Logger } from '../logging/logger'
import { installCspLog } from './csp-log'

/** Carpeta del renderer compilado (`out/renderer`, dentro de app.asar si está empaquetada). */
export const rendererDir = join(import.meta.dirname, '../renderer')
const indexHtml = join(rendererDir, 'index.html')

/**
 * Única dirección a la que puede navegar la ventana: el `index.html` de la app (sin hash ni
 * query) o, sin empaquetar, el servidor de desarrollo. Cualquier otro archivo local se bloquea.
 */
export function isAppUrl(url: string, devServerUrl: string | undefined): boolean {
  if (!app.isPackaged && devServerUrl) return url.startsWith(new URL(devServerUrl).origin)
  try {
    const target = new URL(url)
    target.hash = ''
    target.search = ''
    return target.href === pathToFileURL(indexHtml).href
  } catch {
    return false
  }
}

/** Esquema y host, nunca la ruta completa ni la query (pueden llevar datos). */
export function describeUrl(url: string): { scheme: string; host: string } {
  try {
    const u = new URL(url)
    return { scheme: u.protocol.replace(':', ''), host: u.host }
  } catch {
    return { scheme: 'inválida', host: '' }
  }
}

/**
 * Ventana principal endurecida (P11, RS4): aislamiento de contexto, sandbox, sin Node, sin
 * DevTools en la versión de entrega, sin navegación ni ventanas nuevas, permisos negados.
 */
export function createMainWindow(logger: Logger): BrowserWindow {
  const devServerUrl = process.env.ELECTRON_RENDERER_URL
  const devTools = !app.isPackaged

  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) => {
    logger.warn('permission.denied', { context: { permission } })
    callback(false)
  })
  session.defaultSession.setPermissionCheckHandler(() => false)

  if (app.isPackaged) Menu.setApplicationMenu(null)

  const window = new BrowserWindow({
    width: 1366,
    height: 768,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    title: 'Refaccionaria',
    backgroundColor: '#F5EFE3', // --color-bg: evita el parpadeo blanco antes de pintar
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      navigateOnDragDrop: false,
      spellcheck: false,
      devTools
    }
  })

  const block = (event: { preventDefault: () => void }, url: string, kind: 'navigation.blocked') => {
    if (isAppUrl(url, devServerUrl)) return
    event.preventDefault()
    logger.warn(kind, { context: describeUrl(url) })
  }
  window.webContents.on('will-navigate', (event, url) => block(event, url, 'navigation.blocked'))
  window.webContents.on('will-redirect', (event, url) => block(event, url, 'navigation.blocked'))
  window.webContents.on('will-attach-webview', (event) => {
    event.preventDefault()
    logger.warn('webview.blocked')
  })
  window.webContents.setWindowOpenHandler(({ url }) => {
    logger.warn('window.blocked', { context: describeUrl(url) })
    return { action: 'deny' }
  })
  installCspLog(window.webContents, logger)
  window.once('ready-to-show', () => window.show())

  if (!app.isPackaged && devServerUrl) void window.loadURL(devServerUrl)
  else void window.loadFile(indexHtml)

  logger.info('window.created', { context: { devTools, menu: !app.isPackaged, sandbox: true, contextIsolation: true } })
  return window
}
