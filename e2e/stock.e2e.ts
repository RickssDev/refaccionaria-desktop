/// <reference lib="dom" />
// Existencias sin ratón (spec 004: CA1, CA3–CA10, CA12, CA13; TM6, TM7).
import { expect, test, type Page } from '@playwright/test'
import type { Api } from '../src/shared/ipc/channels'
import { ADMIN, ADMIN_PW, counted, expectPieces, heading, main, openSection, piece, pieces, searchBox, seedCatalog, seedMovement } from './helpers/catalog-data'
import { createAdmin, launchApp, seriousA11yViolations, type LaunchedApp } from './helpers/launch'

let launched: LaunchedApp | undefined
test.afterEach(async () => {
  await launched?.close()
  launched = undefined
})

type Products = Awaited<ReturnType<typeof seedCatalog>>['products']
/** Abre el catálogo con: balatas 12, llanta 2 (mínimo 4), junta agotada, y aceite y bujía sin contar. */
async function start(more?: (window: Page, products: Products) => Promise<void>) {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  const { products } = await seedCatalog(window)
  await seedMovement(window, products.balatas, counted('12'))
  await seedMovement(window, products.llanta, counted('2'))
  await seedMovement(window, products.junta, counted('0'))
  await more?.(window, products)
  await openSection(window, 'Alt+u', 'Usuarios')
  await openSection(window, 'Alt+t', 'Catálogo')
  await expect(pieces(window)).not.toHaveCount(0)
  return { window, products }
}
const field = (window: Page, label: RegExp) => main(window).getByLabel(label)
const status = (window: Page, text: string) => window.getByRole('status').filter({ hasText: text })
const alert = (window: Page, text: string) => window.getByRole('alert').filter({ hasText: text })
const visibleKey = (window: Page, key: string) => main(window).locator('kbd').getByText(key, { exact: true })
/** Un dato de la cuenta: Hay, Llegan, Salen, Diferencia o Quedarán. */
const line = (window: Page, name: string) => main(window).locator('.sum > div').filter({ hasText: name }).locator('dd')
const movements = (window: Page) => window.getByRole('list', { name: 'Movimientos' }).getByRole('listitem')
/** Lleva el foco a una pieza buscándola por su nombre, y abre la captura con el atajo. */
async function openMovement(window: Page, search: string, name: string, key: 'F7' | 'F8') {
  await window.keyboard.press('F2')
  await window.keyboard.press('Control+a')
  await window.keyboard.type(search)
  await expectPieces(window, [name])
  await window.keyboard.press('ArrowDown')
  await expect(window.getByRole('radio', { name, exact: true })).toBeFocused()
  await window.keyboard.press(key)
  await expect(heading(window)).toContainText(name.slice(1))
}
/** Abre otra captura desde donde está el foco y espera a que se pueda escribir. */
async function openAgain(window: Page, key: 'F7' | 'F8') {
  await window.keyboard.press(key)
  await expect(field(window, /^Cuántas/)).toBeFocused()
}
async function fill(window: Page, label: RegExp, text: string) {
  await field(window, label).focus()
  await window.keyboard.press('Control+a')
  await window.keyboard.type(text)
}

