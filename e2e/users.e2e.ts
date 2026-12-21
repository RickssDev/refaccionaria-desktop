/// <reference lib="dom" />
// Administración de perfiles, Mi contraseña y Bitácora, todo con teclado (spec 002: CA5, CA7, CA8,
// CA12–CA14).
import { expect, test, type Page } from '@playwright/test'
import { openSection } from './helpers/catalog-data'
import { createAdmin, launchApp, loginAs, seriousA11yViolations, type LaunchedApp } from './helpers/launch'

const ADMIN = 'Rosa Méndez'
const ADMIN_PW = 'Clave-Rosa-2026'
const TEMP_PW = 'Temporal-2026'

let launched: LaunchedApp | undefined
test.afterEach(async () => {
  await launched?.close()
  launched = undefined
})

const heading = (window: Page) => window.getByRole('heading', { level: 1 })
/** Renglón (`li`) del perfil: radio, metadatos y, si está elegido, sus acciones. */
const option = (window: Page, name: string) => window.getByRole('main').getByRole('listitem').filter({ has: window.getByRole('radio', { name: new RegExp(name) }) })

/** La app abre en Catálogo (003 CA1): Usuarios se abre con su atajo. */
const openUsers = async (window: Page) => {
  await expect(heading(window)).toHaveText('Catálogo')
  await openSection(window, 'Alt+u', 'Usuarios')
}

/** Elige un perfil con ↑ ↓ (radios en un fieldset; decisión 2026-12-15). */
async function selectUser(window: Page, name: string) {
  const group = window.getByRole('group', { name: 'Elige un perfil' })
  const radio = group.getByRole('radio', { name: new RegExp(name) })
  await group.getByRole('radio', { checked: true }).focus()
  for (let i = 0; i < 6 && !(await radio.isChecked()); i++) await window.keyboard.press('ArrowDown')
  await expect(radio).toBeChecked()
}

