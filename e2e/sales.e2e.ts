/// <reference lib="dom" />
// Venta de mostrador (spec 008: CA1–CA10, CA13, CA14), con teclado y con ratón.
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test, type Page } from '@playwright/test'
import type { Api } from '../src/shared/ipc/channels'
import { withDatabase } from './helpers/backup-data'
import { act, actTogether, ADMIN, ADMIN_PW, control, counted, EMPLOYEE, EMPLOYEE_PW, heading, main, openSection, searchBox, seedCatalog, seedMovement, seedSale } from './helpers/catalog-data'
import { createAdmin, launchApp, loginAs, seriousA11yViolations, type LaunchedApp } from './helpers/launch'

const TEMP_PW = 'Temporal-2026'
let launched: LaunchedApp | undefined
test.afterEach(async () => {
  await launched?.close()
  launched = undefined
})

const note = (window: Page) => window.getByRole('region', { name: 'Nota' })
const line = (window: Page, name: string) => note(window).getByRole('listitem').filter({ hasText: name })
const quantity = (window: Page, name: string) => window.getByLabel(`Cantidad de ${name}`)
const total = (window: Page) => note(window).locator('.ticket__total .mono')
const change = (window: Page) => main(window).locator('.pay__big').last()
const alert = (window: Page, text: string) => window.getByRole('alert').filter({ hasText: text })
const sale = (window: Page, folio: string) => main(window).getByRole('listitem').filter({ has: window.getByRole('radio', { name: `Venta ${folio}` }) })
const api = (window: Page) => ({
  sales: (input: Parameters<Api['listSales']>[0] = {}) =>
    window.evaluate(async (input) => {
      const result = await (globalThis as unknown as { api: Api }).api.listSales(input)
      if (!result.ok) throw new Error('sin ventas')
      return { day: result.data.day, sales: result.data.entries.flatMap((e) => (e.kind === 'venta' ? [e.sale] : [])) }
    }, input),
  setPrice: (productId: string, price: string) =>
    window.evaluate(
      async ({ productId, price }) => {
        const { api } = globalThis as unknown as { api: Api }
        const found = await api.getProduct({ productId })
        if (!found.ok || found.data.status !== 'ok') throw new Error('sin pieza')
        const p = found.data.product
        const saved = await api.updateProduct({
          productId,
          accepted: true,
          product: { code: p.code, name: p.name, categoryId: p.categoryId, partNumber: p.partNumber ?? '', brand: p.brand ?? '', size: p.size ?? '', location: p.location ?? '', notes: p.notes ?? '', price, cost: p.costCents === null ? '' : String(p.costCents / 100), unit: p.unit, minimum: '', universal: p.universal, fitments: p.fitments.map(({ modelId, yearFrom, yearTo }) => ({ modelId, yearFrom, yearTo })) }
        })
        if (!saved.ok || saved.data.status !== 'ok') throw new Error(`precio: ${JSON.stringify(saved)}`)
      },
      { productId, price }
    )
})
/** Tab hasta que el elemento tenga el foco: así se comprueba que se llega con teclado. */
async function tabTo(window: Page, target: ReturnType<Page['locator']>) {
  for (let i = 0; i < 40; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return
    await window.keyboard.press('Tab')
  }
  throw new Error('no se llegó con Tab')
}
/** Mostrador con: balatas 12 a $185, llanta 2 a $1,890.50 (costó $610), manguera 7.25 m a $45, junta agotada y bujía sin contar. */
async function start(options: { keepData?: boolean } = {}) {
  launched = await launchApp(options)
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await expect(heading(window)).toHaveText('Mostrador')
  const { products } = await seedCatalog(window)
  const hose = await window.evaluate(async () => {
    const { api } = globalThis as unknown as { api: Api }
    const options = await api.getCatalogOptions()
    if (!options.ok) throw new Error('sin categorías')
    const product = { code: '0044', name: 'Manguera de gasolina', categoryId: options.data.categories[0]!.id, partNumber: '', brand: '', size: '', location: '', notes: '', price: '45', cost: '', unit: 'metro' as const, minimum: '', universal: true, fitments: [] }
    const saved = await api.createProduct({ product, accepted: true })
    if (!saved.ok || saved.data.status !== 'ok') throw new Error('manguera')
    return saved.data.id
  })
  await seedMovement(window, products.balatas, counted('12'))
  await seedMovement(window, products.llanta, counted('2'))
  await seedMovement(window, products.junta, counted('0'))
  await seedMovement(window, hose, counted('7.25'))
  await openSection(window, 'Mostrador')
  await expect(control(window, 'Agregar Balatas delanteras')).toBeVisible()
  return { window, products: { ...products, hose } }
}
async function addAll(window: Page, ...names: string[]) {
  for (const name of names) await act(window, `Agregar ${name}`)
}
async function pay(window: Page, received: string) {
  await act(window, 'Cobrar')
  await expect(heading(window)).toHaveText('Cobrar la nota')
  await window.keyboard.type(received)
  await act(window, 'Confirmar cobro')
}

