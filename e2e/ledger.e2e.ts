/// <reference lib="dom" />
// Gastos, otros ingresos y cuentas (spec 010: CA1–CA4, CA6, CA7, CA9, CA11, CA13), con teclado y con ratón.
import { expect, test, type Page } from '@playwright/test'
import type { Api } from '../src/shared/ipc/channels'
import { act, actTogether, ADMIN, ADMIN_PW, control, counted, heading, main, openSection, seedCatalog, seedMovement, seedSale } from './helpers/catalog-data'
import { createAdmin, launchApp, seriousA11yViolations, type LaunchedApp } from './helpers/launch'

let launched: LaunchedApp | undefined
test.afterEach(async () => {
  await launched?.close()
  launched = undefined
})

const row = (window: Page, name: string) => main(window).getByRole('listitem').filter({ has: window.getByRole('radio', { name, exact: true }) })
const names = (window: Page) => main(window).getByRole('group', { name: /^Elige un gasto/ }).getByRole('radio').evaluateAll((all) => all.map((el) => el.getAttribute('aria-label')))
/** La cuenta como se lee: concepto → importe. */
const bill = (window: Page) =>
  window
    .getByRole('region', { name: 'La cuenta' })
    .locator('dl > div')
    .evaluateAll((all) => Object.fromEntries(all.map((el) => [el.querySelector('dt')!.textContent, el.querySelector('dd')!.textContent])))