test('el renglón dice cuánto hay con palabras: cantidad, por surtir, agotado y sin contar; por litro, su precio por litro (CA1, CA9)', async () => {
  const { window } = await start(async (window) => {
    await window.evaluate(async () => {
      const { api } = globalThis as unknown as { api: Api }
      const options = await api.getCatalogOptions()
      if (!options.ok) throw new Error('opciones')
      const categoryId = options.data.categories.find((c) => c.name === 'Aceites')!.id
      const product = { code: '0050', name: 'Aceite a granel', categoryId, partNumber: '', brand: '', size: '', location: '', notes: '', price: '95', cost: '', unit: 'litro' as const, minimum: '', universal: true, fitments: [] }
      const saved = await api.createProduct({ product, accepted: true })
      if (!saved.ok || saved.data.status !== 'ok') throw new Error('alta')
      await api.saveMovement({ id: crypto.randomUUID(), productId: saved.data.id, accepted: true, movement: { kind: 'conteo', quantity: '18.5', note: '' } })
    })
  })
  await expect(pieces(window)).toHaveCount(6)
  await expect(piece(window, 'Balatas delanteras')).toContainText('12 piezas')
  await expect(piece(window, 'Balatas delanteras')).not.toContainText('Por surtir')
  await expect(piece(window, 'Llanta trasera')).toContainText('2 piezas')
  await expect(piece(window, 'Llanta trasera')).toContainText('Por surtir')
  await expect(piece(window, 'Junta de cabeza')).toContainText('Agotado')
  await expect(piece(window, 'Bujía')).toContainText('Sin contar')
  await expect(piece(window, 'Aceite a granel')).toContainText('18.5 litros')
  await expect(piece(window, 'Aceite a granel')).toContainText('$95.00')
  await expect(piece(window, 'Aceite a granel')).toContainText('por litro')
  await expect(window.getByRole('radio', { name: 'Balatas delanteras', exact: true })).toHaveAccessibleDescription(/Hay 12 piezas/)
  await expect(status(window, '6 productos · 2 por surtir')).toBeVisible()
  expect(await seriousA11yViolations(window)).toEqual([])

  await window.keyboard.type('llanta')
  await expectPieces(window, ['Llanta trasera'])
  await expect(status(window, '1 producto con «llanta» · 1 por surtir')).toBeVisible()
  await window.keyboard.press('ArrowDown')
  for (const text of ['Mínimo 4 piezas', 'Costo $610.00', 'Último movimiento', 'conteo']) await expect(piece(window, 'Llanta trasera')).toContainText(text)
  for (const key of ['F7', 'F8', 'Enter', 'Alt+E', 'Ctrl+D']) await expect(piece(window, 'Llanta trasera').locator('kbd').getByText(key, { exact: true })).toBeVisible()
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Llanta trasera')
  for (const text of ['Hay 2 piezas', 'Por surtir', 'Mínimo', '4 piezas']) await expect(main(window)).toContainText(text)
})

test('F6 filtra lo que hay que surtir, se combina con lo demás y se quita con teclado (CA9)', async () => {
  const { window, products } = await start()
  await expect(visibleKey(window, 'F6')).toBeVisible()
  await window.keyboard.press('F6')
  await expect(heading(window)).toHaveText('Por surtir')
  await expectPieces(window, ['Junta de cabeza', 'Llanta trasera'])
  await expect(status(window, '2 productos por surtir')).toBeVisible()
  await expect(searchBox(window)).toBeFocused()
  await expect(main(window).getByRole('button', { name: /Ver todo/ })).toBeVisible()
  expect(await seriousA11yViolations(window)).toEqual([])

  // Con moto: el título no cambia y el resumen la nombra; «Quitar moto» sigue ahí.
  await window.keyboard.press('F3')
  await window.keyboard.type('ft150 2020')
  await window.keyboard.press('Enter')
  await expectPieces(window, ['Llanta trasera'])
  await expect(heading(window)).toHaveText('Por surtir')
  await expect(status(window, '1 producto por surtir para Italika FT150 2020')).toBeVisible()
  await window.keyboard.press('F6')
  await expect(heading(window)).toHaveText('Italika FT150 2020')
  await expectPieces(window, ['Balatas delanteras', 'Llanta trasera', 'Aceite 4T 1 L'])
  await window.keyboard.press('F6')
  await expectPieces(window, ['Llanta trasera'])
  await window.keyboard.press('Alt+q')
  await expectPieces(window, ['Junta de cabeza', 'Llanta trasera'])

  await window.keyboard.type('junta')
  await expectPieces(window, ['Junta de cabeza'])
  await window.keyboard.press('Control+a')
  await window.keyboard.type('bujia')
  await expect(main(window)).toContainText('No encontramos «bujia»')
  await window.keyboard.press('Control+a')
  await window.keyboard.press('Delete')

  // En inactivos no hay «Por surtir», y pasar a ellos lo quita.
  await expect(pieces(window)).toHaveCount(2)
  await window.keyboard.press('Alt+i')
  await expect(heading(window)).toHaveText('Productos inactivos')
  await expect(visibleKey(window, 'F6')).toHaveCount(0)
  await window.keyboard.press('F6')
  await expect(heading(window)).toHaveText('Productos inactivos')
  await window.keyboard.press('Alt+i')
  await expect(heading(window)).toHaveText('Catálogo')
  await expect(pieces(window)).toHaveCount(5)

  // Surtidas, ya no queda nada; la pieza que sale del filtro deja el foco en buscar.
  await seedMovement(window, products.junta, counted('9'))
  await window.keyboard.press('F6')
  await expectPieces(window, ['Llanta trasera'])
  await window.keyboard.press('ArrowDown')
  await openAgain(window, 'F7')
  await window.keyboard.type('6')
  await window.keyboard.press('Control+g')
  await expect(main(window)).toContainText('No hay nada por surtir')
  await expect(status(window, 'Entrada guardada: Llanta trasera. Hay 8 piezas.')).toBeVisible()
  await expect(searchBox(window)).toBeFocused()
})