test('una nota sin cobrar detiene el cierre de la ventana; sin nota se cierra (CA8)', async () => {
  const { window } = await start()
  const { app } = launched!
  const close = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.close())
  await addAll(window, 'Balatas delanteras')
  await close()
  const dialog = window.getByRole('dialog', { name: '¿Descartar la nota sin cobrar?' })
  await expect(dialog).toContainText('Tiene 1 pieza por $185.00')
  await expect(control(window, 'Seguir con la nota')).toBeFocused()
  await window.keyboard.press('Enter')
  await expect(dialog).toHaveCount(0)
  await expect(total(window)).toHaveText('$185.00')

  // Vuelve a preguntar, y al aceptar se cierra.
  await close()
  const closed = app.waitForEvent('close')
  await control(window, 'Descartar').click()
  await closed
})

test('una venta completa solo con teclado: buscar, agregar, cantidad, cambio y nota nueva (CA1, CA2, CA4, CA6, CA14)', async () => {
  const { window } = await start()
  await expect(searchBox(window)).toBeFocused()
  await expect(note(window)).toContainText('La nota está vacía')
  await expect(control(window, 'Cobrar')).toBeDisabled()
  expect(await seriousA11yViolations(window)).toEqual([])

  await window.keyboard.type('BD-FT150')
  await window.keyboard.press('Enter')
  await expect(control(window, 'Agregar Balatas delanteras')).toBeFocused()
  await window.keyboard.press('Enter')
  await window.keyboard.press('Enter') // otra vez: suma a su renglón
  await expect(quantity(window, 'Balatas delanteras')).toHaveValue('2')
  await expect(note(window).getByRole('listitem')).toHaveCount(1)
  await expect(window.getByRole('status').filter({ hasText: 'Balatas delanteras: 2 en la nota. Total $370.00.' })).toHaveCount(1)
  await tabTo(window, quantity(window, 'Balatas delanteras'))
  await window.keyboard.type('3')
  await expect(line(window, 'Balatas delanteras').locator('.line__amount')).toHaveText('$555.00')
  await expect(total(window)).toHaveText('$555.00')
  expect(await seriousA11yViolations(window)).toEqual([])

  await tabTo(window, control(window, 'Cobrar'))
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Cobrar la nota')
  const received = window.getByLabel('¿Con cuánto paga?')
  await expect(received).toBeFocused()
  await window.keyboard.type('500')
  await expect(change(window)).toHaveText(/Falta\s*\$55\.00/)
  await window.keyboard.press('Enter')
  await expect(alert(window, 'No alcanza para el total.')).toBeVisible()
  await expect(received).toBeFocused()
  await expect(received).toHaveValue('500')
  expect((await api(window).sales()).sales).toEqual([])
  expect(await seriousA11yViolations(window)).toEqual([])
  await window.keyboard.press('Control+a')
  await window.keyboard.type('1,000')
  await expect(change(window)).toHaveText(/Cambio\s*\$445\.00/)
  await window.keyboard.press('Enter')

  await expect(heading(window)).toHaveText('Venta F-000001 guardada')
  await expect(heading(window)).toBeFocused()
  await expect(main(window)).toContainText(/Entrega de cambio\s*\$445\.00/)
  await expect(note(window)).toContainText('F-000001')
  expect(await seriousA11yViolations(window)).toEqual([])
  await tabTo(window, control(window, 'Nueva nota'))
  await window.keyboard.press('Enter')
  await expect(searchBox(window)).toBeFocused()
  await expect(note(window)).toContainText('La nota está vacía')

  // La existencia bajó, y quedó en el historial de la pieza y en la bitácora.
  await openSection(window, 'Catálogo')
  await window.keyboard.type('BD-FT150')
  await window.getByRole('radio', { name: 'Balatas delanteras' }).focus()
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Balatas delanteras')
  await expect(main(window)).toContainText('9 piezas')
  const sold = window.getByRole('list', { name: 'Movimientos' }).getByRole('listitem').first()
  await expect(sold).toContainText('Venta')
  await expect(sold).toContainText('F-000001')
  await openSection(window, 'Bitácora')
  const event = main(window).getByRole('listitem').filter({ hasText: 'F-000001' })
  await expect(event).toContainText('$555.00 en efectivo · 1 pieza')
  await expect(event).toContainText(ADMIN)
})

