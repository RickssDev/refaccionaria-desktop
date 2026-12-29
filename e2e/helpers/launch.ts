import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test'
import axe from 'axe-core'

export const projectRoot = resolve(import.meta.dirname, '..', '..')
export const packagedExe = join(projectRoot, 'dist', 'win-unpacked', 'Refaccionaria.exe')

export interface LaunchedApp {
  app: ElectronApplication
  window: Page
  userDataDir: string
  close: () => Promise<void>
}

export function makeUserDataDir(): string {
  return mkdtempSync(join(tmpdir(), 'refaccionaria-e2e-'))
}

/**
 * Lanza la app compilada (`out/`) o el ejecutable empaquetado con una carpeta de datos temporal.
 * Sin empaquetar, la carpeta llega por REFACCIONARIA_USER_DATA (plan → Estrategia de pruebas);
 * empaquetada, por el argumento --user-data-dir de Electron.
 */
export async function launchApp(options: { userDataDir?: string; packaged?: boolean; keepData?: boolean; env?: Record<string, string> } = {}): Promise<LaunchedApp> {
  const userDataDir = options.userDataDir ?? makeUserDataDir()
  const app = options.packaged
    ? await electron.launch({ executablePath: packagedExe, args: [`--user-data-dir=${userDataDir}`] })
    : await electron.launch({
        args: [projectRoot],
        env: { ...process.env, REFACCIONARIA_USER_DATA: userDataDir, NODE_ENV: 'test', ...options.env }
      })
  const window = await app.firstWindow()
  // Solo en los tests: con varias ventanas de prueba, la que queda detrás frena temporizadores y
  // cuadros (axe y las esperas se colgaban). La app instalada no cambia.
  await app.evaluate(({ BrowserWindow }) => {
    for (const w of BrowserWindow.getAllWindows()) w.webContents.setBackgroundThrottling(false)
  })
  return {
    app,
    window,
    userDataDir,
    close: async () => {
      // Con una nota sin cobrar la ventana pregunta antes de cerrarse (008 CA8): aquí se cierra sin preguntar.
      await app
        .evaluate(({ BrowserWindow }) => {
          for (const w of BrowserWindow.getAllWindows()) w.webContents.on('will-prevent-unload', (event) => event.preventDefault())
        })
        .catch(() => undefined)
      await app.close().catch(() => undefined)
      if (!options.keepData) rmSync(userDataDir, { recursive: true, force: true })
    }
  }
}

/**
 * La app terminó de arrancar: hay una pantalla con su `h1` (Crear administrador, Entrada, el marco
 * o la pantalla de arranque fallido). No depende del número de esquema.
 */
export async function waitForApp(window: Page): Promise<string> {
  const heading = window.getByRole('heading', { level: 1 })
  await heading.waitFor({ state: 'visible', timeout: 10_000 })
  return (await heading.textContent()) ?? ''
}

/** Texto del `h1` visible (para comprobar que la pantalla no cambió). */
export const headingText = async (window: Page) => ((await window.getByRole('heading', { level: 1 }).textContent()) ?? '').trim()

// Sin barras invertidas en el código: 92 es la barra invertida.
const BACKSLASH = String.fromCharCode(92)
const escapeRegExp = (text: string) => [...text].map((c) => ('.*+?^${}()|[]' + BACKSLASH).includes(c) ? BACKSLASH + c : c).join('')
const isFocused = (locator: ReturnType<Page['locator']>) => locator.evaluate((el) => el === el.ownerDocument.activeElement)

/**
 * Crear administrador solo con teclado (CA1): la pantalla abre con el foco en Nombre; Tab entre
 * campos y Enter crea y entra.
 */
export async function createAdmin(window: Page, name: string, password: string): Promise<void> {
  await window.getByRole('heading', { level: 1, name: 'Crear administrador' }).waitFor()
  await window.keyboard.type(name)
  await window.keyboard.press('Tab')
  await window.keyboard.type(password)
  await window.keyboard.press('Tab')
  await window.keyboard.type(password)
  await window.keyboard.press('Enter')
  await window.getByRole('navigation', { name: 'Secciones' }).waitFor()
}

/**
 * Entrar solo con teclado (CA2): en la Entrada el foco está en los perfiles; ↓ hasta el perfil,
 * Tab a la contraseña y Enter.
 */
export async function loginAs(window: Page, name: string, password: string, options: { submit?: boolean } = {}): Promise<void> {
  // Solo en la Entrada: Usuarios también lista perfiles con radios (refinado 2026-12-15).
  await window.getByRole('heading', { level: 1, name: '¿Quién atiende?' }).waitFor()
  const profile = window.getByRole('radio', { name: new RegExp(escapeRegExp(name)) })
  await profile.waitFor()
  for (let i = 0; i < 6 && !(await isFocused(profile)); i++) await window.keyboard.press('ArrowDown')
  if (!(await isFocused(profile))) throw new Error(`no se pudo elegir el perfil ${name} con el teclado`)
  await window.keyboard.press('Tab')
  await window.keyboard.type(password)
  if (options.submit === false) return
  await window.keyboard.press('Enter')
  // Espera por condición a que el main responda: otra pantalla, la alerta o el perfil en espera.
  await window.waitForFunction(
    () =>
      document.querySelector('h1')?.textContent !== '¿Quién atiende?' ||
      Boolean(document.querySelector('#contrasena-error')?.textContent?.trim()) ||
      Boolean(document.querySelector('input[type="radio"]:disabled')),
    undefined,
    // Por intervalo: requestAnimationFrame se frena si la ventana no está al frente.
    { polling: 100 }
  )
}

export interface AxeViolation {
  id: string
  impact: string | null
  help: string
}

/** axe-core inyectado en la ventana (`@axe-core/playwright` no funciona en Electron; ADR 0004). */
export async function seriousA11yViolations(page: Page): Promise<AxeViolation[]> {
  await page.evaluate(axe.source)
  const violations = await page.evaluate(async () => {
    // Se ejecuta dentro de la ventana; tsconfig.node no tiene tipos del DOM.
    const g = globalThis as unknown as { axe: typeof axe; document: Parameters<typeof axe.run>[0] }
    const result = await g.axe.run(g.document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }
    })
    return result.violations.map((v) => ({ id: v.id, impact: v.impact ?? null, help: v.help }))
  })
  return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
}

export interface LogEntry {
  timestamp: string
  level: string
  message: string
  operation_id?: string
  context?: Record<string, unknown>
}

/** Entradas del log local de una carpeta de datos (`<userData>/logs/app.log`). */
export function readLog(userDataDir: string): LogEntry[] {
  const file = join(userDataDir, 'logs', 'app.log')
  if (!existsSync(file)) return []
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as LogEntry)
}