test('al surtir una pieza desde «Por surtir», el foco pasa a la que ocupa su lugar (CA3, CA9, R6)', async () => {
  const { window } = await start()
  await window.keyboard.press('F6')
  await expectPieces(window, ['Junta de cabeza', 'Llanta trasera'])
  await window.keyboard.press('ArrowDown')
  await expect(window.getByRole('radio', { name: 'Junta de cabeza', exact: true })).toBeFocused()
  await openAgain(window, 'F7')
  await window.keyboard.type('9')
  await window.keyboard.press('Control+g')
  await expectPieces(window, ['Llanta trasera'])
  await expect(status(window, 'Entrada guardada: Junta de cabeza. Hay 9 piezas.')).toBeVisible()
  await expect(window.getByRole('radio', { name: 'Llanta trasera', exact: true })).toBeFocused()
  await openAgain(window, 'F7')
  await expect(heading(window)).toHaveText('Entrada de llanta trasera')
})

test('sin productos no hay «Ver por surtir», y F6 tampoco hace nada (CA9, R7)', async () => {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await expect(main(window)).toContainText('Aún no hay productos')
  await expect(visibleKey(window, 'F6')).toHaveCount(0)
  await window.keyboard.press('F6')
  // Espera a una consulta completa: si F6 cambiara la vista, ya se vería.
  await window.waitForTimeout(500)
  await expect(heading(window)).toHaveText('Catálogo')
  await expect(main(window)).toContainText('Aún no hay productos')
})

