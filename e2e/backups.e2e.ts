/// <reference lib="dom" />
// Respaldos y restauración sin ratón y con axe (spec 005: CA1–CA8, CA10, CA12–CA14).
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import type { Api } from '../src/shared/ipc/channels'
import { DAY, holdChannel, holdPicker, pickerIsOpen, pickNext, releaseChannel, releasePicker, setMeta, withDatabase } from './helpers/backup-data'
import { act, ADMIN, ADMIN_PW, control, counted, heading, main, openSection, pieces, seedCatalog, seedMovement, seedSale } from './helpers/catalog-data'
import { createAdmin, launchApp, loginAs, readLog, seriousA11yViolations, type LaunchedApp } from './helpers/launch'

let launched: LaunchedApp | undefined
let usb: string
test.beforeEach(() => {
  usb = mkdtempSync(join(tmpdir(), 'refaccionaria-usb-'))
})
test.afterEach(async () => {
  const dir = launched?.userDataDir
  await launched?.close()
  launched = undefined
  for (const d of [usb, dir]) if (d) rmSync(d, { recursive: true, force: true })
})

const EMPTY_CATALOG = 'Aún no hay productos'
const OTHER_DISK = { REFACCIONARIA_TEST_DISK: 'other' }
const start = async (options: { userDataDir?: string; env?: Record<string, string> } = {}) => (launched = await launchApp({ ...options, keepData: true }))
/** Cierra y vuelve a abrir con los mismos datos. */
const reopen = async (options: { env?: Record<string, string>; between?: (userDataDir: string) => void } = {}) => {
  const { userDataDir } = launched!
  await launched!.close()
  options.between?.(userDataDir)
  return start({ userDataDir, env: options.env })
}
const rows = (window: Page) => window.getByRole('group', { name: 'Elige un respaldo' }).getByRole('radio')
const status = (window: Page, text: string | RegExp) => main(window).getByRole('status').filter({ hasText: text })
const alert = (window: Page, text: string | RegExp) => main(window).getByRole('alert').filter({ hasText: text })
/** Tab hasta que el elemento tenga el foco: así se comprueba que se llega con teclado. */
async function tabTo(window: Page, target: ReturnType<Page['locator']>) {
  for (let i = 0; i < 25; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return
    await window.keyboard.press('Tab')
  }
  throw new Error('no se llegó con Tab')
}
/** El respaldo diario se hace justo después de abrir la ventana: se espera su registro. */
const dailyDone = (times = 1) => expect.poll(() => readLog(launched!.userDataDir).filter((e) => e.message === 'backup.created' && e.context?.kind === 'daily').length).toBe(times)

