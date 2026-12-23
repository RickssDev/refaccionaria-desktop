/// <reference lib="dom" />
// Catálogo sin ratón (spec 003: CA1–CA4, CA9–CA11, CA13, CA14).
import { expect, test, type Page } from '@playwright/test'
import type { Api } from '../src/shared/ipc/channels'
import { ADMIN, ADMIN_PW, EMPLOYEE, EMPLOYEE_PW, expectPieces, heading, main, openSection, piece, pieceNames, pieces, searchBox, seedCatalog, seedLargeCatalog, vehicleBox } from './helpers/catalog-data'
import { createAdmin, launchApp, loginAs, seriousA11yViolations, type LaunchedApp } from './helpers/launch'

let launched: LaunchedApp | undefined
test.afterEach(async () => {
  await launched?.close()
  launched = undefined
})

/** Abre la app con la administradora dentro y, si se pide, con productos. */
async function start(options: { seed?: boolean } = {}) {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await expect(heading(window)).toHaveText('Catálogo')
  if (options.seed) {
    await seedCatalog(window)
    await openSection(window, 'Alt+u', 'Usuarios')
    await openSection(window, 'Alt+t', 'Catálogo')
    await expect(pieces(window)).toHaveCount(5)
  }
  return window
}
const focusedPiece = (window: Page, name: string) => expect(window.getByRole('radio', { name, exact: true })).toBeFocused()

test('Catálogo es la pantalla inicial de los dos roles, vacía y con el foco en buscar; solo el admin puede agregar (CA1)', async () => {
  const window = await start()
  await expect(window.getByRole('link', { name: /Catálogo/ })).toHaveAttribute('aria-current', 'page')
  await expect(window.getByRole('banner').locator('kbd', { hasText: 'Alt+T' })).toBeVisible()
  await expect(searchBox(window)).toBeFocused()
  await expect(main(window)).toContainText('Aún no hay productos')
  await expect(main(window).getByRole('button', { name: /Agregar/ })).toHaveCount(1)
  for (const key of ['F2', 'F3', 'F4', 'Ctrl+N']) await expect(main(window).locator('kbd').getByText(key, { exact: true })).toBeVisible()
  expect(await seriousA11yViolations(window)).toEqual([])

  await window.evaluate((i) => (globalThis as unknown as { api: Api }).api.createUser(i), { name: EMPLOYEE, role: 'empleado' as const, temporaryPassword: 'Temporal-2026' })
  await window.keyboard.press('Control+q')
  await loginAs(window, EMPLOYEE, 'Temporal-2026')
  await expect(heading(window)).toHaveText('Contraseña nueva')
  for (const key of ['', 'Tab']) {
    if (key) await window.keyboard.press(key)
    await window.keyboard.type(EMPLOYEE_PW)
  }
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Catálogo')
  await expect(searchBox(window)).toBeFocused()
  await expect(main(window)).toContainText('Aún no hay productos')
  await expect(main(window).getByRole('button', { name: /Agregar/ })).toHaveCount(0)
})

test('lista, búsqueda y sin resultados; el texto raro o largo se trata como texto (CA1, CA2, CA13)', async () => {
  const window = await start({ seed: true })
  await expectPieces(window, ['Aceite 4T 1 L', 'Balatas delanteras', 'Bujía', 'Junta de cabeza', 'Llanta trasera'])
  const llanta = piece(window, 'Llanta trasera')
  for (const text of ['0007', 'LT-9018', '90/90-18', 'C-1', '$1,890.50', 'Italika DT150 2018–2023 y 2 más']) await expect(llanta).toContainText(text)
  await expect(piece(window, 'Aceite 4T 1 L')).toContainText('Universal')
  await expect(piece(window, 'Bujía')).toContainText('Sin registrar')
  await expect(window.getByRole('status').filter({ hasText: '5 productos' })).toBeVisible()

  await window.keyboard.type('bd ft150')
  await expectPieces(window, ['Balatas delanteras'])
  await window.keyboard.press('F2')
  await window.keyboard.press('Control+a')
  await window.keyboard.type('909018')
  await expectPieces(window, ['Llanta trasera'])
  expect(await seriousA11yViolations(window)).toEqual([])

  await window.keyboard.press('Control+a')
  await window.keyboard.type('zapata')
  await expect(main(window)).toContainText('No encontramos «zapata»')
  await window.keyboard.press('Control+a')
  await window.keyboard.type("%' OR 1=1 --")
  await expect(main(window)).toContainText("No encontramos «%' OR 1=1 --»")
  await window.keyboard.press('Control+a')
  await window.keyboard.type('a'.repeat(101))
  await expect(main(window).getByRole('alert').filter({ hasText: 'Escribe 100 caracteres o menos.' })).toBeVisible()
  await expect(searchBox(window)).toHaveValue('a'.repeat(101))
  await expect(searchBox(window)).toHaveAttribute('aria-invalid', 'true')
  await window.keyboard.press('Control+a')
  await window.keyboard.press('Delete')
  await expect(pieces(window)).toHaveCount(5)
  await expect(window.getByText('Escribe 100 caracteres o menos.')).toHaveCount(0)
})