test('una venta solo con ratón desde el catálogo, la ficha y el mostrador, con tarjeta (CA1, CA2, CA5)', async () => {
  const { window, products } = await start()
  await openSection(window, 'Catálogo')
  await main(window).locator('.p__line').filter({ hasText: 'Balatas delanteras' }).click()
  await act(window, 'Agregar a la nota')
  await expect(window.getByRole('status').filter({ hasText: 'Balatas delanteras: 1 en la nota.' })).toBeVisible()
  await main(window).locator('.p__line').filter({ hasText: 'Llanta trasera' }).click()
  await act(window, 'Ver ficha')
  await expect(heading(window)).toHaveText('Llanta trasera')
  await act(window, 'Agregar a la nota')
  await expect(window.getByRole('status').filter({ hasText: 'Llanta trasera: 1 en la nota.' })).toBeVisible()
  await openSection(window, 'Mostrador')
  await expect(note(window).getByRole('listitem')).toHaveCount(2)
  await addAll(window, 'Manguera de gasolina')
  await quantity(window, 'Manguera de gasolina').fill('0.333')
  // 0.333 × $45.00 = $14.985 → $14.99
  await expect(line(window, 'Manguera de gasolina').locator('.line__amount')).toHaveText('$14.99')
  await act(window, 'Quitar Balatas delanteras')
  await expect(note(window).getByRole('listitem')).toHaveCount(2)
  await expect(total(window)).toHaveText('$1,905.49')

  await act(window, 'Cobrar')
  await main(window).getByText('Tarjeta', { exact: true }).click()
  await expect(main(window)).toContainText(/Teclea en la terminal\s*\$1,905\.49/)
  const operation = window.getByLabel('Número de operación')
  // Vacío, con letras y del largo de una tarjeta: se rechaza junto a su campo y se conserva (CA13).
  for (const [text, problem] of [['', 'Escribe'], ['12ab56', '6 a 12 cifras'], ['4152313800001111', '6 a 12 cifras']] as const) {
    await operation.fill(text)
    await act(window, 'Registrar cobro')
    await expect(main(window).locator('.field__error')).toContainText(problem)
    await expect(operation).toHaveAttribute('aria-invalid', 'true')
    await expect(operation).toHaveValue(text)
  }
  expect(await seriousA11yViolations(window)).toEqual([])
  await operation.fill('84512067331')
  await act(window, 'Registrar cobro')
  await expect(heading(window)).toHaveText('Venta F-000001 guardada')
  await expect(main(window)).toContainText(/Número de operación\s*84512067331/)

  // Otra venta con el mismo número: se rechaza y dice de cuál es; la nota sigue.
  await act(window, 'Nueva nota')
  await addAll(window, 'Balatas delanteras')
  await act(window, 'Cobrar')
  await main(window).getByText('Tarjeta', { exact: true }).click()
  await operation.fill('84512067331')
  await act(window, 'Registrar cobro')
  await expect(alert(window, 'Ese número ya está en la venta F-000001.')).toBeVisible()
  await expect(operation).toBeFocused()
  await act(window, 'Volver a la nota')
  await expect(total(window)).toHaveText('$185.00')
  const { sales } = await api(window).sales()
  expect(sales.map((s) => [s.folio, s.totalCents, s.method])).toEqual([[1, 190_549, 'tarjeta']])

  // El número rechazado no queda escrito en ningún sitio.
  const { userDataDir } = launched!
  const db = new DatabaseSync(join(userDataDir, 'data', 'refaccionaria.sqlite'), { readOnly: true })
  const audit = JSON.stringify(db.prepare('SELECT * FROM audit_events').all())
  db.close()
  expect(audit).toContain('84512067331')
  expect(audit).not.toContain('4152313800001111')
  expect(products.hose).toBeTruthy()
})