test('respaldo diario, copia a USB, cancelada y fallida (CA1, CA3–CA5, CA13, TM9)', async () => {
  let { window } = await start()
  await createAdmin(window, ADMIN, ADMIN_PW)
  await openSection(window, 'Respaldos')
  await expect(main(window)).toContainText('Aún no hay respaldos')
  ;({ window } = await reopen({ env: OTHER_DISK }))
  await dailyDone()
  await loginAs(window, ADMIN, ADMIN_PW)
  await openSection(window, 'Catálogo')
  // Administrador de hoy: todavía no toca copiar. Con la lista a la vista ya se sabe si hay aviso.
  await expect(window.locator('.nota--pending')).toHaveCount(0)
  await expect(main(window)).toContainText(EMPTY_CATALOG)
  await expect(main(window)).not.toContainText('copia en USB')
  await openSection(window, 'Respaldos')
  await expect(heading(window)).toBeFocused()
  await expect(window.getByRole('link', { name: /Respaldos/ })).toHaveAttribute('aria-current', 'page')
  await expect(main(window)).toContainText('Nunca')
  await expect(main(window)).toContainText('En esta PC: el respaldo de hoy está hecho')
  for (const text of ['no va cifrada', 'bajo llave', 'contraseña de Windows', 'cifrado del disco']) await expect(main(window)).toContainText(text)
  await expect(rows(window)).toHaveCount(1)
  await expect(rows(window)).toHaveAccessibleName(/^Hoy, /)
  await expect(rows(window)).toHaveAccessibleDescription(/^Diario .+(KB|MB)$/)
  expect(await seriousA11yViolations(window)).toEqual([])

  const { app } = launched!
  await holdPicker(app, null)
  await act(window, 'Copiar a USB')
  await expect.poll(() => pickerIsOpen(app)).toBe(true)
  await expect(window.getByRole('button', { name: /Copiando…/ })).toHaveAttribute('aria-busy', 'true')
  await releasePicker(app)
  await expect(window.getByRole('button', { name: /Copiar a USB/ })).toBeVisible()
  await expect(main(window)).toContainText('Nunca')
  await pickNext(app, join(usb, 'retirada'))
  await act(window, 'Copiar a USB')
  await expect(alert(window, 'la USB se desconectó')).toContainText('La información de esta PC sigue igual.')
  await expect(main(window)).toContainText('Nunca')

  await pickNext(app, usb)
  await act(window, 'Copiar a USB')
  await expect(status(window, 'Copia guardada: Refaccionaria 20')).toContainText(`en ${usb}. Expulsa la USB desde Windows`)
  await expect(alert(window, /./)).toHaveCount(0)
  await expect(main(window)).toContainText('Al día')
  await expect(main(window)).toContainText(`por ${ADMIN}`)
  await expect(main(window)).not.toContainText('Nunca')
  expect(readdirSync(usb)).toEqual([expect.stringMatching(/^Refaccionaria \d{4}-\d\d-\d\d \d{6}\.sqlite$/)])
  expect(await seriousA11yViolations(window)).toEqual([])

  await openSection(window, 'Bitácora')
  const events = main(window).getByRole('listitem')
  await expect(events.filter({ hasText: 'Copia en USB' })).toHaveCount(2)
  await expect(events.filter({ hasText: 'Copia en USB fallida' })).toHaveCount(1)

  // Al volver a abrir el mismo día no se hace otro.
  ;({ window } = await reopen())
  await loginAs(window, ADMIN, ADMIN_PW)
  await openSection(window, 'Respaldos')
  await expect(rows(window)).toHaveCount(1)
  await dailyDone(1)
})

test('avisos del mostrador y del catálogo: copia vencida y diario fallido; en el mismo disco no cuenta y al copiar se quita (CA2, CA4, CA6)', async () => {
  let { window } = await start()
  await createAdmin(window, ADMIN, ADMIN_PW)
  ;({ window } = await reopen({
    between: (dir) => {
      setMeta(dir, 'usb_copy_last', JSON.stringify({ at: Date.now() - 9 * DAY, by: ADMIN }))
      // Un archivo donde va la carpeta: el respaldo diario no se puede guardar.
      rmSync(join(dir, 'backups'), { recursive: true, force: true })
      writeFileSync(join(dir, 'backups'), '')
    }
  }))
  await expect.poll(() => readLog(launched!.userDataDir).some((e) => e.message === 'backup.failed')).toBe(true)
  await loginAs(window, ADMIN, ADMIN_PW)
  await expect(status(window, 'No se pudo hacer el respaldo de hoy')).toContainText('La última copia en USB se hizo hace 9 días')
  expect(await seriousA11yViolations(window)).toEqual([])
  // No impide trabajar: el foco sigue en buscar.
  await expect(window.getByRole('searchbox')).toBeFocused()
  await openSection(window, 'Respaldos')
  await expect(main(window)).toContainText('Hace 9 días')
  await expect(main(window)).toContainText('Ya toca otra copia: si esta PC se descompone')
  await expect(main(window)).toContainText('No se pudo hacer el respaldo de hoy')

  // La carpeta temporal está en la misma letra que los datos: no hace falta preguntar a Windows
  // (la consulta de verdad se prueba en `disk.test.ts`).
  await pickNext(launched!.app, usb)
  await act(window, 'Copiar a USB')
  await expect(status(window, 'Copia guardada')).toContainText('no cuenta como copia en USB')
  await expect(main(window)).toContainText('Hace 9 días')

  ;({ window } = await reopen({
    env: OTHER_DISK,
    between: (dir) => {
      rmSync(join(dir, 'backups'))
      mkdirSync(join(dir, 'backups'))
    }
  }))
  await loginAs(window, ADMIN, ADMIN_PW)
  await expect(status(window, 'La última copia en USB se hizo hace 9 días')).toBeVisible()
  await openSection(window, 'Catálogo')
  await expect(status(window, 'La última copia en USB se hizo hace 9 días')).toBeVisible()
  await expect(main(window)).not.toContainText('No se pudo hacer')
  await tabTo(window, window.getByRole('button', { name: /Ir a Respaldos/ }))
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Respaldos')
  await pickNext(launched!.app, usb)
  await act(window, 'Copiar a USB')
  await expect(main(window)).toContainText('Al día')
  await openSection(window, 'Catálogo')
  await expect(window.locator('.nota--pending')).toHaveCount(0)
  await expect(main(window)).toContainText(EMPTY_CATALOG)
  await expect(pieces(window)).toHaveCount(0)
  await expect(main(window)).not.toContainText('copia en USB')
})