const alertText = (window: Page, text: string) => window.getByRole('alert').filter({ hasText: text })
const dayAgo = (days: number) => {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const saved = (window: Page) =>
  window.evaluate(async () => {
    const result = await (globalThis as unknown as { api: Api }).api.getLedger({ from: '2000-01-01', to: '2099-12-31' })
    if (!result.ok || result.data.status !== 'ok') throw new Error('sin cuentas')
    return result.data.entries.length
  })
async function start() {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  return window
}
async function tabTo(window: Page, target: ReturnType<Page['locator']>) {
  for (let i = 0; i < 40; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return
    await window.keyboard.press('Tab')
  }
  throw new Error('no se llegó con Tab')
}

test('anotar un gasto y un ingreso solo con teclado, con sus errores; suman en la cuenta y en la bitácora (CA1, CA2, CA4, CA9, CA11, CA13)', async () => {
  const window = await start()
  await openSection(window, 'Cuentas de este mes', 'Cuentas')
  await expect(heading(window)).toBeFocused()
  await expect(main(window)).toContainText('No hay gastos en estas fechas')
  await expect(main(window)).toContainText('No incluye sueldos.')
  expect(await bill(window)).toEqual({ 'Cobrado en ventas': '$0.00', 'Otros ingresos': '$0.00', 'Regresado a clientes': '$0.00', 'Costo de lo vendido': '$0.00', 'Piezas perdidas': '$0.00', Gastos: '$0.00', Quedó: '$0.00' })

  await tabTo(window, control(window, 'Anotar gasto'))
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Anotar gasto')
  const amount = window.getByLabel('Importe')
  await expect(amount).toBeFocused()
  await expect(window.getByLabel('Fecha')).toHaveValue(dayAgo(0))
  await expect(main(window)).toContainText('Las piezas que compras para vender no van aquí')
  await window.keyboard.press('Enter')
  for (const problem of ['Escribe cuánto fue.', 'Elige un tipo.', 'Escribe en qué se gastó.', 'Elige cómo se pagó.']) await expect(alertText(window, problem)).toBeVisible()
  await expect(amount).toBeFocused()
  await window.keyboard.type('1,240.50')
  await tabTo(window, window.getByLabel('Tipo'))
  await window.keyboard.type('Luz')
  await tabTo(window, window.getByLabel('Concepto'))
  await window.keyboard.type('Recibo 4152313398765432')
  await window.keyboard.press('Enter')
  await expect(alertText(window, 'parece el de una tarjeta')).toBeVisible()
  await expect(window.getByLabel('Concepto')).toBeFocused()
  await window.keyboard.press('Control+A')
  await window.keyboard.type('Recibo de luz')
  await window.keyboard.press('Tab')
  await window.keyboard.press('ArrowRight') // Tarjeta
  await expect(window.getByRole('radio', { name: 'Tarjeta' })).toBeChecked()
  expect(await seriousA11yViolations(window)).toEqual([])
  await window.keyboard.press('Enter')
  const light = 'Gasto: Recibo de luz, $1,240.50'
  await expect(heading(window)).toHaveText('Cuentas de este mes')
  await expect(window.getByRole('radio', { name: light })).toBeFocused()
  await expect(window.getByRole('status').filter({ hasText: 'Gasto guardado.' })).toBeVisible()

  await tabTo(window, main(window).getByRole('radio', { name: 'Este mes' }))
  await tabTo(window, control(window, 'Anotar ingreso'))
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Anotar ingreso')
  await window.keyboard.type('450')
  await tabTo(window, window.getByLabel('Tipo'))
  await window.keyboard.type('Mano')
  await tabTo(window, window.getByLabel('Concepto'))
  await window.keyboard.type('Cambio de clutch')
  await window.keyboard.press('Tab')
  await window.keyboard.press('Space')
  await window.keyboard.press('Enter')
  await expect(window.getByRole('radio', { name: 'Ingreso: Cambio de clutch, $450.00' })).toBeFocused()
  expect(await names(window)).toEqual(['Ingreso: Cambio de clutch, $450.00', light])
  await expect(main(window).getByRole('heading', { name: 'Gastos: $1,240.50' })).toBeVisible()
  await expect(main(window).locator('.types')).toHaveText('Luz, agua y teléfono$1,240.50')
  // Un mes con pérdida lo dice con palabras (CA4).
  expect(await bill(window)).toMatchObject({ 'Otros ingresos': '$450.00', Gastos: '−$1,240.50', 'Se perdió': '−$790.50' })
  expect(await seriousA11yViolations(window)).toEqual([])

  await openSection(window, 'Bitácora')
  const log = main(window).getByRole('listitem')
  await expect(log.filter({ hasText: 'Gasto anotado' })).toContainText('$1,240.50 con tarjeta · Luz, agua y teléfono')
  await expect(log.filter({ hasText: 'Ingreso anotado' })).toContainText('$450.00 en efectivo · Mano de obra')
})

test('corregir y quitar solo con ratón: la cuenta usa lo nuevo y lo quitado queda a la vista (CA1, CA3, CA11, TM4)', async () => {
  const window = await start()
  await openSection(window, 'Cuentas de este mes', 'Cuentas')
  await act(window, 'Anotar gasto')
  await window.getByLabel('Importe').fill('650')
  await window.getByLabel('Tipo').selectOption('Renta')
  await window.getByLabel('Concepto').fill('Renta')
  await main(window).getByText('Transferencia').click()
  // Dos clics seguidos anotan uno solo.
  await actTogether(window, 'Guardar gasto', 'Guardar gasto')
  await expect(heading(window)).toHaveText('Cuentas de este mes')
  expect(await saved(window)).toBe(1)

  await row(window, 'Gasto: Renta, $650.00').locator('.p__line').click()
  await act(window, 'Corregir')
  await expect(heading(window)).toHaveText('Corregir gasto')
  await expect(window.getByLabel('Importe')).toHaveValue('650.00')
  await expect(window.getByLabel('Tipo')).toHaveValue('renta')
  await expect(window.getByRole('radio', { name: 'Transferencia' })).toBeChecked()
  await window.getByLabel('Importe').fill('6500')
  await act(window, 'Guardar cambios')
  const rent = 'Gasto: Renta, $6,500.00'
  await expect(window.getByRole('radio', { name: rent })).toBeFocused()
  expect(await names(window)).toEqual([rent])
  expect(await bill(window)).toMatchObject({ Gastos: '−$6,500.00' })

  await act(window, 'Quitar')
  const dialog = window.getByRole('dialog', { name: '¿Quitar este gasto?' })
  await expect(dialog.getByLabel('Motivo')).toBeFocused()
  await dialog.getByRole('button', { name: 'Quitar gasto' }).click()
  await expect(dialog.getByRole('alert').filter({ hasText: 'Escribe por qué se quita.' })).toBeVisible()
  expect(await seriousA11yViolations(window)).toEqual([])
  await dialog.getByLabel('Motivo').fill('Se anotó dos veces')
  await dialog.getByRole('button', { name: 'Quitar gasto' }).click()
  await expect(dialog).toHaveCount(0)
  const gone = `${rent}, quitado`
  await expect(window.getByRole('radio', { name: gone })).toBeFocused()
  await expect(row(window, gone)).toContainText('Lo quitó Rosa Méndez: «Se anotó dos veces».')
  for (const name of ['Corregir', 'Quitar']) await expect(control(window, name)).toHaveCount(0)
  expect(await bill(window)).toMatchObject({ Gastos: '$0.00', Quedó: '$0.00' })

  await openSection(window, 'Bitácora')
  const log = main(window).getByRole('listitem')
  await expect(log.filter({ hasText: 'Gasto corregido' })).toContainText('importe $650.00 → $6,500.00')
  await expect(log.filter({ hasText: 'Gasto quitado' })).toContainText('motivo: «Se anotó dos veces»')
})

test('periodos: hoy, semana, mes y otras fechas; lo de otra fecha se avisa y se encuentra (CA1, CA2, CA9)', async () => {
  const window = await start()
  await openSection(window, 'Cuentas de este mes', 'Cuentas')
  await act(window, 'Anotar gasto')
  await window.getByLabel('Importe').fill('80')
  await window.getByLabel('Tipo').selectOption('Otro')
  await window.getByLabel('Concepto').fill('Garrafón')
  await main(window).getByText('Efectivo').click()
  await window.getByLabel('Fecha').fill(dayAgo(-1))
  await act(window, 'Guardar gasto')
  await expect(alertText(window, 'No puede ser después de hoy.')).toBeVisible()
  await expect(window.getByLabel('Fecha')).toBeFocused()
  await window.getByLabel('Fecha').fill(dayAgo(40))
  await act(window, 'Guardar gasto')
  await expect(window.getByRole('status').filter({ hasText: 'fuera de las fechas que ves' })).toBeVisible()
  await expect(main(window)).toContainText('No hay gastos en estas fechas')
  for (const [option, title] of [['Hoy', 'Cuentas de hoy'], ['Esta semana', 'Cuentas de esta semana'], ['Este mes', 'Cuentas de este mes']] as const) {
    await main(window).getByText(option, { exact: true }).click()
    await expect(heading(window)).toHaveText(title)
  }
  await main(window).getByText('Otras fechas').click()
  await window.getByLabel('Desde').fill(dayAgo(40))
  await window.getByLabel('Hasta').fill(dayAgo(41))
  await expect(alertText(window, 'No puede ser antes de «Desde».')).toBeVisible()
  await window.getByLabel('Hasta').fill(dayAgo(39))
  await expect(alertText(window, 'No puede ser antes')).toHaveCount(0)
  await expect(heading(window)).toHaveText(/^Cuentas del \d+/)
  await expect.poll(() => names(window)).toEqual(['Gasto: Garrafón, $80.00'])
})

test('ventas, merma y piezas sin costo llegan a la cuenta, y dice cuáles son (CA4, CA6, CA7)', async () => {
  const window = await start()
  const { products } = await seedCatalog(window)
  await seedMovement(window, products.balatas, counted('12'))
  await seedMovement(window, products.llanta, counted('5'))
  await seedSale(window, products.llanta, '2')
  await seedMovement(window, products.llanta, { kind: 'merma', quantity: '1', note: 'llegó rajada' })
  await openSection(window, 'Cuentas de este mes', 'Cuentas')
  expect(await bill(window)).toEqual({
    'Cobrado en ventas': '$3,781.00', 'Otros ingresos': '$0.00', 'Regresado a clientes': '$0.00', 'Costo de lo vendido': '−$1,220.00', 'Piezas perdidas': '−$610.00',
    'Dañadas en devolución': '$0.00', 'Merma o daño': '−$610.00', 'Uso en el taller': '$0.00', Gastos: '$0.00', Quedó: '$1,951.00'
  })
  await expect(main(window)).not.toContainText('Falta el costo')
  await seedSale(window, products.balatas, '3')
  await act(window, 'Cuentas')
  await expect(main(window)).toContainText('Falta el costo de 1 pieza. La cuenta real puede ser menor.')
  await act(window, 'Ver cuáles son')
  const dialog = window.getByRole('dialog', { name: 'Piezas sin costo' })
  await expect(dialog.getByRole('listitem')).toHaveText(['Balatas delanteras 00033 pza'])
  expect(await seriousA11yViolations(window)).toEqual([])
  await dialog.getByRole('button', { name: 'Cerrar' }).click()
  await expect(control(window, 'Ver cuáles son')).toBeFocused()
})

test('si falla al guardar lo escrito sigue ahí, y salir a medias pregunta (CA9)', async () => {
  const window = await start()
  const { app } = launched!
  await openSection(window, 'Cuentas de este mes', 'Cuentas')
  await act(window, 'Anotar ingreso')
  await act(window, 'Volver') // sin escribir nada no pregunta
  await expect(control(window, 'Anotar ingreso')).toBeFocused()
  await act(window, 'Anotar ingreso')
  await window.getByLabel('Importe').fill('300')
  await window.getByLabel('Tipo').selectOption('Servicio')
  await window.getByLabel('Concepto').fill('Afinación')
  await main(window).getByText('Tarjeta').click()
  const dialog = window.getByRole('dialog', { name: '¿Descartar lo que escribiste?' })
  for (const leave of ['Ventas', 'Salir', 'Volver']) {
    await act(window, leave)
    await expect(dialog).toBeVisible()
    await act(window, 'Seguir capturando')
  }
  await app.evaluate(({ ipcMain }) => {
    const handlers = (ipcMain as unknown as { _invokeHandlers: Map<string, unknown> })._invokeHandlers
    const real = handlers.get('ledger:save')
    handlers.set('ledger:save', () => Promise.reject(new Error('sin disco')))
    Object.assign(globalThis, { repairLedger: () => handlers.set('ledger:save', real) })
  })
  await act(window, 'Guardar ingreso')
  await expect(alertText(window, 'Lo que escribiste sigue aquí.')).toBeVisible()
  await expect(window.getByLabel('Importe')).toHaveValue('300')
  await expect(window.getByLabel('Concepto')).toHaveValue('Afinación')
  expect(await saved(window)).toBe(0)
  await app.evaluate(() => (globalThis as unknown as { repairLedger: () => void }).repairLedger())
  await act(window, 'Guardar ingreso')
  await expect(window.getByRole('radio', { name: 'Ingreso: Afinación, $300.00' })).toBeVisible()
  expect(await saved(window)).toBe(1)
})

test('con siete secciones la barra y la cuenta caben a 1024 px (K2)', async () => {
  const window = await start()
  const { app } = launched!
  await openSection(window, 'Cuentas de este mes', 'Cuentas')
  for (const width of [1366, 1266, 1200, 1180, 1024]) {
    await app.evaluate(({ BrowserWindow }, width) => BrowserWindow.getAllWindows()[0]?.setContentSize(width, 700), width)
    await expect.poll(() => window.evaluate(() => innerWidth)).toBe(width)
    // Partes de la barra y hojas de la pantalla: ninguna se toca con otra ni se sale.
    const problems = await window.evaluate(() => {
      const parts = [...document.querySelectorAll('.brand, .nav a, .who__name, .who .button, .acc, .ticket')].map((el) => ({ text: el.className + el.textContent.slice(0, 20), box: el.getBoundingClientRect() }))
      return [
        ...parts.filter((p) => p.box.right > innerWidth + 1 || p.box.width === 0).map((p) => `se sale: ${p.text}`),
        ...parts.flatMap((a, i) => parts.slice(i + 1).filter((b) => a.box.left < b.box.right - 1 && b.box.left < a.box.right - 1 && a.box.top < b.box.bottom - 1 && b.box.top < a.box.bottom - 1).map((b) => `${a.text} / ${b.text}`))
      ]
    })
    expect(problems, `a ${width}`).toEqual([])
    await expect(window.getByRole('navigation', { name: 'Secciones' }).getByRole('link')).toHaveCount(7)
  }
})
