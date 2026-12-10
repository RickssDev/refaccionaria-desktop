import type { WebContents } from 'electron'
import type { Logger } from '../logging/logger'
import { describeUrl } from './create-main-window'

export interface CspViolation {
  directive: string
  scheme: string
  host: string
}

/** Prefijo con el que el oyente del mundo aislado escribe cada violación en la consola. */
export const CSP_PREFIX = '[csp.blocked] '

/** Mundo aislado propio: el código de la página no ve ni puede quitar este oyente. */
const CSP_WORLD_ID = 1001

/**
 * Oyente de `securitypolicyviolation`. Chromium no escribe en la consola un `eval` bloqueado si el
 * código atrapa el error, pero sí dispara este evento para todas las violaciones.
 */
const LISTENER = `document.addEventListener('securitypolicyviolation', (e) => {
  console.warn(${JSON.stringify(CSP_PREFIX)} + JSON.stringify({ directive: e.effectiveDirective, blocked: e.blockedURI }))
})`

/**
 * Interpreta un mensaje del oyente. Del recurso bloqueado guarda solo esquema y host (la ruta y la
 * query pueden llevar datos); `eval` e `inline` no tienen URL y se registran como esquema.
 */
export function parseCspViolation(message: string): CspViolation | null {
  if (!message.startsWith(CSP_PREFIX)) return null
  try {
    const { directive, blocked } = JSON.parse(message.slice(CSP_PREFIX.length)) as { directive?: unknown; blocked?: unknown }
    if (typeof directive !== 'string' || typeof blocked !== 'string') return null
    if (!blocked.includes(':')) return { directive, scheme: blocked || 'desconocido', host: '' }
    return { directive, ...describeUrl(blocked) }
  } catch {
    return null
  }
}

/** CA8 · TM3: registra en el log local cada intento que la CSP corta en la ventana. */
export function installCspLog(contents: WebContents, logger: Logger): void {
  contents.on('dom-ready', () => {
    void contents.executeJavaScriptInIsolatedWorld(CSP_WORLD_ID, [{ code: LISTENER }]).catch(() => undefined)
  })
  contents.on('console-message', (event: { message?: string }, _level?: unknown, legacyMessage?: string) => {
    const violation = parseCspViolation(event.message ?? legacyMessage ?? '')
    if (violation) logger.warn('csp.blocked', { context: { ...violation } })
  })
}