test('restaurar desde la lista y desde un archivo: resumen, contraseña, bitácora completa y respaldo previo (CA7, CA8, CA12, CA14)', async () => {
  let { window } = await start()
  await createAdmin(window, ADMIN, ADMIN_PW)
  const { products } = await seedCatalog(window)
  await seedMovement(window, products.balatas, counted('12'))
  await seedSale(window, products.balatas)
  ;({ window } = await reopen({ env: OTHER_DISK }))
  await dailyDone()
  await loginAs(window, ADMIN, ADMIN_PW)
  await openSection(window, 'Catálogo')
  await expect(pieces(window)).toHaveCount(5)
  // Después del respaldo: un perfil nuevo, que se perderá, y su evento, que no.
  await window.evaluate(() => (globalThis as unknown as { api: Api }).api.createUser({ name: 'Luis Ortega', role: 'empleado', temporaryPassword: 'Temporal-2026' }))
  // Y dos ventas, que también se perderán (008 CA15), con una nota a medias (008 CA8).
  await seedSale(window, products.balatas)
  await seedSale(window, products.balatas)
  await openSection(window, 'Mostrador')
  await act(window, 'Agregar Balatas delanteras')
  await openSection(window, 'Respaldos')
  await tabTo(window, rows(window))

  // Todo lo que se anuncia mientras se comprueba y se restaura, aunque dure poco.
  await window.evaluate(() => {
    const seen: string[] = []
    Object.assign(globalThis, { seen })
    new MutationObserver(() => {
      for (const el of document.querySelectorAll('[role="status"]')) if (el.textContent && !seen.includes(el.textContent)) seen.push(el.textContent)
    }).observe(document.body, { subtree: true, childList: true, characterData: true })
  })
  await act(window, 'Restaurar este respaldo')
  await expect(heading(window)).toHaveText(/^Volver al \d+ de /)
  const password = window.getByLabel('Tu contraseña de ahora')
  await expect(password).toBeFocused()
  await expect(password).toHaveAccessibleDescription(/^Se perderá todo lo hecho después del .+La bitácora se conserva completa\./)
  await expect(window.getByRole('row', { name: 'Productos 5 5' })).toBeVisible()
  await expect(window.getByRole('row', { name: 'Perfiles 2 1' })).toBeVisible()
  await expect(window.getByRole('row', { name: 'Ventas 3 1' })).toBeVisible()
  await expect(main(window)).toContainText('También se pierde la nota sin cobrar que está en el mostrador.')
  await expect(main(window)).toContainText('Se perderá todo lo hecho después del')
  await expect(main(window)).toContainText('ventas, cancelaciones, devoluciones, gastos, otros ingresos, productos, existencias y perfiles.')
  await expect(main(window)).toContainText('La bitácora se conserva completa.')
  await expect(main(window)).toContainText('Entrarás con la contraseña que tenías ese día.')
  expect(await seriousA11yViolations(window)).toEqual([])

  await act(window, 'Cancelar')
  await expect(heading(window)).toHaveText('Respaldos')
  await expect(rows(window)).toBeFocused()
  await act(window, 'Restaurar este respaldo')
  await expect(password).toBeFocused()
  await window.keyboard.type('no-es-esta')
  await window.keyboard.press('Enter')
  await expect(alert(window, 'Contraseña incorrecta')).toBeVisible()
  await expect(password).toBeFocused()

  await holdChannel(launched!.app, 'backup:restore')
  const title = await heading(window).textContent()
  await window.keyboard.type(ADMIN_PW)
  await window.keyboard.press('Enter')
  await expect(window.getByRole('button', { name: /Restaurando…/ })).toBeVisible()
  await expect(window.locator('[inert]').getByText(ADMIN)).toHaveCount(1)
  // La barra no recibe clics y «Cancelar» no actúa.
  for (const name of ['Catálogo', 'Salir', 'Cancelar']) await control(window, name).click({ force: true })
  await window.mouse.move(0, 0)
  await expect(window.getByRole('button', { name: /Restaurando…/ })).toBeVisible()
  await expect(heading(window)).toHaveText(title!)
  await releaseChannel(launched!.app)
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  await expect(status(window, 'Se restauró el respaldo del')).toContainText('Entra con la contraseña que tenías ese día.')
  expect(await window.evaluate(() => (globalThis as unknown as { seen: string[] }).seen)).toEqual(expect.arrayContaining(['Comprobando el respaldo…', 'Restaurando…']))
  await expect(window.getByRole('radio')).toHaveCount(1) // Luis ya no está
  expect(await seriousA11yViolations(window)).toEqual([])

  await loginAs(window, ADMIN, ADMIN_PW)
  await openSection(window, 'Catálogo')
  await expect(pieces(window)).toHaveCount(5)
  await openSection(window, 'Mostrador')
  await expect(main(window)).toContainText('La nota está vacía')
  // La venta siguiente no repite un folio ya usado, aunque su venta ya no esté (008 CA15).
  await seedSale(window, products.balatas)
  await openSection(window, 'Ventas de hoy', 'Ventas')
  await expect(window.getByRole('radio', { name: 'Venta F-000004' })).toHaveCount(1)
  await expect(window.getByRole('radio', { name: 'Venta F-000001' })).toHaveCount(1)
  await expect(window.getByRole('radio')).toHaveCount(2)
  await openSection(window, 'Bitácora')
  const events = main(window).getByRole('listitem')
  await expect(events.filter({ hasText: 'Respaldo restaurado' })).toContainText('diario · de esta PC')
  await expect(events.filter({ hasText: 'Perfil creado' })).toContainText('Luis Ortega')
  await expect(events.filter({ hasText: 'Restauración rechazada' })).toContainText('contraseña incorrecta')

  await openSection(window, 'Respaldos')
  await expect(rows(window)).toHaveCount(2)
  await expect(rows(window).first()).toHaveAccessibleDescription(/^Antes de restaurar/)

  // Desde un archivo: uno que no es respaldo se rechaza sin abrir la confirmación.
  const { app } = launched!
  writeFileSync(join(usb, 'otro.sqlite'), 'esto no es una base')
  await pickNext(app, join(usb, 'otro.sqlite'))
  await act(window, 'Restaurar desde un archivo')
  await expect(alert(window, 'no es un respaldo de Refaccionaria')).toBeVisible()
  await expect(heading(window)).toHaveText('Respaldos')
  await pickNext(app, usb)
  await act(window, 'Copiar a USB')
  await expect(status(window, 'Copia guardada')).toBeVisible()
  await pickNext(app, join(usb, readdirSync(usb).find((f) => f.startsWith('Refaccionaria '))!))
  await act(window, 'Restaurar desde un archivo')
  await expect(heading(window)).toHaveText(/^Volver al/)
  await expect(main(window)).toContainText('Copia en USB del')
  for (let i = 0; i < 4; i++) {
    await window.keyboard.type('mala')
    await window.keyboard.press('Enter')
    await expect(alert(window, 'Contraseña incorrecta')).toBeVisible()
    await expect(window.getByRole('button', { name: /^Restaurar/ })).not.toHaveAttribute('aria-busy')
  }
  // El quinto, desde el botón: al quedar deshabilitado perdería el foco.
  await window.keyboard.type('mala')
  await tabTo(window, window.getByRole('button', { name: /^Restaurar/ }))
  await window.keyboard.press('Enter')
  await expect(alert(window, 'Demasiados intentos')).toBeVisible()
  await expect(password).toBeFocused()
  await expect(main(window)).toContainText(/En espera \d:\d\d/)
  await expect(window.getByRole('button', { name: /^Restaurar/ })).toBeDisabled()
  expect(await seriousA11yViolations(window)).toEqual([])
  await act(window, 'Cancelar')
  await expect(window.getByRole('button', { name: /Restaurar desde un archivo/ })).toBeFocused()
})