/** Ctrl+N: Nombre → Rol (radios; ↓ cambia a Administrador) → Contraseña temporal → Enter. */
async function createProfile(window: Page, name: string, role: 'empleado' | 'admin' = 'empleado') {
  await window.keyboard.press('Control+n')
  const dialog = window.getByRole('dialog', { name: 'Crear perfil' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('Nombre')).toBeFocused()
  await window.keyboard.type(name)
  await window.keyboard.press('Tab')
  if (role === 'admin') await window.keyboard.press('ArrowDown')
  await window.keyboard.press('Tab')
  await window.keyboard.type(TEMP_PW)
  await window.keyboard.press('Enter')
  return dialog
}

test('crear, desactivar, reactivar y cambiar rol con teclado; la Entrada refleja los cambios (CA5, CA7, A9)', async () => {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await openUsers(window)
  await expect(heading(window)).toHaveText('Usuarios')
  await expect(window.getByText('Máximo 3 perfiles, 2 administradores.', { exact: false })).toBeVisible()
  // Último admin: la nota lo dice por escrito (CA7).
  await expect(option(window, ADMIN)).toContainText('no se puede desactivar ni cambiar su rol')

  const dialog = await createProfile(window, 'Luis Ortega')
  await expect(dialog).toHaveCount(0)
  await expect(option(window, 'Luis Ortega')).toContainText('Empleado')
  await expect(option(window, 'Luis Ortega')).toContainText('Activo')

  await window.keyboard.press('Control+q')
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  await expect(window.getByRole('radio', { name: /Luis Ortega/ })).toBeVisible()
  await loginAs(window, ADMIN, ADMIN_PW)
  await openUsers(window)

  await selectUser(window, 'Luis Ortega')
  for (const shortcut of ['Alt+R', 'Alt+A', 'Alt+D']) await expect(option(window, 'Luis Ortega').locator('kbd', { hasText: shortcut })).toBeVisible()
  await window.keyboard.press('Alt+d')
  await expect(option(window, 'Luis Ortega')).toContainText('Desactivado')
  await window.keyboard.press('Control+q')
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  await expect(window.getByRole('radio', { name: /Rosa Méndez/ })).toBeVisible()
  await expect(window.getByRole('radio', { name: /Luis Ortega/ })).toHaveCount(0)

  await loginAs(window, ADMIN, ADMIN_PW)
  await openUsers(window)
  await selectUser(window, 'Luis Ortega')
  await window.keyboard.press('Alt+e')
  await expect(option(window, 'Luis Ortega')).toContainText('Activo')
  await window.keyboard.press('Alt+a')
  await expect(option(window, 'Luis Ortega')).toContainText('Administrador')
  // Con dos administradores, Rosa ya no es la última.
  await expect(option(window, ADMIN)).not.toContainText('no se puede desactivar')
  await window.keyboard.press('Control+q')
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  await expect(window.getByRole('radio', { name: /Luis Ortega/ })).toBeVisible()
})

test('el cuarto perfil y el tercer administrador muestran el límite en una alerta (CA5)', async () => {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await openUsers(window)
  await createProfile(window, 'Ana Ruiz', 'admin')
  await expect(option(window, 'Ana Ruiz')).toContainText('Administrador')
  await createProfile(window, 'Luis Ortega')
  await expect(option(window, 'Luis Ortega')).toBeVisible()

  const dialog = await createProfile(window, 'Pedro Sánchez')
  await expect(dialog.getByRole('alert')).toContainText('Ya hay 3 perfiles activos')
  await window.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(option(window, 'Pedro Sánchez')).toHaveCount(0)

  await selectUser(window, 'Luis Ortega')
  await window.keyboard.press('Alt+a')
  await expect(window.getByRole('alert').filter({ hasText: 'Ya hay 2 administradores activos' })).toBeVisible()
  await expect(option(window, 'Luis Ortega')).toContainText('Empleado')
})

test('restablecer, Mi contraseña y Bitácora con teclado; axe sin violaciones serias (CA6, CA8, CA12, CA14, A20)', async () => {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await openUsers(window)
  expect(await seriousA11yViolations(window)).toEqual([])
  const banner = window.getByRole('banner')
  for (const shortcut of ['Alt+U', 'Alt+B', 'Alt+C', 'Ctrl+Q']) await expect(banner.locator('kbd', { hasText: shortcut })).toBeVisible()
  await expect(window.getByRole('button', { name: /Crear perfil/ }).locator('kbd', { hasText: 'Ctrl+N' })).toBeVisible()

  // A20: axe con el diálogo abierto; Esc lo cierra y devuelve el foco.
  await window.keyboard.press('Control+n')
  await expect(window.getByRole('dialog', { name: 'Crear perfil' })).toBeVisible()
  expect(await seriousA11yViolations(window)).toEqual([])
  await window.keyboard.press('Escape')
  await expect(window.getByRole('dialog')).toHaveCount(0)

  await expect(await createProfile(window, 'Luis Ortega')).toHaveCount(0)
  await selectUser(window, 'Luis Ortega')
  await window.keyboard.press('Alt+r')
  const reset = window.getByRole('dialog', { name: 'Restablecer contraseña' })
  await expect(reset.getByLabel('Contraseña temporal')).toBeFocused()
  await window.keyboard.type('corta')
  await window.keyboard.press('Enter')
  await expect(reset.getByText('Escribe al menos 8 caracteres.')).toBeVisible()
  await window.keyboard.press('Control+a')
  await window.keyboard.type('Otra-Temporal-1')
  await window.keyboard.press('Enter')
  await expect(reset).toHaveCount(0)
  await expect(window.getByRole('status').filter({ hasText: 'Contraseña restablecida' })).toBeVisible()

  // Mi contraseña (CA8): errores junto al campo y guardado anunciado.
  await window.keyboard.press('Alt+c')
  await expect(heading(window)).toHaveText('Mi contraseña')
  expect(await seriousA11yViolations(window)).toEqual([])
  await expect(window.getByLabel('Contraseña actual')).toBeFocused()
  await window.keyboard.type('no-es-la-mia')
  await window.keyboard.press('Tab')
  await window.keyboard.type('corta')
  await window.keyboard.press('Tab')
  await window.keyboard.type('otra')
  await window.keyboard.press('Enter')
  const field = (label: string) => window.getByLabel(label, { exact: true })
  await expect(field('Contraseña nueva')).toHaveAttribute('aria-invalid', 'true')
  await expect(window.getByText('Escribe al menos 8 caracteres.')).toBeVisible()
  await expect(window.getByText('No coincide con la contraseña nueva.')).toBeVisible()
  await field('Contraseña nueva').fill('')
  await field('Contraseña nueva').focus()
  await window.keyboard.type('Nueva-de-Rosa-1')
  await window.keyboard.press('Tab')
  await window.keyboard.press('Control+a')
  await window.keyboard.type('Nueva-de-Rosa-1')
  await window.keyboard.press('Enter')
  await expect(window.getByText('La contraseña actual no es correcta.')).toBeVisible()
  await field('Contraseña actual').focus()
  await window.keyboard.press('Control+a')
  await window.keyboard.type(ADMIN_PW)
  await window.keyboard.press('Enter')
  await expect(window.getByRole('status').filter({ hasText: 'Contraseña guardada' })).toBeVisible()

  // Bitácora (CA14): del más reciente al más antiguo.
  await window.keyboard.press('Alt+b')
  await expect(heading(window)).toHaveText('Bitácora')
  expect(await seriousA11yViolations(window)).toEqual([])
  const rows = window.getByRole('main').getByRole('listitem')
  await expect(rows.first()).toContainText('Contraseña cambiada')
  await expect(rows.last()).toContainText('Administrador creado')
  await expect(window.getByRole('main')).toContainText('Contraseña restablecida')
  await expect(window.getByRole('main')).toContainText('Perfil creado')
  await window.keyboard.press('Alt+u')
  await expect(heading(window)).toHaveText('Usuarios')
})

test('un doble Enter no envía dos veces: ni alerta de nombre repetido ni cambio rechazado falso (CA5, CA8, CA13, R3)', async () => {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await openUsers(window)
  await expect(heading(window)).toHaveText('Usuarios')

  await window.keyboard.press('Control+n')
  const dialog = window.getByRole('dialog', { name: 'Crear perfil' })
  await expect(dialog.getByLabel('Nombre')).toBeFocused()
  await window.keyboard.type('Luis Ortega')
  await window.keyboard.press('Tab')
  await window.keyboard.press('Tab')
  await window.keyboard.type(TEMP_PW)
  await window.keyboard.press('Enter')
  await window.keyboard.press('Enter')
  await expect(dialog).toHaveCount(0)
  await expect(option(window, 'Luis Ortega')).toBeVisible()
  await expect(window.getByRole('alert').filter({ hasText: /Ya existe/ })).toHaveCount(0)

  await window.keyboard.press('Alt+c')
  await expect(heading(window)).toHaveText('Mi contraseña')
  await expect(window.getByLabel('Contraseña actual')).toBeFocused()
  await window.keyboard.type(ADMIN_PW)
  await window.keyboard.press('Tab')
  await window.keyboard.type('Nueva-de-Rosa-1')
  await window.keyboard.press('Tab')
  await window.keyboard.type('Nueva-de-Rosa-1')
  await window.keyboard.press('Enter')
  await window.keyboard.press('Enter')
  await expect(window.getByRole('status').filter({ hasText: 'Contraseña guardada' })).toBeVisible()

  // La Bitácora se lee después de que ambos envíos (si los hubo) terminaron: Usuarios → Bitácora.
  await window.keyboard.press('Alt+b')
  await expect(heading(window)).toHaveText('Bitácora')
  const main = window.getByRole('main')
  await expect(main.getByRole('listitem').filter({ hasText: 'Perfil creado' })).toHaveCount(1)
  await expect(main.getByRole('listitem').filter({ hasText: 'Contraseña cambiada' })).toHaveCount(1)
  await expect(main).not.toContainText('rechazad')
})

test('el foco nunca cae en el vacío: título de la sección al entrar y al navegar, y el perfil tras una acción con el ratón (CA12, R5, R6)', async () => {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await openUsers(window)
  const title = (name: string) => window.getByRole('heading', { level: 1, name })
  await expect(title('Usuarios')).toBeFocused()

  await createProfile(window, 'Luis Ortega')
  await expect(option(window, 'Luis Ortega')).toBeVisible()
  await window.keyboard.press('Alt+b')
  await expect(title('Bitácora')).toBeFocused()
  await window.keyboard.press('Alt+u')
  await expect(title('Usuarios')).toBeFocused()

  await selectUser(window, 'Luis Ortega')
  const luis = window.getByRole('group', { name: 'Elige un perfil' }).getByRole('radio', { name: /Luis Ortega/ })
  await option(window, 'Luis Ortega').getByRole('button', { name: /Desactivar/ }).click()
  await expect(option(window, 'Luis Ortega')).toContainText('Desactivado')
  await expect(luis).toBeFocused()
  await option(window, 'Luis Ortega').getByRole('button', { name: /Reactivar/ }).click()
  await expect(option(window, 'Luis Ortega')).toContainText('Activo')
  await expect(luis).toBeFocused()

  // Empleado: entra al Catálogo con el foco en buscar; en Mi contraseña, en su primer campo.
  await window.keyboard.press('Control+q')
  await loginAs(window, 'Luis Ortega', TEMP_PW)
  await expect(heading(window)).toHaveText('Contraseña nueva')
  await window.keyboard.type('Nueva-de-Luis-1')
  await window.keyboard.press('Tab')
  await window.keyboard.type('Nueva-de-Luis-1')
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Catálogo')
  await expect(window.getByRole('searchbox')).toBeFocused()
  await openSection(window, 'Alt+c', 'Mi contraseña')
  await expect(window.getByLabel('Contraseña actual')).toBeFocused()
})

test('el título que recibe el foco no lleva el anillo de los controles; un botón con foco sí (CA12, fix foco-titulos)', async () => {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await openUsers(window)
  const outline = (el: Element) => getComputedStyle(el).outlineStyle
  for (const [keys, name] of [
    ['', 'Usuarios'],
    ['Alt+b', 'Bitácora'],
    ['Alt+u', 'Usuarios']
  ] as const) {
    if (keys) await window.keyboard.press(keys)
    const title = window.getByRole('heading', { level: 1, name })
    await expect(title).toBeFocused()
    // Solo cuenta si el navegador lo considera foco visible (si no, pasaría sin el arreglo).
    expect(await title.evaluate((el) => el.matches(':focus-visible'))).toBe(true)
    expect(await title.evaluate(outline)).toBe('none')
  }
  // El foco visible de los controles sigue ahí: Tab desde el título llega a «Crear perfil».
  await window.keyboard.press('Tab')
  const create = window.getByRole('button', { name: /Crear perfil/ })
  await expect(create).toBeFocused()
  expect(await create.evaluate(outline)).toBe('solid')
})