test('no se vende lo que no hay: agotada, sin contar, de más y vendida mientras tanto; dos clics cobran una vez (CA3, CA6)', async () => {
  const { window, products } = await start()
  const rows = main(window).locator('.pick__row')
  await expect(rows.filter({ hasText: 'Junta de cabeza' })).toContainText('No hay para vender')
  await expect(rows.filter({ hasText: 'Bujía' })).toContainText('Falta contarla')
  for (const name of ['Junta de cabeza', 'Bujía']) await expect(control(window, `Agregar ${name}`)).toHaveCount(0)

  await addAll(window, 'Llanta trasera', 'Llanta trasera', 'Llanta trasera', 'Balatas delanteras')
  await expect(quantity(window, 'Llanta trasera')).toHaveValue('2')
  for (const [text, problem] of [['3', 'Solo hay 2 piezas.'], ['0', 'Debe ser mayor que cero.']] as const) {
    await quantity(window, 'Llanta trasera').fill(text)
    await expect(line(window, 'Llanta trasera').getByRole('alert')).toHaveText(problem)
  }
  await act(window, 'Cobrar')
  await expect(quantity(window, 'Llanta trasera')).toBeFocused()
  await expect(heading(window)).toHaveText('Mostrador')
  expect(await seriousA11yViolations(window)).toEqual([])
  await quantity(window, 'Llanta trasera').fill('2')

  // Mientras se cobra, se vende una por otro lado: no se guarda, se ve cuál y el resto sigue.
  await act(window, 'Cobrar')
  await expect(heading(window)).toHaveText('Cobrar la nota')
  await seedSale(window, products.llanta)
  await window.keyboard.type('5000')
  await act(window, 'Confirmar cobro')
  await expect(line(window, 'Llanta trasera').getByRole('alert')).toHaveText('Solo hay 1 pieza.')
  await expect(quantity(window, 'Llanta trasera')).toBeFocused()
  await expect(quantity(window, 'Balatas delanteras')).toHaveValue('1')
  await quantity(window, 'Llanta trasera').fill('1')
  await act(window, 'Cobrar')
  await act(window, 'Paga exacto')
  await expect(window.getByLabel('¿Con cuánto paga?')).toHaveValue('2,075.50')
  await actTogether(window, 'Confirmar cobro', 'Confirmar cobro')
  await expect(heading(window)).toHaveText('Venta F-000002 guardada')
  await expect(main(window)).toContainText('Pago exacto, sin cambio')
  expect((await api(window).sales()).day).toMatchObject({ count: 2, cashCents: 189_050 + 207_550 })
})