test('una copia en curso no se pierde de vista al cambiar de sección, ni quita el foco (CA4, CA5, TM9)', async () => {
  let { window } = await start()
  await createAdmin(window, ADMIN, ADMIN_PW)
  ;({ window } = await reopen({ env: OTHER_DISK }))
  await dailyDone()
  const { app, userDataDir } = launched!
  const prepared = () => readdirSync(join(userDataDir, 'data')).filter((f) => f.startsWith('restaurar'))
  await loginAs(window, ADMIN, ADMIN_PW)
  await openSection(window, 'Respaldos')
  await tabTo(window, rows(window))

  await holdPicker(app, usb)
  await act(window, 'Copiar a USB')
  await expect.poll(() => pickerIsOpen(app)).toBe(true)
  await expect(window.getByRole('button', { name: /Copiando…/ })).toBeFocused()
  await openSection(window, 'Catálogo')
  await openSection(window, 'Respaldos')
  await expect(window.getByRole('button', { name: /Copiando…/ })).toHaveAttribute('aria-busy', 'true')
  await openSection(window, 'Catálogo')
  await releasePicker(app)
  await expect.poll(() => readLog(userDataDir).some((e) => e.message === 'backup.usb.created')).toBe(true)
  await openSection(window, 'Respaldos')
  await expect(status(window, 'Copia guardada')).toBeVisible()
  await expect(main(window)).toContainText('Al día')
  // Ya visto, no vuelve a aparecer.
  await openSection(window, 'Catálogo')
  await openSection(window, 'Respaldos')
  await expect(main(window)).toContainText('Al día')
  await expect(status(window, 'Copia guardada')).toHaveCount(0)

  // Con la pantalla abierta, la lista se actualiza sola cada minuto.
  await window.clock.install()
  await openSection(window, 'Catálogo')
  await openSection(window, 'Respaldos')
  await expect(rows(window)).toHaveCount(1)
  const backups = join(userDataDir, 'backups')
  const older = join(backups, 'refaccionaria-20260105-090000-esquema-4-diario.sqlite')
  copyFileSync(join(backups, readdirSync(backups)[0]!), older)
  await window.clock.fastForward(50_000)
  await expect(rows(window)).toHaveCount(1)
  await window.clock.fastForward(15_000)
  await expect(rows(window)).toHaveCount(2)
  rmSync(older)
  await window.clock.fastForward(65_000)
  await expect(rows(window)).toHaveCount(1)
  await window.clock.resume()

  // Al volver mientras se comprueba uno de la lista, se ve cuál es.
  await holdChannel(app, 'backup:open')
  await tabTo(window, rows(window))
  await act(window, 'Restaurar este respaldo')
  await expect(window.getByRole('button', { name: /Comprobando el respaldo…/ })).toBeVisible()
  await openSection(window, 'Catálogo')
  await openSection(window, 'Respaldos')
  await expect(rows(window)).toBeChecked()
  await expect(window.getByRole('button', { name: /Comprobando el respaldo…/ })).toHaveAttribute('aria-busy', 'true')
  await releaseChannel(app)
  await expect(heading(window)).toHaveText(/^Volver al/)
  await act(window, 'Cancelar')
  await expect(rows(window)).toBeFocused()
  await openSection(window, 'Catálogo')

  // Un respaldo abierto se descarta al cambiar de sección y al cerrar la sesión.
  for (const go of [() => openSection(window, 'Catálogo'), () => act(window, 'Salir')]) {
    await openSection(window, 'Respaldos')
    await tabTo(window, rows(window))
    await act(window, 'Restaurar este respaldo')
    await expect(heading(window)).toHaveText(/^Volver al/)
    expect(prepared()).not.toEqual([])
    await go()
    await expect.poll(prepared).toEqual([])
  }
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  await loginAs(window, ADMIN, ADMIN_PW)

  // Si al restaurar ya venció, vuelve a la lista, lo dice y el foco queda en el renglón.
  await openSection(window, 'Respaldos')
  await tabTo(window, rows(window))
  await act(window, 'Restaurar este respaldo')
  await expect(heading(window)).toHaveText(/^Volver al/)
  await window.evaluate(() => (globalThis as unknown as { api: Api }).api.openBackup({ from: 'list', file: 'no-esta.sqlite' }))
  await window.evaluate(() => {
    const texts: string[] = []
    Object.assign(globalThis, { alerts: texts })
    new MutationObserver((changes) => {
      // Solo cuenta lo que entra en una región que ya estaba: es lo que se anuncia.
      for (const { target } of changes) if (target instanceof Element && target.matches('[role="alert"]') && target.textContent) texts.push(target.textContent)
    }).observe(document.body, { subtree: true, childList: true })
  })
  await window.keyboard.type(ADMIN_PW)
  await window.keyboard.press('Enter')
  await expect(alert(window, 'Vuelve a elegir el respaldo.')).toBeVisible()
  await expect(rows(window)).toBeFocused()
  expect(await window.evaluate(() => (globalThis as unknown as { alerts: string[] }).alerts)).toEqual(['Vuelve a elegir el respaldo.'])
  await openSection(window, 'Bitácora')
  await expect(main(window).getByRole('listitem').filter({ hasText: 'Acceso denegado' })).toHaveCount(0)
})