test('entrada desde el catálogo: la cuenta antes de guardar, el costo que se actualiza y la vuelta a la misma pieza (CA3, CA4, CA13)', async () => {
  const { window } = await start()
  await openMovement(window, 'llanta', 'Llanta trasera', 'F7')
  await expect(heading(window)).toHaveText('Entrada de llanta trasera')
  await expect(field(window, /^Cuántas llegaron/)).toBeFocused()
  await expect(window.getByRole('radio', { name: 'Entrada', exact: true })).toBeChecked()
  await expect(line(window, 'Hay')).toHaveText('2 piezas')
  await expect(line(window, 'Quedarán')).toHaveText('—')
  for (const key of ['Ctrl+G', 'Esc']) await expect(visibleKey(window, key)).toBeVisible()
  await expect(movements(window)).toHaveCount(1)
  expect(await seriousA11yViolations(window)).toEqual([])

  await window.keyboard.type('6')
  await expect(line(window, 'Llegan')).toHaveText('+6 piezas')
  // Las cifras van en la letra de datos y la unidad en la normal (design.md → Pendiente del evaluador, 2).
  const fonts = await window.evaluate(() =>
    ['.capture__quantity input', '.sum div:last-child .mono', '.mv__line > :nth-child(3)', '.sum dd'].map((selector) => getComputedStyle(document.querySelector(selector)!).fontFamily.includes('Mono'))
  )
  expect(fonts).toEqual([true, true, true, false])
  // El historial es secundario: nada en negrita (design.md → Pendiente del evaluador, 1; R9).
  const weights = await window.evaluate(() => ['.mv__head h2', '.mv__cols', '.mv__line strong'].map((selector) => getComputedStyle(document.querySelector(`.two ${selector}`)!).fontWeight))
  expect(weights).toEqual(['400', '400', '400'])
  // Las regiones de los avisos están montadas antes de tener texto: así se anuncian (R2).
  await expect(main(window).locator('.capture').getByRole('status')).toHaveCount(2)
  await expect(line(window, 'Quedarán')).toHaveText('8 piezas')
  await window.keyboard.press('Tab')
  await expect(field(window, /^Costo por pieza/)).toBeFocused()
  await window.keyboard.type('2000')
  await window.keyboard.press('Tab')
  await window.keyboard.type('nota 1204')
  await window.keyboard.press('Control+g')
  await expect(status(window, 'El costo es mayor que el precio ($1,890.50).')).toBeVisible()
  await expect(field(window, /^Costo por pieza/)).toBeFocused()
  await window.keyboard.press('Control+a')
  await window.keyboard.type('640')
  await window.keyboard.press('Control+g')
  await expect(heading(window)).toHaveText('Catálogo')
  await expect(status(window, 'Entrada guardada: Llanta trasera. Hay 8 piezas.')).toBeVisible()
  await expect(window.getByRole('radio', { name: 'Llanta trasera', exact: true })).toBeFocused()
  await expect(searchBox(window)).toHaveValue('llanta')
  await expect(piece(window, 'Llanta trasera')).toContainText('8 piezas')
  await expect(piece(window, 'Llanta trasera')).toContainText('Costo $640.00')

  // Un costo mayor se acepta guardando otra vez; sin costo, el del producto no cambia.
  await openAgain(window, 'F7')
  await window.keyboard.type('1')
  await fill(window, /^Costo por pieza/, '1900')
  await window.keyboard.press('Control+g')
  await expect(status(window, 'Guarda otra vez para aceptarlos.')).toBeVisible()
  await window.keyboard.press('Control+g')
  await expect(status(window, 'Hay 9 piezas.')).toBeVisible()
  await openAgain(window, 'F7')
  await window.keyboard.type('1')
  await window.keyboard.press('Control+g')
  await expect(status(window, 'Hay 10 piezas.')).toBeVisible()
  await expect(piece(window, 'Llanta trasera')).toContainText('Costo $1,900.00')

  await openSection(window, 'Alt+b', 'Bitácora')
  const events = main(window).getByRole('listitem')
  await expect(events.filter({ hasText: 'Entrada de mercancía' }).filter({ hasText: '+6 piezas · 2 → 8 · costo $640.00 · «nota 1204»' })).toBeVisible()
  await expect(events.filter({ hasText: 'costo $610.00 → $640.00' })).toBeVisible()
})