test('otro precio solo para esta venta: junto al del catálogo, con aviso si queda bajo el costo (CA7, CA14)', async () => {
  const { window } = await start()
  await addAll(window, 'Llanta trasera')
  await line(window, 'Llanta trasera').getByRole('button', { name: /^Cambiar el precio de/ }).click()
  const dialog = window.getByRole('dialog', { name: 'Cambiar el precio de Llanta trasera' })
  const price = dialog.getByLabel('Precio en esta venta')
  await expect(price).toBeFocused()
  await expect(dialog).toContainText('En el catálogo cuesta $1,890.50.')
  await window.keyboard.type('600')
  await expect(dialog).toContainText('Queda por debajo de lo que costó: $610.00.')
  expect(await seriousA11yViolations(window)).toEqual([])
  await window.keyboard.press('Enter')
  await expect(dialog).toHaveCount(0)
  await expect(line(window, 'Llanta trasera').locator('s')).toHaveText('$1,890.50')
  await expect(total(window)).toHaveText('$600.00')
  await pay(window, '600')
  await expect(heading(window)).toHaveText('Venta F-000001 guardada')

  await act(window, 'Ver en Ventas')
  await sale(window, 'F-000001').getByRole('radio').click({ force: true })
  await expect(sale(window, 'F-000001').getByRole('table')).toContainText(/\$1,890\.50.*\$600\.00/)
  await openSection(window, 'Bitácora')
  await expect(main(window).getByRole('listitem').filter({ hasText: 'F-000001' })).toContainText('precio cambiado: 0007 Llanta trasera $1,890.50 → $600.00')
  await openSection(window, 'Mostrador')
  await expect(main(window).locator('.pick__row').filter({ hasText: 'Llanta trasera' })).toContainText('$1,890.50')
})

test('la nota sobrevive al cambio de sección; «Salir» y «Vaciar» preguntan; el precio que cambió se avisa (CA8)', async () => {
  const { window, products } = await start()
  await addAll(window, 'Balatas delanteras', 'Llanta trasera')
  await quantity(window, 'Balatas delanteras').fill('2')
  await line(window, 'Llanta trasera').getByRole('button', { name: /^Cambiar el precio de/ }).click()
  await window.getByLabel('Precio en esta venta').fill('1800')
  await window.keyboard.press('Enter')
  await openSection(window, 'Catálogo')
  await openSection(window, 'Mostrador')
  await expect(quantity(window, 'Balatas delanteras')).toHaveValue('2')
  await expect(total(window)).toHaveText('$2,170.00')

  // Cambian los dos precios: se usa el nuevo, salvo el que fijó el administrador para esta venta.
  await api(window).setPrice(products.balatas, '200')
  await api(window).setPrice(products.llanta, '2000')
  await act(window, 'Cobrar')
  await expect(main(window).getByRole('status').filter({ hasText: 'Balatas delanteras' })).toContainText(/\$185\.00.*\$200\.00/)
  await expect(heading(window)).toHaveText('Mostrador')
  await expect(total(window)).toHaveText('$2,200.00')
  expect(await seriousA11yViolations(window)).toEqual([])
  await act(window, 'Cobrar')
  await expect(heading(window)).toHaveText('Cobrar la nota')
  await act(window, 'Volver a la nota')

  await openSection(window, 'Ventas de hoy', 'Ventas')
  await act(window, 'Salir')
  const dialog = window.getByRole('dialog', { name: '¿Descartar la nota sin cobrar?' })
  await expect(dialog).toContainText('Tiene 2 piezas distintas por $2,200.00')
  await act(window, 'Seguir con la nota')
  await openSection(window, 'Mostrador')
  await expect(total(window)).toHaveText('$2,200.00')
  await act(window, 'Vaciar')
  await act(window, 'Conservar')
  await expect(total(window)).toHaveText('$2,200.00')
  await act(window, 'Salir')
  await act(window, 'Descartar')
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  await loginAs(window, ADMIN, ADMIN_PW)
  await expect(note(window)).toContainText('La nota está vacía')
  await expect(note(window)).not.toContainText('Balatas')
  await addAll(window, 'Balatas delanteras')
  await act(window, 'Vaciar')
  await window.getByRole('dialog').getByRole('button', { name: 'Vaciar' }).click()
  await expect(note(window)).toContainText('La nota está vacía')
  await expect(searchBox(window)).toBeFocused()
  expect((await api(window).sales()).sales).toEqual([])
})