test('moto con y sin año en F3, categoría en F4 y quitar la moto con Alt+Q; universales al final (CA3)', async () => {
  const window = await start({ seed: true })
  await window.keyboard.press('F3')
  await expect(vehicleBox(window)).toBeFocused()
  await window.keyboard.type('ft150 2020')
  await expect(window.getByRole('listbox').getByRole('option')).toHaveText(['Italika FT150 2020'])
  expect(await seriousA11yViolations(window)).toEqual([])
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Italika FT150 2020')
  await expectPieces(window, ['Balatas delanteras', 'Llanta trasera', 'Aceite 4T 1 L'])
  await expect(vehicleBox(window)).toHaveValue('Italika FT150 2020')
  await expect(window.getByRole('heading', { level: 2, name: 'Universal' })).toBeVisible()
  await expect(window.getByRole('status').filter({ hasText: 'Le quedan 3 piezas: 2 de su modelo y 1 para cualquier moto' })).toBeVisible()
  await expect(piece(window, 'Llanta trasera')).toContainText('2019–2024')
  await expect(piece(window, 'Llanta trasera')).not.toContainText('y 2 más')
  await expect(main(window).locator('kbd', { hasText: 'Alt+Q' })).toBeVisible()

  // Sin año: cualquier año de ese modelo. ↑ ↓ eligen entre varias.
  await window.keyboard.press('F3')
  await window.keyboard.press('Control+a')
  await window.keyboard.type('italika')
  await expect(window.getByRole('listbox').getByRole('option')).toHaveText(['Italika DT150', 'Italika FT150'])
  await window.keyboard.press('ArrowDown')
  await expect(window.getByRole('listbox').getByRole('option', { selected: true })).toHaveText('Italika FT150')
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Italika FT150')
  await expectPieces(window, ['Balatas delanteras', 'Junta de cabeza', 'Llanta trasera', 'Aceite 4T 1 L'])

  // Una moto no registrada lo dice y Esc deja el filtro que había.
  await window.keyboard.press('F3')
  await window.keyboard.press('Control+a')
  await window.keyboard.type('pulsar 2020')
  await expect(window.getByRole('status').filter({ hasText: 'No tenemos registrada esa moto' })).toBeVisible()
  await window.keyboard.press('Escape')
  await expect(vehicleBox(window)).toHaveValue('Italika FT150')
  await expect(heading(window)).toHaveText('Italika FT150')

  // Se combina con la categoría y con la búsqueda.
  await window.keyboard.press('F4')
  await expect(window.getByLabel(/Categoría/)).toBeFocused()
  await window.keyboard.type('Lla')
  await expectPieces(window, ['Llanta trasera'])
  await window.keyboard.press('F2')
  await window.keyboard.type('balata')
  await expect(main(window)).toContainText('No encontramos «balata»')
  await window.keyboard.press('Control+a')
  await window.keyboard.press('Delete')

  await window.keyboard.press('Alt+q')
  await expect(heading(window)).toHaveText('Catálogo')
  await expect(vehicleBox(window)).toHaveValue('')
  await expectPieces(window, ['Llanta trasera'])
  await expect(main(window).locator('kbd', { hasText: 'Alt+Q' })).toHaveCount(0)
})

