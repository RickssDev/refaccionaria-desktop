/// <reference lib="dom" />
// El programa sin atajos de teclado (spec 007: CA1–CA6).
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import type { Api } from '../src/shared/ipc/channels'
import { pickNext } from './helpers/backup-data'
import { act, ADMIN, ADMIN_PW, control, counted, EMPLOYEE, EMPLOYEE_PW, expectPieces, heading, main, openSection, piece, pieces, searchBox, seedCatalog, seedMovement, vehicleBox } from './helpers/catalog-data'
import { createAdmin, launchApp, loginAs, seriousA11yViolations, waitForApp, type LaunchedApp } from './helpers/launch'

let launched: LaunchedApp | undefined
test.afterEach(async () => {
  await launched?.close()
  launched = undefined
})

/** Todas las combinaciones que alguna pantalla tuvo como atajo. */
const OLD = ['F2', 'F3', 'F4', 'F6', 'F7', 'F8', 'Alt+q', 'Alt+i', 'Alt+r', 'Alt+a', 'Alt+d', 'Alt+e', 'Alt+m', 'Control+d', 'Control+u', 'Control+g', 'Control+Shift+G', 'Control+n', 'Control+Shift+N', 'Delete', 'Escape', 'Alt+t', 'Alt+c', 'Alt+u', 'Alt+p', 'Alt+b', 'Control+q']

/** Lo que se ve y dónde está el foco. */
const state = (window: Page) =>
  window.evaluate(() => {
    const at = document.activeElement
    const values = [...document.querySelectorAll('input, select')].map((el) => (el as HTMLInputElement).value + String((el as HTMLInputElement).checked))
    return { text: document.body.innerText, dialogs: document.querySelectorAll('dialog[open]').length, values, focus: at && `${at.tagName} ${at.id} ${at.textContent.slice(0, 40)}` }
  })

/** Ninguna indicación de teclas, a la vista ni para el lector de pantalla (CA1). */
async function clean(window: Page, name: string) {
  expect(await window.locator('kbd, [aria-keyshortcuts], [accesskey]').count(), name).toBe(0)
  expect(await window.evaluate(() => document.body.innerText), name).not.toMatch(/\b(Ctrl|Alt|Esc|Supr|Enter)\b|\bF[2-8]\b|[↑↓]/)
}
/** Y las combinaciones de antes no cambian nada (CA2). */
async function inert(window: Page, name: string) {
  await clean(window, name)
  const before = await state(window)
  for (const key of OLD) await window.keyboard.press(key)
  await window.waitForTimeout(250) // lo que se comprueba es que no pasa nada
  expect(await state(window), name).toEqual(before)
}

async function open() {
  launched = await launchApp()
  const { app, window } = launched
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.setContentSize(1366, 768))
  await expect.poll(() => window.evaluate(() => [innerWidth, innerHeight])).toEqual([1366, 768])
  await waitForApp(window)
  await pickNext(app, null)
  return window
}
async function prepared() {
  const window = await open()
  await createAdmin(window, ADMIN, ADMIN_PW)
  const { products } = await seedCatalog(window)
  await seedMovement(window, products.llanta, counted('2'))
  await openSection(window, 'Usuarios')
  await openSection(window, 'Catálogo')
  await expect(pieces(window)).toHaveCount(5)
  return window
}
const chooseLlanta = async (window: Page) => {
  await window.getByRole('radio', { name: 'Llanta trasera', exact: true }).focus()
  await expect(control(window, 'Ver ficha')).toBeVisible()
}

test('entrar: ninguna pantalla nombra teclas ni responde a los atajos de antes (CA1, CA2)', async () => {
  const window = await open()
  await expect(heading(window)).toHaveText('Crear administrador')
  await inert(window, 'Crear administrador')
  await createAdmin(window, ADMIN, ADMIN_PW)
  await expect(heading(window)).toHaveText('Mostrador')
  await inert(window, 'Mostrador')
  await openSection(window, 'Catálogo')
  await expect(main(window)).toContainText('Aún no hay productos')
  await inert(window, 'Catálogo vacío')
  await window.evaluate((i) => (globalThis as unknown as { api: Api }).api.createUser(i), { name: EMPLOYEE, role: 'empleado' as const, temporaryPassword: EMPLOYEE_PW })
  await act(window, 'Salir')
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  await expect(window.getByRole('radio', { name: new RegExp(EMPLOYEE) })).toBeVisible()
  await inert(window, 'Entrada')
  await loginAs(window, EMPLOYEE, EMPLOYEE_PW)
  await expect(heading(window)).toHaveText('Contraseña nueva')
  await inert(window, 'Contraseña nueva')
})

