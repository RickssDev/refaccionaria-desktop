/// <reference lib="dom" />
// Acceso y sesión, todo con teclado (spec 002: CA1–CA4, CA6, CA12; TM1, TM3).
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import type { Api } from '../src/shared/ipc/channels'
import { act, control } from './helpers/catalog-data'
import { createAdmin, launchApp, loginAs, seriousA11yViolations, waitForApp, type LaunchedApp } from './helpers/launch'

const ADMIN = 'Rosa Méndez'
const ADMIN_PW = 'Clave-Rosa-2026'
const EMPLOYEE = 'Luis Ortega'
const TEMP_PW = 'Temporal-2026'

let launched: LaunchedApp | undefined
test.afterEach(async () => {
  await launched?.close()
  launched = undefined
})

const api = (window: Page) => ({
  /** Prepara datos por el puente (no es parte de lo que se prueba). */
  createUser: (input: Parameters<Api['createUser']>[0]) => window.evaluate((i) => (globalThis as unknown as { api: Api }).api.createUser(i), input)
})
const sections = (window: Page) => window.getByRole('navigation', { name: 'Secciones' })
const heading = (window: Page) => window.getByRole('heading', { level: 1 })

test('el primer arranque solo ofrece Crear administrador y, al crearlo, entra al marco (CA1)', async () => {
  launched = await launchApp()
  const { window } = launched
  await expect(heading(window)).toHaveText('Crear administrador')
  await expect(window.getByLabel('Nombre')).toBeFocused()
  await expect(window.getByRole('radio')).toHaveCount(0)
  expect(await seriousA11yViolations(window)).toEqual([])

  // Errores junto al campo, sin ratón.
  await window.keyboard.press('Enter')
  await expect(window.getByText('Escribe tu nombre.')).toBeVisible()
  await expect(window.getByLabel('Nombre')).toHaveAttribute('aria-invalid', 'true')

  await window.getByLabel('Nombre').fill('')
  await createAdmin(window, ADMIN, ADMIN_PW)
  await expect(sections(window).getByRole('link', { name: /Mostrador/ })).toHaveAttribute('aria-current', 'page')
  await expect(heading(window)).toHaveText('Mostrador')
  await expect(sections(window).getByRole('link', { name: /Usuarios/ })).toBeVisible()
  await expect(window.getByRole('banner')).toContainText(ADMIN)
  await expect(window.getByRole('banner')).toContainText('Administrador')
})