test('con la lista de motos sobre las piezas, el clic elige la moto; la activa se ve y se anuncia (CA3)', async () => {
  const window = await start({ seed: true })
  await window.evaluate(async () => {
    const { api } = globalThis as unknown as { api: Api }
    for (let i = 1; i <= 9; i++) await api.saveModel({ kind: 'moto', make: 'Yamaha', name: `Zeta ${i}` })
  })
  await openSection(window, 'Alt+u', 'Usuarios')
  await openSection(window, 'Alt+t', 'Catálogo')
  await expect(pieces(window)).toHaveCount(5)
  await window.keyboard.press('F3')
  await window.keyboard.type('zeta')
  const options = window.getByRole('listbox').getByRole('option')
  await expect(options).toHaveCount(8)
  await expect(window.getByRole('status').filter({ hasText: 'Se ven 8 motos; escribe más para acotar.' })).toHaveCount(1)
  // La última queda fuera de una ventana baja hasta que se llega a ella con ↑.
  await window.setViewportSize({ width: 1366, height: 420 })
  await expect(options.last()).not.toBeInViewport({ ratio: 0.9 })
  await window.keyboard.press('ArrowUp')
  await expect(options.last()).toHaveAttribute('aria-selected', 'true')
  await expect(options.last()).toBeInViewport({ ratio: 0.9 })
  await window.setViewportSize({ width: 1366, height: 768 })
  await options.last().click()
  await expect(vehicleBox(window)).toHaveValue('Yamaha Zeta 8')
  await expect(heading(window)).toHaveText('Yamaha Zeta 8')
})

test('sin piezas nombra todos los filtros, y su aviso está montado antes de decirlo (CA3; WCAG 4.1.3)', async () => {
  const window = await start({ seed: true })
  const empty = main(window).locator('.p-empty')
  await expect(empty).toHaveText('')
  expect(await empty.evaluate((e) => getComputedStyle(e).display)).not.toBe('none')
  await window.keyboard.press('F3')
  await window.keyboard.type('ft150')
  await window.keyboard.press('Enter')
  await expect(pieces(window)).toHaveCount(4)
  await window.getByLabel(/^Categoría/).selectOption({ label: 'Tornillería' })
  await expectPieces(window, [])
  await expect(empty).toHaveText('No hay piezas registradas en Tornillería para Italika FT150')
})

test('con más de 100 caracteres en el buscador, volver de guardar muestra lo guardado sin error (CA13)', async () => {
  const window = await start({ seed: true })
  await window.keyboard.type('a'.repeat(101))
  await expect(main(window).getByRole('alert').filter({ hasText: 'Escribe 100 caracteres o menos.' })).toBeVisible()
  await window.getByRole('radio', { name: 'Balatas delanteras', exact: true }).focus()
  await window.keyboard.press('Space')
  await window.keyboard.press('Alt+e')
  await expect(main(window).getByLabel(/^Precio/)).toHaveValue('185.00')
  await main(window).getByLabel(/^Precio/).focus()
  await window.keyboard.press('Control+a')
  await window.keyboard.type('199')
  await window.keyboard.press('Control+g')
  await expect(heading(window)).toHaveText('Balatas delanteras')
  await window.keyboard.press('Escape')
  await expect(heading(window)).toHaveText('Catálogo')
  await expect(piece(window, 'Balatas delanteras')).toContainText('$199.00')
  await expect(main(window).getByRole('alert').filter({ hasText: 'No se pudo completar' })).toHaveCount(0)
})

test('si no se pueden leer motos y categorías, el aviso sigue aunque la búsqueda responda (CA9)', async () => {
  const window = await start({ seed: true })
  await launched!.app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('catalog:options')
    ipcMain.handle('catalog:options', () => ({ ok: false, error: { code: 'INTERNAL', operationId: 'prueba' } }))
  })
  await openSection(window, 'Alt+u', 'Usuarios')
  await openSection(window, 'Alt+t', 'Catálogo')
  await expect(pieces(window)).toHaveCount(5)
  const alert = main(window).getByRole('alert').filter({ hasText: 'No se pudo completar' })
  await expect(alert).toBeVisible()
  await window.keyboard.type('llanta')
  await expectPieces(window, ['Llanta trasera'])
  await expect(alert).toBeVisible()
})