test('trabajar: ninguna pantalla nombra teclas ni responde a los atajos de antes (CA1, CA2)', async () => {
  const window = await prepared()
  const usb = mkdtempSync(join(tmpdir(), 'refaccionaria-usb-'))
  try {
    await window.evaluate((i) => (globalThis as unknown as { api: Api }).api.createUser(i), { name: EMPLOYEE, role: 'empleado' as const, temporaryPassword: EMPLOYEE_PW })
    await chooseLlanta(window)
    await inert(window, 'Catálogo con una pieza elegida')
    await act(window, 'Ver ficha')
    await expect(heading(window)).toHaveText('Llanta trasera')
    await expect(main(window)).toContainText('Movimientos')
    await inert(window, 'Ficha')
    await act(window, 'Desactivar')
    await expect(window.getByRole('dialog')).toBeVisible()
    await clean(window, 'Confirmación')
    await act(window, 'Cancelar')
    await act(window, 'Entrada')
    await expect(main(window).getByLabel(/^Cuántas/)).toBeFocused()
    await inert(window, 'Entrada de mercancía')
    await act(window, 'Volver')
    await act(window, 'Editar')
    await expect(main(window).getByLabel(/^Nombre/)).toHaveValue('Llanta trasera')
    // Sobre «Quitar» actuaba Supr.
    await window.getByRole('button', { name: /^Quitar Italika DT150/ }).focus()
    await inert(window, 'Editar producto')
    await act(window, 'Cancelar')
    await act(window, 'Volver')

    await act(window, 'Motos y categorías')
    await window.getByRole('radio', { name: /TRX 250/ }).focus()
    await expect(control(window, 'Eliminar')).toBeVisible()
    await inert(window, 'Motos y categorías')
    await act(window, 'Agregar moto')
    await expect(window.getByRole('dialog')).toBeVisible()
    await clean(window, 'Moto nueva')
    await act(window, 'Cancelar')

    await openSection(window, 'Usuarios')
    await window.getByRole('radio', { name: new RegExp(EMPLOYEE) }).focus()
    await window.keyboard.press('Space')
    await act(window, 'Desactivar')
    await expect(main(window)).toContainText('elígelo para reactivarlo')
    await inert(window, 'Usuarios')
    await act(window, 'Crear perfil')
    await expect(window.getByRole('dialog')).toBeVisible()
    await clean(window, 'Crear perfil')
    await act(window, 'Cancelar')

    await openSection(window, 'Respaldos')
    await expect(main(window)).toContainText('Aún no hay respaldos')
    await inert(window, 'Respaldos')
    await pickNext(launched!.app, usb)
    await act(window, 'Copiar a USB')
    await expect(window.getByRole('status').filter({ hasText: 'Copia guardada' })).toBeVisible()
    await pickNext(launched!.app, join(usb, readdirSync(usb)[0]!))
    await act(window, 'Restaurar desde un archivo')
    await expect(heading(window)).toHaveText(/^Volver al/)
    await inert(window, 'Restaurar')
    await act(window, 'Cancelar')
    await pickNext(launched!.app, null)
    await openSection(window, 'Bitácora')
    await inert(window, 'Bitácora')
    await openSection(window, 'Mi contraseña')
    await inert(window, 'Mi contraseña')
  } finally {
    rmSync(usb, { recursive: true, force: true })
  }
})

test('la falla al iniciar no se cierra con Esc, solo con su botón (CA1, CA2)', async () => {
  const window = await open()
  await launched!.app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('app:get-status')
    ipcMain.handle('app:get-status', () => ({ ok: false, error: { code: 'INTERNAL', operationId: 'op-7f3a9c' } }))
  })
  await window.reload()
  await expect(control(window, 'Cerrar Refaccionaria')).toBeFocused()
  await inert(window, 'Falla al iniciar')
})

test('«Agregar modelo» hace con el ratón lo que solo se podía con una tecla, y no estorba en Universal (CA3)', async () => {
  const window = await prepared()
  await act(window, 'Agregar producto')
  await expect(heading(window)).toHaveText('Producto nuevo')
  await act(window, 'Agregar modelo')
  const dialog = window.getByRole('dialog', { name: 'Moto o cuatrimoto nueva' })
  await expect(dialog.getByLabel(/^Marca/)).toBeFocused()
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(control(window, 'Agregar modelo')).toBeFocused()
  expect(await seriousA11yViolations(window)).toEqual([])
  await window.getByRole('radio', { name: 'Universal' }).check()
  await expect(control(window, 'Agregar modelo')).toHaveCount(0)
})

test('«Agregar producto» lleva siempre el color de la acción principal, y es el único (CA4)', async () => {
  let window = await open()
  await createAdmin(window, ADMIN, ADMIN_PW)
  await openSection(window, 'Catálogo')
  const colored = async (when: string) => {
    const primary = main(window).locator('.button--primary')
    await expect(primary, when).toHaveCount(1)
    await expect(primary, when).toHaveText(/^Agregar producto/)
    // El rojo de la marca, relleno: sin él, el botón queda en blanco.
    await expect(primary, when).toHaveCSS('background-color', 'rgb(201, 48, 44)')
  }
  await expect(main(window)).toContainText('Aún no hay productos')
  await colored('vacío')
  await launched!.close()
  window = await prepared()
  await colored('con piezas')
  await chooseLlanta(window)
  await colored('con una pieza elegida')
  await act(window, 'Ver por surtir')
  await expect(heading(window)).toHaveText('Por surtir')
  await colored('por surtir')
  await act(window, 'Ver todo')
  await vehicleBox(window).click()
  await window.keyboard.type('ft150')
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Italika FT150')
  await colored('con moto')
  await searchBox(window).fill('zapata')
  await expect(main(window)).toContainText('No encontramos «zapata»')
  await colored('sin resultados')
  expect(await seriousA11yViolations(window)).toEqual([])
})