test('ajustes: cada motivo con su cuenta, y lo escrito se conserva al cambiar de motivo (CA5)', async () => {
  const { window } = await start()
  await openMovement(window, 'balatas', 'Balatas delanteras', 'F8')
  await expect(heading(window)).toHaveText('Conteo de balatas delanteras')
  await expect(window.getByRole('radio', { name: 'Conteo', exact: true })).toBeChecked()
  await expect(field(window, /^Cuántas hay en realidad/)).toBeFocused()
  await expect(field(window, /^Costo/)).toHaveCount(0)
  await window.keyboard.type('3')
  await expect(line(window, 'Diferencia')).toHaveText('−9 piezas')
  await expect(line(window, 'Quedarán')).toHaveText('3 piezas')

  await window.keyboard.press('Shift+Tab')
  await expect(window.getByRole('radio', { name: 'Conteo', exact: true })).toBeFocused()
  await window.keyboard.press('ArrowRight')
  await expect(heading(window)).toHaveText('Merma de balatas delanteras')
  await expect(field(window, /^Cuántas salen/)).toHaveValue('3')
  await expect(line(window, 'Salen')).toHaveText('−3 piezas')
  await expect(line(window, 'Quedarán')).toHaveText('9 piezas')
  expect(await seriousA11yViolations(window)).toEqual([])
  await window.keyboard.press('ArrowRight')
  await window.keyboard.press('ArrowRight')
  await expect(window.getByRole('radio', { name: 'Otro', exact: true })).toBeChecked()
  await window.keyboard.press('Control+g')
  await expect(alert(window, 'Escribe qué pasó.')).toBeVisible()
  await expect(field(window, /^Nota/)).toBeFocused()
  await window.keyboard.type('<img src=x onerror=alert(1)> "comillas"; DROP TABLE products; --')
  await window.keyboard.press('Control+g')
  await expect(status(window, 'Ajuste guardado: Balatas delanteras. Hay 9 piezas.')).toBeVisible()

  // Conteo igual y desde «Sin contar»: es la forma de cargar la existencia inicial.
  await openAgain(window, 'F8')
  await window.keyboard.type('9')
  await expect(line(window, 'Diferencia')).toHaveText('0 piezas')
  await window.keyboard.press('Control+g')
  await expect(status(window, 'Ajuste guardado: Balatas delanteras. Hay 9 piezas.')).toBeVisible()
  await openMovement(window, 'bujia', 'Bujía', 'F8')
  await expect(line(window, 'Hay')).toHaveText('Sin contar')
  await expect(main(window)).toContainText('Aún no hay movimientos')
  await window.keyboard.type('1')
  await window.keyboard.press('Control+g')
  await expect(status(window, 'Ajuste guardado: Bujía. Hay 1 pieza.')).toBeVisible()

  // Uso en el taller hasta agotarla.
  await openAgain(window, 'F8')
  await window.keyboard.press('Shift+Tab')
  await window.keyboard.press('ArrowRight')
  await window.keyboard.press('ArrowRight')
  await fill(window, /^Cuántas salen/, '1')
  await window.keyboard.press('Control+g')
  await expect(status(window, 'Ajuste guardado: Bujía. Quedó agotada.')).toBeVisible()
  await expect(piece(window, 'Bujía')).toContainText('Agotado')

  await openSection(window, 'Alt+b', 'Bitácora')
  const events = main(window).getByRole('listitem')
  for (const [title, text] of [
    ['Ajuste de existencia: otro', '−3 piezas · 12 → 9 · «<img src=x onerror=alert(1)> "comillas"; DROP TABLE products; --»'],
    ['Conteo de existencia', '0 piezas · 9 → 9'],
    ['Conteo de existencia', '+1 pieza · sin contar → 1'],
    ['Ajuste de existencia: uso en el taller', '−1 pieza · 1 → 0']
  ] as const)
    await expect(events.filter({ hasText: title }).filter({ hasText: text })).toBeVisible()
})

test('una pieza sin contar: la entrada avisa en cuánto quedará y una salida se rechaza (CA5, CA6)', async () => {
  const { window } = await start()
  await openMovement(window, 'bujia', 'Bujía', 'F7')
  await window.keyboard.type('6')
  await window.keyboard.press('Control+g')
  await expect(status(window, 'Esta pieza no se ha contado: quedará en 6 piezas. Si ya había más, haz primero un conteo.')).toBeVisible()
  await expect(field(window, /^Cuántas llegaron/)).toBeFocused()
  await window.keyboard.press('Shift+Tab')
  await window.keyboard.press('ArrowRight')
  await window.keyboard.press('ArrowRight')
  await window.keyboard.press('Control+g')
  await expect(alert(window, 'Esta pieza no se ha contado. Haz primero un conteo.')).toBeVisible()
  await expect(movements(window)).toHaveCount(0)
  await window.keyboard.press('Shift+Tab')
  await window.keyboard.press('ArrowLeft')
  await window.keyboard.press('ArrowLeft')
  await window.keyboard.press('Control+g')
  await expect(status(window, 'Guarda otra vez para aceptarlos.')).toBeVisible()
  await window.keyboard.press('Control+g')
  await expect(status(window, 'Entrada guardada: Bujía. Hay 6 piezas.')).toBeVisible()
})

