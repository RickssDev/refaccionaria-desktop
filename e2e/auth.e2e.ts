/// <reference lib="dom" />
// Acceso y sesión, todo con teclado (spec 002: CA1–CA4, CA6, CA12; TM1, TM3).
import { expect, test, type Page } from '@playwright/test'
import type { Api } from '../src/shared/ipc/channels'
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
  await expect(sections(window).getByRole('link', { name: /Usuarios/ })).toHaveAttribute('aria-current', 'page')
  await expect(window.getByRole('banner')).toContainText(ADMIN)
  await expect(window.getByRole('banner')).toContainText('Administrador')
})

test('entrar eligiendo con ↑ ↓ y Enter tarda menos de 2 s; Ctrl+Q sale; al reabrir pide contraseña (CA2, CA4)', async () => {
  launched = await launchApp({ keepData: true })
  let { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await api(window).createUser({ name: EMPLOYEE, role: 'empleado', temporaryPassword: TEMP_PW })
  await window.keyboard.press('Control+q')
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  expect(await seriousA11yViolations(window)).toEqual([])

  await loginAs(window, ADMIN, ADMIN_PW, { submit: false })
  const started = Date.now()
  await window.keyboard.press('Enter')
  await sections(window).waitFor()
  expect(Date.now() - started).toBeLessThan(2_000)
  await window.keyboard.press('Control+q')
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
  await window.keyboard.press('Control+q')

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

test('una contraseña temporal obliga a Contraseña nueva y no deja navegar (CA6, TM3)', async () => {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await api(window).createUser({ name: EMPLOYEE, role: 'empleado', temporaryPassword: TEMP_PW })
  await window.keyboard.press('Control+q')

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

  // El empleado ve su barra sin Usuarios ni Bitácora y el aviso de próximas versiones (CA12).
  await expect(heading(window)).toHaveText('Mi contraseña')
  await expect(window.getByText('Las secciones del negocio llegan en próximas versiones.')).toBeVisible()
  const banner = window.getByRole('banner')
  await expect(banner).toContainText(EMPLOYEE)
  await expect(banner).toContainText('Empleado')
  await expect(banner.getByText(/Mi contraseña/)).toBeVisible()
  await expect(banner.getByText(/Salir/)).toBeVisible()
  await expect(window.getByRole('link', { name: /Usuarios|Bitácora/ })).toHaveCount(0)
  for (const shortcut of ['Alt+C', 'Ctrl+Q']) await expect(banner.locator('kbd', { hasText: shortcut })).toBeVisible()
})