test('PC nueva: restaurar en el primer arranque con un administrador del respaldo (CA10, TM2)', async () => {
  let { window } = await start({ env: OTHER_DISK })
  await createAdmin(window, ADMIN, ADMIN_PW)
  await seedCatalog(window)
  await openSection(window, 'Respaldos')
  await pickNext(launched!.app, usb)
  await act(window, 'Copiar a USB')
  await expect(status(window, 'Copia guardada')).toBeVisible()
  await act(window, 'Salir')
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  // Con perfiles, la opción no existe.
  await expect(window.getByRole('button', { name: /Restaurar/ })).toHaveCount(0)
  const first = launched!.userDataDir
  await launched!.close()
  rmSync(first, { recursive: true, force: true })

  const file = join(usb, readdirSync(usb)[0]!)
  ;({ window } = await start())
  await expect(heading(window)).toHaveText('Crear administrador')
  await expect(main(window)).toContainText('¿Ya usabas el programa en otra PC?')
  await pickNext(launched!.app, file)
  await act(window, 'Restaurar un respaldo')
  await expect(heading(window)).toHaveText(/^Volver al/)
  await expect(window.getByLabel('Nombre')).toBeFocused()
  await expect(main(window)).not.toContainText('Hoy hay')
  await expect(main(window)).not.toContainText('Se perderá')
  await expect(window.getByRole('row', { name: 'Productos 5' })).toBeVisible()
  expect(await seriousA11yViolations(window)).toEqual([])

  const problem = 'El nombre o la contraseña no son de un administrador de ese respaldo.'
  await window.keyboard.type('Nadie')
  await window.keyboard.press('Tab')
  for (let i = 0; i < 4; i++) {
    await window.keyboard.type(ADMIN_PW)
    await window.keyboard.press('Enter')
    await expect(alert(window, problem)).toBeVisible()
    await expect(window.getByRole('button', { name: /^Restaurar/ })).not.toHaveAttribute('aria-busy')
  }
  await window.keyboard.type(ADMIN_PW)
  await window.keyboard.press('Enter')
  await expect(main(window)).toContainText(/En espera \d:\d\d/)

  const fill = async () => {
    await pickNext(launched!.app, file)
    await expect(heading(window)).toHaveText('Crear administrador')
    await act(window, 'Restaurar un respaldo')
    await expect(window.getByLabel('Nombre')).toBeFocused()
    await window.keyboard.type(ADMIN.toUpperCase())
    await window.keyboard.press('Tab')
    await window.keyboard.type(ADMIN_PW)
    await window.keyboard.press('Enter')
  }
  // La espera sigue al cerrar y abrir, también con los datos correctos.
  ;({ window } = await reopen())
  await fill()
  await expect(main(window)).toContainText(/En espera \d:\d\d/)
  ;({ window } = await reopen({ between: (dir) => setMeta(dir, 'restore_attempts', null) }))
  await fill()
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  await expect(status(window, 'Se restauró el respaldo del')).toBeVisible()
  await loginAs(window, ADMIN, ADMIN_PW)
  await openSection(window, 'Catálogo')
  await expect(pieces(window)).toHaveCount(5)
  await openSection(window, 'Respaldos')
  await expect(main(window)).toContainText('Al día') // la copia en USB cuenta como la última
  const { userDataDir } = launched!
  await launched!.close()
  expect(withDatabase(userDataDir, (db) => db.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action = 'backup.restored' AND result = 'ok'").get())).toEqual({ n: 1 })
})