test('lo básico del teclado sigue igual: Tab, Enter, Espacio, flechas y Esc en ventanas y listas (CA5)', async () => {
  const window = await prepared()
  await expect(searchBox(window)).toBeFocused()
  // Un lector de códigos escribe el código y manda Enter.
  await window.keyboard.type('0007')
  await window.keyboard.press('Enter')
  await expectPieces(window, ['Llanta trasera'])
  await expect(window.getByRole('radio', { name: 'Llanta trasera', exact: true })).toBeFocused()
  await window.keyboard.press('Tab')
  await expect(piece(window, 'Llanta trasera').getByRole('button').first()).toBeFocused()
  await window.keyboard.press('Shift+Tab')
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Llanta trasera')
  await control(window, 'Desactivar').focus()
  await window.keyboard.press('Space')
  await expect(window.getByRole('dialog')).toBeVisible()
  await window.keyboard.press('Escape')
  await expect(window.getByRole('dialog')).toHaveCount(0)
  await expect(heading(window)).toHaveText('Llanta trasera')
  await act(window, 'Volver')
  await searchBox(window).fill('')
  await expect(pieces(window)).toHaveCount(5)
  await searchBox(window).press('ArrowDown')
  await window.keyboard.press('ArrowDown')
  await expect(window.getByRole('radio', { name: 'Balatas delanteras', exact: true })).toBeChecked()
  await vehicleBox(window).focus()
  await window.keyboard.type('ital')
  await expect(window.getByRole('listbox')).toBeVisible()
  await window.keyboard.press('Escape')
  await expect(window.getByRole('listbox')).toHaveCount(0)
})

test('en Entrada y ajuste, «Guardar» se ve completo a 1366 × 768 sin desplazarse, con los cinco motivos en una línea (CA6)', async () => {
  const window = await prepared()
  await chooseLlanta(window)
  for (const [kind, reasons] of [
    ['Entrada', ['Entrada']],
    ['Ajuste', ['Conteo', 'Merma o daño', 'Uso en el taller', 'Otro']]
  ] as const) {
    await act(window, kind)
    for (const reason of reasons) {
      const radio = window.getByRole('radio', { name: reason, exact: true })
      await radio.check()
      expect(await window.evaluate(() => scrollY), reason).toBe(0)
      await expect(control(window, /^Guardar (entrada|ajuste)/), reason).toBeInViewport({ ratio: 1 })
    }
    const tops = await window.locator('.kinds label').evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().top)))
    expect(tops).toHaveLength(5)
    expect(new Set(tops).size).toBe(1)
    // Con holgura: si caben justos, a otra escala de Windows el último baja de renglón.
    const spare = await window.locator('.kinds').evaluate((el) => el.getBoundingClientRect().right - el.querySelector('label:last-of-type')!.getBoundingClientRect().right)
    expect(spare).toBeGreaterThan(2)
    expect(await seriousA11yViolations(window)).toEqual([])
    await act(window, 'Volver')
    await chooseLlanta(window)
  }
})

test('las acciones del pie siguen a la derecha aunque ya no haya un texto a su lado (CA6)', async () => {
  const window = await prepared()
  /** Espacio entre el final de la acción y el de la hoja, sin contar el margen de esta. */
  const toRight = (name: string) =>
    control(window, name).evaluate((el) => {
      const sheet = el.closest('.nota')!
      return Math.round(sheet.getBoundingClientRect().right - parseFloat(getComputedStyle(sheet).paddingRight) - el.getBoundingClientRect().right)
    })
  expect(Math.abs(await toRight('Ver inactivos'))).toBeLessThanOrEqual(2)
  await openSection(window, 'Respaldos')
  expect(Math.abs(await toRight('Restaurar desde un archivo'))).toBeLessThanOrEqual(2)
})

test('si se pasa a otro campo mientras llega la lista, el programa no saca de ahí (CA3, CA5)', async () => {
  const window = await prepared()
  // La búsqueda espera a que la prueba la suelte.
  await launched!.app.evaluate(({ ipcMain }) => {
    const g = globalThis as unknown as { release?: () => void }
    const gate = new Promise<void>((resolve) => (g.release = resolve))
    const handlers = (ipcMain as unknown as { _invokeHandlers: Map<string, (...args: unknown[]) => unknown> })._invokeHandlers
    const search = handlers.get('catalog:search')!
    ipcMain.removeHandler('catalog:search')
    ipcMain.handle('catalog:search', async (...args) => {
      await gate
      return search(...args)
    })
  })
  await searchBox(window).fill('llanta')
  await window.keyboard.press('Enter')
  await vehicleBox(window).click()
  await launched!.app.evaluate(() => (globalThis as unknown as { release: () => void }).release())
  await expectPieces(window, ['Llanta trasera'])
  await expect(vehicleBox(window)).toBeFocused()
})