test('en «Motos y categorías», si no se puede releer: dice que sí se guardó, y «en uso» conserva su motivo (CA9, CA10)', async () => {
  const window = await start({ seed: true })
  await window.keyboard.press('Alt+m')
  await expect(heading(window)).toHaveText('Motos y categorías')
  await launched!.app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('catalog:options')
    ipcMain.handle('catalog:options', () => ({ ok: false, error: { code: 'INTERNAL', operationId: 'prueba' } }))
  })
  await window.getByRole('radio', { name: /^Balatas/ }).focus()
  await window.keyboard.press('Delete')
  await expect(main(window).getByRole('alert').filter({ hasText: 'No se puede eliminar Balatas: la usa 1 producto.' })).toBeVisible()
  await window.keyboard.press('Control+Shift+N')
  await window.keyboard.type('Frenos')
  await window.keyboard.press('Enter')
  await expect(window.getByRole('dialog')).toHaveCount(0)
  await expect(main(window).getByRole('alert').filter({ hasText: 'El cambio se guardó, pero no se pudo actualizar la lista.' })).toBeVisible()
  await expect(main(window)).not.toContainText('Inténtalo de nuevo')
})

test('Enter en el buscador va a la primera pieza de esa búsqueda, no a la elegida antes (CA2)', async () => {
  const window = await start({ seed: true })
  await window.getByRole('radio', { name: 'Llanta trasera', exact: true }).focus()
  await window.keyboard.press('Space')
  await window.keyboard.press('F2')
  await window.keyboard.type('a')
  await expect(window.getByRole('status').filter({ hasText: 'con «a»' })).toBeVisible()
  await expect(pieces(window)).not.toHaveCount(1)
  const [first] = await pieceNames(window)
  expect(first).not.toBe('Llanta trasera')
  await window.keyboard.press('Enter')
  await focusedPiece(window, first!)

  // Igual al cambiar de moto.
  await window.keyboard.press('F2')
  await window.keyboard.press('Control+a')
  await window.keyboard.press('Delete')
  await expect(pieces(window)).toHaveCount(5)
  await window.getByRole('radio', { name: 'Llanta trasera', exact: true }).focus()
  await window.keyboard.press('Space')
  await window.keyboard.press('F3')
  await window.keyboard.type('ft150')
  await window.keyboard.press('Enter')
  await expectPieces(window, ['Balatas delanteras', 'Junta de cabeza', 'Llanta trasera', 'Aceite 4T 1 L'])
  await expect(searchBox(window)).toBeFocused()
  await window.keyboard.press('Enter')
  await focusedPiece(window, 'Balatas delanteras')
})

test('eliminar la categoría del filtro lo quita: vuelven todas las piezas (CA3, CA10)', async () => {
  const window = await start({ seed: true })
  await window.getByLabel(/^Categoría/).selectOption({ label: 'Tornillería' })
  await expect(main(window).locator('.p-empty')).toHaveText('No hay piezas registradas en Tornillería')
  await window.keyboard.press('Alt+m')
  await expect(heading(window)).toHaveText('Motos y categorías')
  await window.getByRole('radio', { name: /^Tornillería/ }).focus()
  await window.keyboard.press('Delete')
  await window.getByRole('dialog').getByRole('button', { name: /Eliminar/ }).focus()
  await window.keyboard.press('Enter')
  await expect(window.getByRole('status').filter({ hasText: 'Se eliminó Tornillería.' })).toBeVisible()
  await window.keyboard.press('Escape')
  await expect(heading(window)).toHaveText('Catálogo')
  await expect(pieces(window)).toHaveCount(5)
  await expect(main(window).locator('.p-empty')).toHaveText('')
})

test('↑ ↓ y Enter abren la ficha, Esc vuelve al mismo renglón (CA1, CA4)', async () => {
  const window = await start({ seed: true })
  await window.keyboard.press('ArrowDown')
  await focusedPiece(window, 'Aceite 4T 1 L')
  for (let i = 0; i < 4; i++) await window.keyboard.press('ArrowDown')
  await focusedPiece(window, 'Llanta trasera')
  const row = piece(window, 'Llanta trasera')
  await expect(row).toContainText('$610.00')
  await expect(row).toContainText('Lleva cámara.')
  for (const key of ['Enter', 'Alt+E', 'Ctrl+D']) await expect(row.locator('kbd', { hasText: key })).toBeVisible()
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Llanta trasera')
  for (const text of ['0007', 'LT-9018', 'Pirelli', 'Llantas', '90/90-18', 'C-1', 'Lleva cámara.', '$1,890.50', '$610.00', 'Italika DT150', '2018–2023', 'Italika FT150', '2019–2024', 'Vento Workman 150', 'todos los años'])
    await expect(main(window)).toContainText(text)
  expect(await seriousA11yViolations(window)).toEqual([])
  await window.keyboard.press('Escape')
  await expect(heading(window)).toHaveText('Catálogo')
  await focusedPiece(window, 'Llanta trasera')

  // Sin costo y sin compatibilidad, dicho con palabras.
  await window.keyboard.press('ArrowUp')
  await window.keyboard.press('ArrowUp')
  await focusedPiece(window, 'Bujía')
  await window.keyboard.press('Enter')
  await expect(main(window)).toContainText('Sin costo')
  await expect(main(window)).toContainText('Compatibilidad sin registrar')
})