test('ventas del día, de otro día y por búsqueda; el empleado solo ve las suyas de hoy (CA9, CA10)', async () => {
  const first = await start({ keepData: true })
  const { products } = first
  let { window } = first
  await openSection(window, 'Ventas de hoy', 'Ventas')
  await expect(main(window)).toContainText('No hay ventas este día')
  expect(await seriousA11yViolations(window)).toEqual([])
  await seedSale(window, products.balatas, '2')
  await seedSale(window, products.llanta)
  await window.evaluate((i) => (globalThis as unknown as { api: Api }).api.createUser(i), { name: EMPLOYEE, role: 'empleado' as const, temporaryPassword: TEMP_PW })
  // La primera pasa a ayer, por fuera del programa: sus datos no se pueden cambiar desde él.
  const { userDataDir } = launched!
  await launched!.close()
  withDatabase(userDataDir, (db) => {
    const { sql } = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = 'sales_no_update'").get() as { sql: string }
    db.exec('DROP TRIGGER sales_no_update; UPDATE sales SET occurred_at = occurred_at - 86400000 WHERE seq = 1')
    db.exec(sql)
  })
  launched = await launchApp({ userDataDir })
  ;({ window } = launched)

  await loginAs(window, EMPLOYEE, TEMP_PW)
  await expect(heading(window)).toHaveText('Contraseña nueva')
  await window.keyboard.type(EMPLOYEE_PW)
  await window.keyboard.press('Tab')
  await window.keyboard.type(EMPLOYEE_PW)
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Mostrador')
  await addAll(window, 'Balatas delanteras')
  await expect(note(window).getByRole('button', { name: /Cambiar el precio/ })).toHaveCount(0)
  await pay(window, '200')
  await expect(heading(window)).toHaveText('Venta F-000003 guardada')
  await act(window, 'Ver en Ventas')
  await expect(heading(window)).toHaveText('Mis ventas de hoy')
  await expect(main(window).getByRole('radio')).toHaveCount(1)
  await expect(sale(window, 'F-000003')).toContainText('$185.00')
  await expect(main(window).getByLabel('Día', { exact: true })).toHaveCount(0)
  await expect(main(window).getByRole('search')).toHaveCount(0)
  expect(await seriousA11yViolations(window)).toEqual([])
  await act(window, 'Salir')

  await loginAs(window, ADMIN, ADMIN_PW)
  await openSection(window, 'Ventas de hoy', 'Ventas')
  const folios = () => main(window).getByRole('radio').evaluateAll((all) => all.map((el) => el.getAttribute('aria-label')))
  await expect.poll(folios).toEqual(['Venta F-000003', 'Venta F-000002'])
  await expect(main(window).locator('.takings')).toHaveText(/Efectivo\$2,075\.50Tarjeta\$0\.00Total cobrado\$2,075\.50/)
  await expect(sale(window, 'F-000003')).toContainText(EMPLOYEE)
  await window.getByRole('radio', { name: 'Venta F-000003' }).focus()
  await expect(sale(window, 'F-000003').getByRole('table')).toContainText('Balatas delanteras')
  await expect(sale(window, 'F-000003')).toContainText('Pagó con $200.00 · cambio $15.00')
  expect(await seriousA11yViolations(window)).toEqual([])

  const box = window.getByLabel(/^Buscar por folio/)
  await box.fill('hola')
  await window.keyboard.press('Enter')
  await expect(alert(window, 'Escribe un folio')).toBeVisible()
  await box.fill('F-000001')
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Venta buscada')
  await expect.poll(folios).toEqual(['Venta F-000001'])
  await act(window, 'Ver las de hoy')
  await expect(heading(window)).toHaveText('Ventas de hoy')
  const yesterday = await window.evaluate(() => {
    const d = new Date(Date.now() - 86_400_000)
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
  })
  await window.getByLabel('Día', { exact: true }).fill(yesterday)
  await expect(heading(window)).toHaveText(/^Ventas del \d+ de /)
  await expect.poll(folios).toEqual(['Venta F-000001'])
  await expect(main(window).locator('.takings')).toContainText('$370.00')
  // Un día de otro año lo dice: el mismo día se repite cada año (R1).
  await window.getByLabel('Día', { exact: true }).fill('2025-12-05')
  await expect(heading(window)).toHaveText('Ventas del 5 de diciembre de 2025')
})