test('entrar eligiendo con ↑ ↓ y Enter tarda menos de 2 s; «Salir» cierra la sesión; al reabrir pide contraseña (CA2, CA4)', async () => {
  launched = await launchApp({ keepData: true })
  let { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await api(window).createUser({ name: EMPLOYEE, role: 'empleado', temporaryPassword: TEMP_PW })
  await act(window, 'Salir')
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  expect(await seriousA11yViolations(window)).toEqual([])

  await loginAs(window, ADMIN, ADMIN_PW, { submit: false })
  const started = Date.now()
  await window.keyboard.press('Enter')
  await sections(window).waitFor()
  expect(Date.now() - started).toBeLessThan(2_000)
  await act(window, 'Salir')
  await expect(heading(window)).toHaveText('¿Quién atiende?')

  // La sesión vive solo en memoria: al reabrir, otra vez la Entrada.
  await loginAs(window, ADMIN, ADMIN_PW)
  await sections(window).waitFor()
  const dir = launched.userDataDir
  await launched.app.close()
  launched = await launchApp({ userDataDir: dir })
  window = launched.window
  await waitForApp(window)
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  await expect(sections(window)).toHaveCount(0)
})

test('contraseña incorrecta en la alerta; tras 5 fallos el perfil queda en espera con cuenta atrás (CA3, TM1)', async () => {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await api(window).createUser({ name: EMPLOYEE, role: 'empleado', temporaryPassword: TEMP_PW })
  await act(window, 'Salir')

  await loginAs(window, EMPLOYEE, 'mala-mala-1')
  const alert = window.getByRole('alert').filter({ hasText: 'Contraseña incorrecta' })
  await expect(alert).toBeVisible()
  await expect(window.getByLabel('Contraseña')).toHaveAttribute('aria-invalid', 'true')
  for (let i = 2; i <= 5; i++) {
    await window.getByLabel('Contraseña').focus()
    await window.keyboard.press('Control+a')
    await window.keyboard.type(`mala-mala-${i}`)
    await window.keyboard.press('Enter')
    if (i < 5) await expect(alert).toBeVisible()
  }
  const profile = window.getByRole('radio', { name: new RegExp(EMPLOYEE) })
  await expect(profile).toBeDisabled()
  const wait = window.getByText(/En espera\s*[45]:\d\d/)
  await expect(wait).toBeVisible()
  const first = await wait.textContent()
  await expect.poll(() => wait.textContent(), { timeout: 5_000 }).not.toBe(first)
  // La cuenta atrás no se anuncia cada segundo: no vive en una región viva.
  expect(await wait.evaluate((el) => el.closest('[aria-live], [role="status"], [role="alert"]') === null)).toBe(true)
})

test('la Entrada no se vuelve a montar: anuncia el 5.º fallo en su región y conserva lo escrito al actualizarse (CA3, CA12, R4)', async () => {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await api(window).createUser({ name: EMPLOYEE, role: 'empleado', temporaryPassword: TEMP_PW })
  await act(window, 'Salir')
  // Reloj falso solo en el renderer: permite llegar al final de la espera sin esperar 5 min. El main
  // sigue con el reloj real y al actualizar responde que la espera continúa.
  await window.clock.install()

  const mark = (selector: string) => window.evaluate((s) => document.querySelector<HTMLElement>(s)!.setAttribute('data-marca', '1'), selector)
  await loginAs(window, EMPLOYEE, 'mala-mala-1')
  await mark('main [role="status"]')
  const alert = window.getByRole('alert').filter({ hasText: 'Contraseña incorrecta' })
  for (let i = 2; i <= 5; i++) {
    await expect(alert).toBeVisible()
    await window.getByLabel('Contraseña').focus()
    await window.keyboard.press('Control+a')
    await window.keyboard.type(`mala-mala-${i}`)
    await window.keyboard.press('Enter')
  }
  const luis = window.getByRole('radio', { name: new RegExp(EMPLOYEE) })
  await expect(luis).toBeDisabled()
  // La misma región, montada desde el principio, recibe el aviso (no una nueva que nace llena).
  await expect(window.locator('main [role="status"][data-marca]')).toContainText(`En espera tras 5 intentos fallidos: ${EMPLOYEE}.`)

  // Rosa empieza a escribir mientras termina la espera de Luis y la lista se actualiza.
  const rosa = window.getByRole('radio', { name: new RegExp(ADMIN) })
  await expect(rosa).toBeChecked()
  await expect(rosa).toBeFocused()
  await mark('h1')
  await window.keyboard.press('Tab')
  await window.keyboard.type('Clave-Ro')
  await window.clock.runFor(5 * 60 * 1000 + 2_000)
  // Prueba de que hubo actualización: el main dice que Luis sigue en espera y la cuenta vuelve.
  await expect(window.getByText(/En espera\s*[45]:\d\d/)).toBeVisible()
  await expect(luis).toBeDisabled()
  await expect(window.locator('h1[data-marca]')).toHaveCount(1)
  await expect(rosa).toBeChecked()
  await expect(window.getByLabel('Contraseña')).toHaveValue('Clave-Ro')
  await expect(window.getByLabel('Contraseña')).toBeFocused()
})

test('con todos los perfiles en espera, al terminar la espera el foco vuelve al perfil (CA3, CA12, R32)', async () => {
  launched = await launchApp()
  const { window, userDataDir } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await act(window, 'Salir')
  await window.clock.install()

  await loginAs(window, ADMIN, 'mala-mala-1')
  for (let i = 2; i <= 5; i++) {
    await expect(window.getByRole('alert').filter({ hasText: 'Contraseña incorrecta' })).toBeVisible()
    await window.getByLabel('Contraseña').focus()
    await window.keyboard.press('Control+a')
    await window.keyboard.type(`mala-mala-${i}`)
    await window.keyboard.press('Enter')
  }
  const rosa = window.getByRole('radio', { name: new RegExp(ADMIN) })
  await expect(rosa).toBeDisabled()

  // La espera vence en el main (preparación de datos: el main no tiene reloj falso) y el renderer
  // llega a su hora límite con el reloj falso; la lista nueva trae el perfil disponible.
  const db = new DatabaseSync(join(userDataDir, 'data', 'refaccionaria.sqlite'))
  db.exec('PRAGMA busy_timeout = 5000')
  db.prepare('UPDATE users SET locked_until = 1 WHERE locked_until IS NOT NULL').run()
  db.close()
  await window.clock.runFor(5 * 60 * 1000 + 2_000)
  await expect(rosa).toBeEnabled()
  await expect(rosa).toBeFocused()
  await window.keyboard.press('Tab')
  await expect(window.getByLabel('Contraseña')).toBeFocused()
})

test('una contraseña temporal obliga a Contraseña nueva y no deja navegar (CA6, TM3)', async () => {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await api(window).createUser({ name: EMPLOYEE, role: 'empleado', temporaryPassword: TEMP_PW })
  await act(window, 'Salir')

  await loginAs(window, EMPLOYEE, TEMP_PW)
  await expect(heading(window)).toHaveText('Contraseña nueva')
  await expect(sections(window)).toHaveCount(0)
  await expect(window.getByRole('button', { name: /Mi contraseña/ })).toHaveCount(0)
  await expect(window.getByRole('link', { name: /Mi contraseña/ })).toHaveCount(0)
  await expect(window.getByRole('button', { name: /Salir/ })).toBeVisible()
  expect(await seriousA11yViolations(window)).toEqual([])
  await window.keyboard.press('Alt+c')
  await expect(heading(window)).toHaveText('Contraseña nueva')

  await expect(window.getByLabel('Contraseña nueva')).toBeFocused()
  await window.keyboard.type('Nueva-de-Luis-1')
  await window.keyboard.press('Tab')
  await window.keyboard.type('Nueva-de-Luis-1')
  await window.keyboard.press('Enter')

  // El empleado ve su barra con Mostrador, Ventas y Catálogo, sin Usuarios ni Bitácora (CA12; 008 CA1, CA10).
  await expect(heading(window)).toHaveText('Mostrador')
  await expect(sections(window).getByRole('link')).toHaveText(['Mostrador', 'Ventas', 'Catálogo'])
  const banner = window.getByRole('banner')
  await expect(banner).toContainText(EMPLOYEE)
  await expect(banner).toContainText('Empleado')
  await expect(banner.getByText(/Mi contraseña/)).toBeVisible()
  await expect(banner.getByText(/Salir/)).toBeVisible()
  await expect(window.getByRole('link', { name: /Usuarios|Bitácora/ })).toHaveCount(0)
  for (const name of ['Mostrador', 'Ventas', 'Catálogo', 'Mi contraseña', 'Salir']) await expect(control(window, name)).toBeVisible()
})