test('desactivar pide confirmar, sale de la lista y se reactiva desde inactivos (CA11)', async () => {
  const window = await start({ seed: true })
  await window.keyboard.type('bujia')
  await expectPieces(window, ['Bujía'])
  await window.keyboard.press('Enter')
  await focusedPiece(window, 'Bujía')
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Bujía')
  await window.keyboard.press('Alt+d')
  const dialog = window.getByRole('dialog', { name: '¿Desactivar Bujía?' })
  await expect(dialog).toBeVisible()
  await window.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(heading(window)).toHaveText('Bujía')
  await window.keyboard.press('Alt+d')
  await expect(dialog.getByRole('button', { name: /Desactivar/ })).toBeFocused()
  await window.keyboard.press('Enter')
  await expect(window.getByRole('status').filter({ hasText: 'Producto desactivado' })).toBeVisible()
  await expect(main(window).locator('kbd', { hasText: 'Alt+R' })).toBeVisible()
  await expect(main(window).locator('kbd', { hasText: 'Alt+E' })).toHaveCount(0)
  await window.keyboard.press('Escape')
  await expect(main(window)).toContainText('No encontramos «bujia»')

  await window.keyboard.press('F2')
  await window.keyboard.press('Control+a')
  await window.keyboard.press('Delete')
  await expect(pieces(window)).toHaveCount(4)
  await window.keyboard.press('Alt+i')
  await expect(heading(window)).toHaveText('Productos inactivos')
  await expectPieces(window, ['Bujía'])
  await window.keyboard.press('ArrowDown')
  await focusedPiece(window, 'Bujía')
  expect(await seriousA11yViolations(window)).toEqual([])
  await window.keyboard.press('Alt+r')
  await expect(window.getByRole('status').filter({ hasText: 'Bujía ya está en el catálogo' })).toBeVisible()
  await expect(main(window)).toContainText('No hay productos inactivos')
  await window.keyboard.press('Alt+i')
  await expect(heading(window)).toHaveText('Catálogo')
  await expect(pieces(window)).toHaveCount(5)
})