test('una cantidad que no vale: el error junto a su campo, lo escrito se conserva y no se guarda nada (CA6, CA12)', async () => {
  const { window, products } = await start()
  await openMovement(window, 'balatas', 'Balatas delanteras', 'F7')
  for (const [text, message] of [
    ['', 'Escribe la cantidad.'],
    ['-1', 'No puede ser menor que cero.'],
    ['0', 'Debe ser mayor que cero.'],
    ['1.5', 'Se cuenta por pieza: escribe un número entero.'],
    ['2,5', 'Usa punto para los decimales: 2.5.'],
    ['100000', 'El máximo es 99,999.'],
    ['doce', 'Escribe un número, como 12.']
  ] as const) {
    await field(window, /^Cuántas llegaron/).fill(text)
    await window.keyboard.press('Control+g')
    await expect(alert(window, message)).toBeVisible()
    await expect(field(window, /^Cuántas llegaron/)).toBeFocused()
    await expect(field(window, /^Cuántas llegaron/)).toHaveValue(text)
    await expect(line(window, 'Quedarán')).toHaveText('—')
  }
  await expect(field(window, /^Cuántas llegaron/)).toHaveAttribute('aria-invalid', 'true')
  await expect(field(window, /^Cuántas llegaron/)).toHaveAccessibleDescription(/Escribe un número/)
  expect(await seriousA11yViolations(window)).toEqual([])
  await fill(window, /^Cuántas llegaron/, '2')
  await field(window, /^Nota/).fill('n'.repeat(201))
  await window.keyboard.press('Control+g')
  await expect(alert(window, 'Usa como máximo 200 caracteres.')).toBeVisible()
  await expect(field(window, /^Nota/)).toHaveValue('n'.repeat(201))

  await window.keyboard.press('Shift+Tab')
  await window.keyboard.press('Shift+Tab')
  await window.keyboard.press('Shift+Tab')
  await window.keyboard.press('ArrowRight')
  await window.keyboard.press('ArrowRight')
  await fill(window, /^Cuántas salen/, '13')
  await field(window, /^Nota/).fill('')
  await window.keyboard.press('Control+g')
  await expect(alert(window, 'Solo hay 12 piezas.')).toBeVisible()
  const history = await window.evaluate((productId) => (globalThis as unknown as { api: Api }).api.getStockHistory({ productId }), products.balatas)
  expect(history.ok && history.data.movements.length).toBe(1)
})

test('confirmar dos veces seguidas registra un solo movimiento, y salir con cambios pregunta (CA7)', async () => {
  const { window, products } = await start()
  await openMovement(window, 'balatas', 'Balatas delanteras', 'F7')
  await window.keyboard.press('Escape')
  await expect(heading(window)).toHaveText('Catálogo')
  await expect(window.getByRole('radio', { name: 'Balatas delanteras', exact: true })).toBeFocused()
  await window.keyboard.press('F7')
  await expect(field(window, /^Cuántas llegaron/)).toBeFocused()
  await window.keyboard.type('6')
  const discard = window.getByRole('dialog', { name: '¿Descartar lo que escribiste?' })
  for (const key of ['Escape', 'Alt+u', 'Control+q']) {
    await window.keyboard.press(key)
    await expect(discard, key).toBeVisible()
    await window.keyboard.press('Escape')
    await expect(field(window, /^Cuántas llegaron/)).toHaveValue('6')
  }
  // Dos pulsaciones en el mismo instante, sin esperar respuesta entre ellas.
  await window.evaluate(() => {
    for (let i = 0; i < 2; i++) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', ctrlKey: true, bubbles: true, cancelable: true }))
  })
  await expect(status(window, 'Entrada guardada: Balatas delanteras. Hay 18 piezas.')).toBeVisible()
  const history = await window.evaluate((productId) => (globalThis as unknown as { api: Api }).api.getStockHistory({ productId }), products.balatas)
  expect(history.ok && history.data.movements.map((m) => m.afterMilli)).toEqual([18_000, 12_000])
})

