/// <reference lib="dom" />
// El código dentro de evaluate() corre en la ventana: necesita los tipos del DOM.
import { expect, test } from '@playwright/test'
import { headingText, launchApp, readLog, waitForApp, type LaunchedApp } from './helpers/launch'

let launched: LaunchedApp | undefined
test.beforeEach(async () => {
  launched = await launchApp()
  await waitForApp(launched.window)
})
test.afterEach(async () => {
  await launched?.close()
  launched = undefined
})

const logged = (message: string) => readLog(launched!.userDataDir).filter((e) => e.message === message)

test('la ventana está endurecida y el renderer no tiene Node (CA7, TM1)', async () => {
  const { app, window } = launched!
  const prefs = await app.evaluate(({ BrowserWindow }) => {
    // getLastWebPreferences existe en Electron pero no está en sus tipos públicos.
    const contents = BrowserWindow.getAllWindows()[0]!.webContents as unknown as { getLastWebPreferences(): Record<string, unknown> | null }
    const p = contents.getLastWebPreferences()
    return { contextIsolation: p?.contextIsolation, sandbox: p?.sandbox, nodeIntegration: p?.nodeIntegration, webSecurity: p?.webSecurity }
  })
  expect(prefs).toEqual({ contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true })
  expect(await window.evaluate(() => [typeof (globalThis as Record<string, unknown>).require, typeof (globalThis as Record<string, unknown>).process])).toEqual([
    'undefined',
    'undefined'
  ])
})

// La lista de `Api` (src/shared/ipc/channels.ts), escrita a mano: una función nueva en el puente exige tocar este test (CA9).
const API = [
  'changePassword',
  'completeDiscountedSale',
  'completeSale',
  'copyToUsb',
  'createProduct',
  'createUser',
  'deleteCategory',
  'deleteModel',
  'discardBackup',
  'getAuthState',
  'getBackups',
  'getCatalogOptions',
  'getLedger',
  'getMySales',
  'getNextCode',
  'getProduct',
  'getStatus',
  'getStockHistory',
  'listAudit',
  'listLedger',
  'listSales',
  'listUsers',
  'login',
  'logout',
  'openBackup',
  'openBackupOnSetup',
  'quit',
  'quoteSale',
  'removeEntry',
  'resetUserPassword',
  'restoreBackup',
  'restoreOnSetup',
  'returnSale',
  'saveCategory',
  'saveEntry',
  'saveModel',
  'saveMovement',
  'searchInactiveProducts',
  'searchProducts',
  'setProductActive',
  'setUserActive',
  'setUserRole',
  'setupAdmin',
  'updateProduct'
]

test('el puente expone exactamente la lista de Api, solo funciones, y el main solo atiende CHANNELS (CA7, CA9, P20)', async () => {
  const { app, window } = launched!
  const { CHANNELS } = await import('../src/shared/ipc/channels')
  const exposed = await window.evaluate(() => {
    const api = (globalThis as unknown as { api: Record<string, unknown> }).api
    return Object.keys(api)
      .sort()
      .map((key) => [key, typeof api[key]])
  })
  expect(exposed).toEqual(API.map((key) => [key, 'function']))
  // `_invokeHandlers` es interno de Electron: es la única forma de listar los canales registrados.
  // Electron registra canales propios en MAYÚSCULAS (p. ej. IMPORT_SHARED_TEXTURE_…); los de la app son `dominio:acción`.
  const registered = await app.evaluate(({ ipcMain }) =>
    [...(ipcMain as unknown as { _invokeHandlers: Map<string, unknown> })._invokeHandlers.keys()].filter((name) => /^[a-z]/.test(name)).sort()
  )
  expect(registered).toEqual([...CHANNELS].sort())
})

test('bloquea navegar a otra dirección y lo registra (CA8, TM2)', async () => {
  const { app, window } = launched!
  const screenBefore = await headingText(window)
  await window.evaluate(() => {
    location.href = 'https://example.com/?q=secreto'
  })
  await expect.poll(() => logged('navigation.blocked').length).toBeGreaterThan(0)
  // Playwright se queda esperando la navegación bloqueada: se lee la ventana desde el main.
  const after = await app.evaluate(async ({ BrowserWindow }) => {
    const contents = BrowserWindow.getAllWindows()[0]!.webContents
    return {
      url: contents.getURL(),
      heading: ((await contents.executeJavaScript("document.querySelector('h1')?.textContent ?? ''")) as string).trim()
    }
  })
  expect(after.url).toMatch(/^file:/)
  expect(after.heading).toBe(screenBefore)
  expect(app.windows()).toHaveLength(1)
  expect(JSON.stringify(logged('navigation.blocked'))).not.toContain('secreto')
})