test('motos y categorías: agregar, corregir una marca en todos, pasar un modelo a otra marca, en uso y bitácora (CA9, CA10, CA14)', async () => {
  const window = await start({ seed: true })
  await window.keyboard.press('Alt+m')
  await expect(heading(window)).toHaveText('Motos y categorías')
  await expect(heading(window)).toBeFocused()
  const models = window.getByRole('group', { name: 'Motos y cuatrimotos' })
  const categories = window.getByRole('group', { name: 'Categorías' })
  await expect(models.getByRole('radio')).toHaveCount(4)
  await expect(categories.getByRole('radio')).toHaveCount(6)
  expect(await seriousA11yViolations(window)).toEqual([])
  const dialog = window.getByRole('dialog')
  const retype = async (label: RegExp, text: string) => {
    await dialog.getByLabel(label).focus()
    await window.keyboard.press('Control+a')
    await window.keyboard.type(text)
  }

  // Agregar: errores junto al campo, repetido y guardado con la marca como está registrada.
  await window.keyboard.press('Control+n')
  await expect(dialog.getByLabel(/^Marca/)).toBeFocused()
  await window.keyboard.press('Enter')
  await expect(dialog).toContainText('Escribe la marca.')
  await expect(dialog).toContainText('Escribe el modelo.')
  await window.keyboard.type('italika')
  await window.keyboard.press('Tab')
  await window.keyboard.type('ft-150')
  await window.keyboard.press('Enter')
  await expect(dialog.getByRole('alert').filter({ hasText: 'Ya está registrada' })).toBeVisible()
  await retype(/^Modelo/, 'a'.repeat(41))
  await window.keyboard.press('Enter')
  await expect(dialog).toContainText('Usa como máximo 40 caracteres.')
  await retype(/^Modelo/, 'DM200')
  await window.keyboard.press('Enter')
  await expect(dialog).toHaveCount(0)
  await expect(models.getByRole('radio', { name: 'Italika DM200' })).toBeFocused()

  // Corregir la marca: dice cuántos cambian antes de guardar y cambia en todos.
  await window.keyboard.press('Alt+e')
  await retype(/^Marca/, 'Itálika')
  await expect(dialog).toContainText('La marca cambiará en sus 3 modelos.')
  expect(await seriousA11yViolations(window)).toEqual([])
  await window.keyboard.press('Enter')
  await expect(dialog).toHaveCount(0)
  await expect(models.getByRole('radio', { name: /^Itálika/ })).toHaveCount(3)

  // Otra marca ya registrada: pasa solo ese modelo.
  await window.keyboard.press('Alt+e')
  await retype(/^Marca/, 'VENTO')
  await expect(dialog).toContainText('Solo este modelo pasará a Vento, que ya está registrada.')
  await window.keyboard.press('Enter')
  await expect(models.getByRole('radio', { name: 'Vento DM200' })).toBeFocused()
  await expect(models.getByRole('radio', { name: /^Itálika/ })).toHaveCount(2)

  // Libre se elimina con confirmación; en uso dice cuántos productos la usan.
  await window.keyboard.press('Delete')
  await expect(window.getByRole('dialog', { name: '¿Eliminar Vento DM200?' })).toBeVisible()
  await window.keyboard.press('Enter')
  await expect(models.getByRole('radio', { name: 'Vento DM200' })).toHaveCount(0)
  await models.getByRole('radio', { name: 'Itálika FT150' }).focus()
  await window.keyboard.press('Delete')
  await expect(window.getByRole('alert').filter({ hasText: 'No se puede eliminar Itálika FT150: la usan 3 productos.' })).toBeVisible()

  // Categorías. El renglón enfocado es el elegido, aunque se llegue con Tab desde la otra lista.
  await categories.getByRole('radio', { name: 'Aceites' }).focus()
  await expect(categories.getByRole('radio', { name: 'Aceites' })).toBeChecked()
  await expect(models.getByRole('radio', { checked: true })).toHaveCount(0)
  await models.getByRole('radio', { name: 'Itálika FT150' }).focus()
  await window.keyboard.press('Control+Shift+N')
  await expect(dialog.getByLabel(/^Nombre/)).toBeFocused()
  await window.keyboard.type('balatas')
  await window.keyboard.press('Enter')
  await expect(dialog.getByRole('alert').filter({ hasText: 'Ya existe esa categoría.' })).toBeVisible()
  await window.keyboard.press('Control+a')
  await window.keyboard.type('Eléctrico')
  await window.keyboard.press('Enter')
  await expect(categories.getByRole('radio', { name: 'Eléctrico' })).toBeFocused()
  await expect(categories.getByRole('radio', { name: 'Eléctrico' })).toBeChecked()
  await window.keyboard.press('Alt+e')
  await expect(dialog.getByLabel(/^Nombre/)).toHaveValue('Eléctrico')
  await window.keyboard.press('Control+a')
  await window.keyboard.type('Sistema eléctrico')
  await window.keyboard.press('Enter')
  await expect(categories.getByRole('radio', { name: 'Sistema eléctrico' })).toBeFocused()
  await categories.getByRole('radio', { name: 'Balatas' }).focus()
  await window.keyboard.press('Delete')
  await expect(window.getByRole('alert').filter({ hasText: 'No se puede eliminar Balatas: la usa 1 producto.' })).toBeVisible()

  await window.keyboard.press('Escape')
  await expect(heading(window)).toHaveText('Catálogo')
  await expect(piece(window, 'Balatas delanteras')).toContainText('Itálika FT150')

  await openSection(window, 'Alt+b', 'Bitácora')
  const events = main(window).getByRole('listitem')
  for (const [title, text] of [
    ['Categoría renombrada', 'Eléctrico → Sistema eléctrico'],
    ['Eliminación de categoría rechazada', 'en uso por 1 producto'],
    ['Alta de categoría rechazada', 'ya existe'],
    ['Moto o cuatrimoto corregida', 'Italika DM200 → Itálika DM200 · la marca cambió en 3 modelos'],
    ['Moto o cuatrimoto corregida', 'Itálika DM200 → Vento DM200'],
    ['Moto o cuatrimoto eliminada', 'Vento DM200'],
    ['Eliminación de moto o cuatrimoto rechazada', 'en uso por 3 productos'],
    ['Alta de moto o cuatrimoto rechazada', 'ya existe']
  ] as const)
    await expect(events.filter({ hasText: title }).filter({ hasText: text }).first()).toBeVisible()
})