test('la misma captura ya guardada con otros datos avisa, enseña lo guardado y empieza de cero (A16, TM7)', async () => {
  const { window, products } = await start()
  await openMovement(window, 'balatas', 'Balatas delanteras', 'F7')
  // Alguien guardó con el identificador de esta captura: se intercepta el que la ventana va a enviar.
  await launched!.app.evaluate(({ ipcMain }, productId) => {
    const handlers = (ipcMain as unknown as { _invokeHandlers: Map<string, (event: unknown, input: unknown) => Promise<unknown>> })._invokeHandlers
    const save = handlers.get('stock:save-movement')!
    let first = true
    handlers.set('stock:save-movement', async (event, input) => {
      if (first) {
        first = false
        await save(event, { ...(input as object), productId, movement: { kind: 'entrada', quantity: '1', cost: '', note: 'otra' } })
      }
      return save(event, input)
    })
  }, products.balatas)
  await window.keyboard.type('6')
  await window.keyboard.press('Control+g')
  await expect(alert(window, 'Ese movimiento ya se había guardado con otros datos. Revísalo en Movimientos; si está mal, registra un ajuste.')).toBeVisible()
  await expect(line(window, 'Hay')).toHaveText('13 piezas')
  await expect(movements(window)).toHaveCount(2)
  await expect(field(window, /^Cuántas llegaron/)).toHaveValue('')
  await window.keyboard.press('Control+g')
  await expect(alert(window, 'Escribe la cantidad.')).toBeVisible()
  await window.keyboard.type('2')
  await window.keyboard.press('Control+g')
  await expect(status(window, 'Hay 15 piezas.')).toBeVisible()
})

test('historial en la ficha: del más reciente al más antiguo, «Ver más» y vuelta a la ficha tras guardar (CA1, CA3, CA8)', async () => {
  const { window } = await start((window, products) => seedMovement(window, products.balatas, { kind: 'entrada', quantity: '1', cost: '', note: '' }, 59))
  await window.keyboard.type('balatas')
  await expectPieces(window, ['Balatas delanteras'])
  await window.keyboard.press('ArrowDown')
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Balatas delanteras')
  await expect(window.getByRole('heading', { level: 2, name: 'Movimientos' })).toBeVisible()
  await expect(movements(window)).toHaveCount(50)
  for (const key of ['F7', 'F8']) await expect(visibleKey(window, key)).toBeVisible()
  expect(await seriousA11yViolations(window)).toEqual([])
  // Dos pulsaciones antes de que llegue la respuesta no repiten la página (R4).
  await window.getByRole('button', { name: /Ver más/ }).evaluate((button: HTMLElement) => {
    button.focus()
    button.click()
    button.click()
  })
  await expect(movements(window)).toHaveCount(60)
  await expect(movements(window).nth(50)).toBeFocused()
  await expect(window.getByRole('button', { name: /Ver más/ })).toHaveCount(0)
  await expect(movements(window).last()).toContainText('sin contar → 12')

  await window.keyboard.press('F8')
  await expect(heading(window)).toHaveText('Conteo de balatas delanteras')
  await window.keyboard.press('Shift+Tab')
  await window.keyboard.press('ArrowRight')
  await fill(window, /^Cuántas salen/, '1')
  await fill(window, /^Nota/, 'llegó rajada')
  await window.keyboard.press('Control+g')
  await expect(heading(window)).toHaveText('Balatas delanteras')
  await expect(status(window, 'Ajuste guardado: Balatas delanteras. Hay 70 piezas.')).toBeVisible()
  await expect(main(window)).toContainText('Hay 70 piezas')
  const latest = movements(window).first()
  for (const text of ['Merma o daño', ADMIN, 'llegó rajada', '−1', '71 → 70']) await expect(latest).toContainText(text)
  await expect(latest).toContainText('había 71, quedó 70')
  await window.keyboard.press('Escape')
  await expect(window.getByRole('radio', { name: 'Balatas delanteras', exact: true })).toBeFocused()
  await expect(piece(window, 'Balatas delanteras')).toContainText('70 piezas')
})