test('bloquea navegar a otro archivo local y lo registra (CA7, CA8, TM2)', async () => {
  const { app, window } = launched!
  const before = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.getURL())
  const screenBefore = await headingText(window)
  await window.evaluate(() => {
    location.href = 'file:///C:/Windows/win.ini'
  })
  await expect.poll(() => logged('navigation.blocked').filter((e) => e.context?.scheme === 'file').length).toBeGreaterThan(0)
  const after = await app.evaluate(async ({ BrowserWindow }) => {
    const contents = BrowserWindow.getAllWindows()[0]!.webContents
    return {
      url: contents.getURL(),
      heading: ((await contents.executeJavaScript("document.querySelector('h1')?.textContent ?? ''")) as string).trim()
    }
  })
  expect(after.url).toBe(before)
  expect(after.heading).toBe(screenBefore)
  expect(JSON.stringify(logged('navigation.blocked'))).not.toContain('win.ini')
  // El guardián de red tampoco deja leer archivos fuera de la carpeta del renderer.
  const loaded = await app.evaluate(async ({ BrowserWindow }) => {
    const hidden = new BrowserWindow({ show: false })
    try {
      await hidden.loadURL('file:///C:/Windows/win.ini')
      return 'cargado'
    } catch (e) {
      return String(e)
    } finally {
      hidden.destroy()
    }
  })
  expect(loaded).toContain('ERR_BLOCKED_BY_CLIENT')
  await expect.poll(() => logged('network.blocked').filter((e) => e.context?.scheme === 'file').length).toBeGreaterThan(0)
})

test('bloquea abrir ventanas nuevas y lo registra (CA8, TM2)', async () => {
  const { app, window: page } = launched!
  expect(await page.evaluate(() => window.open('https://example.com') === null)).toBe(true)
  await expect.poll(() => logged('window.blocked').length).toBeGreaterThan(0)
  expect(app.windows()).toHaveLength(1)
})

test('la CSP bloquea scripts remotos, fetch externo y eval (CA8, TM3)', async () => {
  const { window } = launched!
  const result = await window.evaluate(async () => {
    const script = await new Promise<string>((resolve) => {
      const s = document.createElement('script')
      s.src = 'https://example.com/x.js'
      s.onload = () => resolve('cargado')
      s.onerror = () => resolve('bloqueado')
      document.head.append(s)
    })
    const fetched = await fetch('https://example.com').then(
      () => 'cargado',
      () => 'bloqueado'
    )
    let evaluated = 'bloqueado'
    try {
      // eslint-disable-next-line no-eval -- se prueba que la CSP lo impide
      eval('1 + 1')
      evaluated = 'ejecutado'
    } catch {
      evaluated = 'bloqueado'
    }
    return { script, fetched, evaluated }
  })
  expect(result).toEqual({ script: 'bloqueado', fetched: 'bloqueado', evaluated: 'bloqueado' })
})

test('el guardián de red cancela peticiones externas que no pasan por la CSP y lo registra sin la query (CA8, TM3)', async () => {
  const { app } = launched!
  const error = await app.evaluate(async ({ BrowserWindow }) => {
    const hidden = new BrowserWindow({ show: false })
    try {
      await hidden.loadURL('https://example.com/?q=secreto')
      return 'cargado'
    } catch (e) {
      return String(e)
    } finally {
      hidden.destroy()
    }
  })
  expect(error).toContain('ERR_BLOCKED_BY_CLIENT')
  await expect.poll(() => logged('network.blocked').length).toBeGreaterThan(0)
  expect(JSON.stringify(logged('network.blocked'))).toContain('example.com')
  expect(JSON.stringify(logged('network.blocked'))).not.toContain('secreto')
})

test('cada intento que corta la CSP queda en el log como csp.blocked, sin ruta ni query (CA8, TM3)', async () => {
  const { window } = launched!
  await window.evaluate(async () => {
    const load = (el: HTMLElement) =>
      new Promise<void>((resolve) => {
        el.addEventListener('load', () => resolve())
        el.addEventListener('error', () => resolve())
        document.head.append(el)
      })
    const script = document.createElement('script')
    script.src = 'https://scripts.example.com/x.js?q=secreto'
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = 'https://styles.example.com/x.css?q=secreto'
    const img = document.createElement('img')
    img.src = 'https://images.example.com/x.png?q=secreto'
    await Promise.all([load(script), load(link), load(img)])
    await new FontFace('remota', 'url(https://fonts.example.com/x.woff2?q=secreto)').load().catch(() => undefined)
    await fetch('https://api.example.com/?q=secreto').catch(() => undefined)
    try {
      // eslint-disable-next-line no-eval -- se prueba que la CSP lo impide y se registra
      eval('1 + 1')
    } catch {
      // bloqueado
    }
  })
  const expected = [
    { directive: 'script-src-elem', host: 'scripts.example.com' },
    { directive: 'style-src-elem', host: 'styles.example.com' },
    { directive: 'img-src', host: 'images.example.com' },
    { directive: 'font-src', host: 'fonts.example.com' },
    { directive: 'connect-src', host: 'api.example.com' },
    { directive: 'script-src', host: '' }
  ]
  await expect
    .poll(() => logged('csp.blocked').map((e) => ({ directive: e.context?.directive, host: e.context?.host })))
    .toEqual(expect.arrayContaining(expected))
  const entries = logged('csp.blocked')
  for (const entry of entries.filter((e) => e.context?.host)) expect(entry.context?.scheme).toBe('https')
  expect(entries.find((e) => e.context?.host === '')?.context?.scheme).toBe('eval')
  expect(JSON.stringify(entries)).not.toContain('secreto')
  expect(JSON.stringify(entries)).not.toContain('x.js')
})