test('con 5,000 productos y 100,000 movimientos: «Ver más» de 50 en 50 y de la tecla al resultado p95 < 300 ms (CA1, CA2; 004 CA9)', async () => {
  const window = await start()
  seedLargeCatalog(launched!.userDataDir)
  await openSection(window, 'Alt+u', 'Usuarios')
  await openSection(window, 'Alt+t', 'Catálogo')
  await expect(window.getByRole('status').filter({ hasText: '5,000 productos' })).toBeVisible()
  await expect(pieces(window)).toHaveCount(50)
  const more = window.getByRole('button', { name: /Ver más/ })
  await more.focus()
  await window.keyboard.press('Enter')
  await expect(pieces(window)).toHaveCount(100)
  await expect(pieces(window).nth(50)).toBeFocused()
  expect(new Set(await pieceNames(window)).size).toBe(100)

  /** p95 de la tecla al resultado, medido dentro de la ventana (incluye la espera al teclear). */
  async function measure(name: string, runs: number, step: (i: number) => { keys: () => Promise<void>; ready: string }) {
    const times: number[] = []
    for (let i = 0; i < runs; i++) {
      const { keys, ready } = step(i)
      // Primero se arma la medición y después se pulsa: una sola tecla podría adelantarse.
      await window.evaluate((ready) => {
        const page = globalThis as unknown as { measured: Promise<number> }
        page.measured = new Promise<number>((resolve, reject) => {
          const armed = performance.now()
          let last = 0
          const pressed = () => (last = performance.now())
          for (const event of ['keydown', 'input']) document.addEventListener(event, pressed, true)
          const done = (action: () => void) => {
            for (const event of ['keydown', 'input']) document.removeEventListener(event, pressed, true)
            action()
          }
          const check = () => {
            const text = [...document.querySelectorAll('h1, .p-summary')].map((e) => e.textContent).join(' | ')
            if (last && text.includes(ready)) requestAnimationFrame(() => done(() => resolve(performance.now() - last)))
            else if (performance.now() - armed > 10_000) done(() => reject(new Error(`no llegó «${ready}»: ${text}`)))
            else setTimeout(check, 4)
          }
          check()
        })
      }, ready)
      await keys()
      times.push(await window.evaluate(() => (globalThis as unknown as { measured: Promise<number> }).measured))
    }
    times.sort((a, b) => a - b)
    const p95 = times[Math.ceil(runs * 0.95) - 1]!
    console.log(`${name}: p50 ${Math.round(times[Math.floor(runs / 2)]!)} ms · p95 ${Math.round(p95)} ms`)
    expect(p95, name).toBeLessThan(process.env.CI ? 900 : 300)
  }
  const press = (key: string) => window.keyboard.press(key)
  await press('F2')
  await measure('buscar', 30, (i) => ({
    keys: async () => {
      await press('Control+a')
      await window.keyboard.type(`NP-${1003 + i * 131}`)
    },
    ready: `con «NP-${1003 + i * 131}»`
  }))
  await press('Control+a')
  await press('Delete')
  await expect(window.getByRole('status').filter({ hasText: '5,000 productos' })).toBeVisible()
  await press('F4')
  const categories = await window.getByLabel(/^Categoría/).locator('option').allTextContents()
  // La flecha baja por la lista y vuelve: cada pulsación es un cambio de categoría.
  const last = categories.length - 1
  await measure('categoría', 30, (i) => {
    const down = Math.floor(i / last) % 2 === 0
    const at = down ? (i % last) + 1 : last - 1 - (i % last)
    return { keys: () => press(down ? 'ArrowDown' : 'ArrowUp'), ready: at === 0 ? '5,000 productos ·' : `en ${categories[at]}` }
  })
  await window.getByLabel(/^Categoría/).selectOption('')
  await expect(window.getByRole('status').filter({ hasText: '5,000 productos' })).toBeVisible()
  await measure('por surtir', 30, (i) => ({ keys: () => press('F6'), ready: i % 2 ? 'Catálogo' : 'Por surtir |' }))
})