test('desactivar dice cuánto queda; inactivo no admite movimientos y al reactivarlo todo vuelve (CA10)', async () => {
  const { window } = await start()
  await window.keyboard.type('balatas')
  await expectPieces(window, ['Balatas delanteras'])
  await window.keyboard.press('ArrowDown')
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Balatas delanteras')
  await window.keyboard.press('Alt+d')
  await expect(window.getByRole('dialog', { name: '¿Desactivar Balatas delanteras?' })).toContainText('Quedan 12 piezas')
  await expect(window.getByRole('dialog')).toHaveAccessibleDescription(/Quedan 12 piezas/)
  await window.keyboard.press('Enter')
  await expect(status(window, 'Producto desactivado')).toBeVisible()
  await expect(main(window)).toContainText('Hay 12 piezas')
  await expect(movements(window)).toHaveCount(1)
  for (const key of ['F7', 'F8']) {
    await expect(visibleKey(window, key)).toHaveCount(0)
    await window.keyboard.press(key)
    await expect(heading(window)).toHaveText('Balatas delanteras')
  }
  await window.keyboard.press('Escape')
  await window.keyboard.press('Alt+i')
  await expectPieces(window, ['Balatas delanteras'])
  await window.keyboard.press('ArrowDown')
  await expect(visibleKey(window, 'F7')).toHaveCount(0)
  await window.keyboard.press('F7')
  await expect(heading(window)).toHaveText('Productos inactivos')
  await window.keyboard.press('Alt+r')
  await expect(status(window, 'Balatas delanteras ya está en el catálogo.')).toBeVisible()
  await window.keyboard.press('Alt+i')
  await expect(piece(window, 'Balatas delanteras')).toContainText('12 piezas')
})

test('una pieza inactiva con poca existencia no dice «Por surtir» (CA9, R5)', async () => {
  const { window } = await start()
  await window.keyboard.type('llanta')
  await expectPieces(window, ['Llanta trasera'])
  await window.keyboard.press('ArrowDown')
  await window.keyboard.press('Enter')
  await expect(main(window)).toContainText('Por surtir')
  await window.keyboard.press('Alt+d')
  await window.keyboard.press('Enter')
  await expect(status(window, 'Producto desactivado')).toBeVisible()
  await expect(main(window)).toContainText('Hay 2 piezas')
  await expect(main(window)).not.toContainText('Por surtir')
  await window.keyboard.press('Escape')
  await window.keyboard.press('Alt+i')
  await expectPieces(window, ['Llanta trasera'])
  await expect(piece(window, 'Llanta trasera')).toContainText('2 piezas')
  await expect(piece(window, 'Llanta trasera')).not.toContainText('Por surtir')
})

test('la tecla que llega en cuanto reaparece el catálogo no se pierde (CA3, R17)', async () => {
  const { window } = await start()
  await openMovement(window, 'balatas', 'Balatas delanteras', 'F8')
  await window.keyboard.type('9')
  // En la misma tarea en que la lista vuelve a dibujarse: ahí el atajo y el foco ya tienen que estar.
  await window.evaluate(() => {
    const observer = new MutationObserver(() => {
      if (document.querySelector('h1')?.textContent !== 'Catálogo') return
      observer.disconnect()
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'F7', bubbles: true, cancelable: true }))
    })
    observer.observe(document.body, { subtree: true, childList: true, characterData: true })
  })
  await window.keyboard.press('Control+g')
  await expect(heading(window)).toHaveText('Entrada de balatas delanteras')
  await expect(field(window, /^Cuántas llegaron/)).toBeFocused()
})