test('al borrar una parte del día no se salta a hoy: espera el día completo y, si se deja a medias, vuelve al que se ve (CA9, R4)', async () => {
  const { window } = await start()
  await openSection(window, 'Ventas de hoy', 'Ventas')
  const day = window.getByLabel('Día', { exact: true })
  await day.fill('2025-12-05')
  await expect(heading(window)).toHaveText('Ventas del 5 de diciembre de 2025')
  await day.focus()
  await window.keyboard.press('Delete')
  await expect(day).toHaveValue('')
  await expect(heading(window)).toHaveText('Ventas del 5 de diciembre de 2025')
  // Lo primero del campo es el día o el mes, según el idioma de la PC.
  await window.keyboard.type('07')
  await expect(day).toHaveValue(/^2025-(12-07|07-05)$/)
  await expect(heading(window)).toHaveText(/^Ventas del (7 de diciembre|5 de julio) de 2025$/)
  const chosen = await day.inputValue()
  await day.focus()
  await window.keyboard.press('Delete')
  await expect(day).toHaveValue('')
  await window.getByLabel(/^Buscar por folio/).focus()
  await expect(day).toHaveValue(chosen)
})

test('si falla al guardar, no se guarda nada, la nota sigue y se puede cobrar después (CA6, R2)', async () => {
  const { window } = await start()
  const { app } = launched!
  await addAll(window, 'Balatas delanteras')
  await app.evaluate(({ ipcMain }) => {
    const handlers = (ipcMain as unknown as { _invokeHandlers: Map<string, unknown> })._invokeHandlers
    const real = handlers.get('sale:complete')
    handlers.set('sale:complete', () => Promise.reject(new Error('sin disco')))
    Object.assign(globalThis, { repairSale: () => handlers.set('sale:complete', real) })
  })
  await pay(window, '200')
  await expect(alert(window, 'La nota sigue aquí')).toBeVisible()
  await expect(window.getByLabel('¿Con cuánto paga?')).toHaveValue('200')
  await expect(total(window)).toHaveText('$185.00')
  expect(await seriousA11yViolations(window)).toEqual([])
  expect((await api(window).sales()).sales).toEqual([])
  await app.evaluate(() => (globalThis as unknown as { repairSale: () => void }).repairSale())
  await act(window, 'Confirmar cobro')
  await expect(heading(window)).toHaveText('Venta F-000001 guardada')
})

test('con más de 50 ventas en el día, «Ver más» trae las que faltan y lleva el foco a la primera (CA9, R3)', async () => {
  const { window, products } = await start()
  await seedMovement(window, products.balatas, counted('60'))
  for (let i = 0; i < 52; i++) await seedSale(window, products.balatas)
  await openSection(window, 'Ventas de hoy', 'Ventas')
  const sales = main(window).getByRole('radio')
  await expect(sales).toHaveCount(50)
  await expect(main(window)).toContainText('Se ven 50 de 52')
  await expect(main(window).locator('.takings')).toContainText('$9,620.00')
  await act(window, 'Ver más')
  await expect(sales).toHaveCount(52)
  await expect(window.getByRole('radio', { name: 'Venta F-000002' })).toBeFocused()
  await expect(sales.last()).toHaveAccessibleName('Venta F-000001')
  await expect(control(window, 'Ver más')).toHaveCount(0)
})
