import { isAbsolute, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { app, type Session } from 'electron'
import type { Logger } from '../logging/logger'
import { describeUrl, rendererDir } from './create-main-window'

const LOCAL_SCHEMES = ['devtools:', 'data:', 'blob:', 'chrome-extension:']

/** ¿Está este `file:` dentro de la carpeta del renderer? Otros archivos del disco no se leen. */
export function isInsideDir(url: string, dir: string): boolean {
  try {
    const rel = relative(dir, fileURLToPath(url))
    return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
  } catch {
    return false
  }
}

/**
 * ¿Puede salir esta petición? Solo archivos de la carpeta del renderer, esquemas locales y, sin
 * empaquetar, el servidor de desarrollo.
 */
export function isAllowedRequest(url: string, isPackaged: boolean, devServerUrl: string | undefined, appDir = rendererDir): boolean {
  if (url.startsWith('file:')) return isInsideDir(url, appDir)
  if (LOCAL_SCHEMES.some((scheme) => url.startsWith(scheme))) return true
  if (!isPackaged && devServerUrl) {
    const origin = new URL(devServerUrl).origin
    return url.startsWith(origin) || url.startsWith(origin.replace(/^http/, 'ws'))
  }
  return false
}

/**
 * P12 · 100 % offline: cancela toda petición que no sea local, venga de donde venga (renderer,
 * ventanas ocultas, recursos que la CSP no cubre), y la registra sin ruta ni query.
 */
export function installNetworkGuard(session: Session, logger: Logger): void {
  const devServerUrl = process.env.ELECTRON_RENDERER_URL
  session.webRequest.onBeforeRequest((details, callback) => {
    if (isAllowedRequest(details.url, app.isPackaged, devServerUrl)) return callback({})
    logger.warn('network.blocked', { context: { ...describeUrl(details.url), resourceType: details.resourceType } })
    callback({ cancel: true })
  })
}
