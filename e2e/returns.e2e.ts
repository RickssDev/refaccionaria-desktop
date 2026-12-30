/// <reference lib="dom" />
// Cancelaciones y devoluciones (spec 009: CA1, CA2, CA4–CA8, CA11, CA12), con teclado y con ratón.
import { expect, test, type Page } from '@playwright/test'
import type { Api } from '../src/shared/ipc/channels'
import { withDatabase } from './helpers/backup-data'
import { act, actTogether, ADMIN, ADMIN_PW, control, counted, EMPLOYEE, EMPLOYEE_PW, heading, main, openSection, seedCatalog, seedMovement } from './helpers/catalog-data'
import { createAdmin, launchApp, loginAs, seriousA11yViolations, type LaunchedApp } from './helpers/launch'

const TEMP_PW = 'Temporal-2026'
let launched: LaunchedApp | undefined
test.afterEach(async () => {
  await launched?.close()
  launched = undefined
})

const entry = (window: Page, name: string) => main(window).getByRole('listitem').filter({ has: window.getByRole('radio', { name, exact: true }) })
const row = (window: Page, name: string) => main(window).locator('.ret__row').filter({ hasText: name })
const back = (window: Page, name: string) => window.getByLabel(`Cuánto regresa de ${name}`)
const condition = (window: Page, piece: string, name: 'Buena' | 'Dañada') => window.getByRole('group', { name: `¿Cómo viene ${piece}?` }).getByRole('radio', { name })
const refund = (window: Page) => window.getByRole('region', { name: 'Dinero que se regresa' }).locator('.pay__big')
const reason = (window: Page) => window.getByLabel('Motivo')
const takings = (window: Page) => main(window).locator('.takings')
const names = (window: Page) => main(window).getByRole('radio').evaluateAll((all) => all.map((el) => el.getAttribute('aria-label')))
const returnsSaved = (window: Page) =>
  window.evaluate(async () => {
    const result = await (globalThis as unknown as { api: Api }).api.listSales({})
    if (!result.ok) throw new Error('sin ventas')
    return result.data.entries.filter((e) => e.kind === 'devolucion').length
  })
async function tabTo(window: Page, target: ReturnType<Page['locator']>) {
  for (let i = 0; i < 40; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return
    await window.keyboard.press('Tab')
  }
  throw new Error('no se llegó con Tab')
}
/** Una venta por el puente: prepara datos, no es lo que se prueba. */
const sell = (window: Page, lines: [productId: string, quantity: string][], operationNumber?: string) =>
  window.evaluate(
    async ({ lines, operationNumber }) => {
      const { api } = globalThis as unknown as { api: Api }
      const quote = await api.quoteSale({ productIds: lines.map(([id]) => id) })
      if (!quote.ok) throw new Error('sin precios')
      const saved = await api.completeSale({
        id: crypto.randomUUID(),
        lines: lines.map(([productId, quantity], i) => ({ productId, quantity, seenPriceCents: quote.data.pieces[i]!.priceCents })),
        payment: operationNumber ? { method: 'tarjeta', operationNumber } : { method: 'efectivo', received: '99999' }
      })
      if (!saved.ok || saved.data.status !== 'ok') throw new Error(`venta: ${JSON.stringify(saved)}`)
    },
    { lines, operationNumber }
  )
/** Balatas 12 a $185, llanta 5 a $1,890.50 y aceite 20 a $165. */
async function start(options: { keepData?: boolean } = {}) {
  launched = await launchApp(options)
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  const { products } = await seedCatalog(window)
  await seedMovement(window, products.balatas, counted('12'))
  await seedMovement(window, products.llanta, counted('5'))
  await seedMovement(window, products.aceite, counted('20'))
  return { window, products }
}
async function openSale(window: Page, folio: string) {
  await openSection(window, 'Ventas de hoy', 'Ventas')
  await main(window).locator('.p__line').filter({ has: window.getByRole('radio', { name: `Venta ${folio}`, exact: true }) }).click()
  await expect(entry(window, `Venta ${folio}`).getByRole('table')).toBeVisible()
}

test('cancelar una venta solo con teclado: todo regresa, y queda en Ventas, el historial y la bitácora (CA1, CA4, CA6, CA7, CA12)', async () => {
  const { window, products } = await start()
  await sell(window, [[products.balatas, '2'], [products.llanta, '1']])
  await openSection(window, 'Ventas de hoy', 'Ventas')
  await expect(main(window)).toContainText('1 venta ·')
  // Un día sin devoluciones se ve como siempre.
  await expect(takings(window)).toHaveText(/Efectivo\$2,260\.50Tarjeta\$0\.00Total cobrado\$2,260\.50/)
  await tabTo(window, window.getByRole('radio', { name: 'Venta F-000001' }))
  await tabTo(window, control(window, 'Cancelar venta'))
  await window.keyboard.press('Enter')

  await expect(heading(window)).toHaveText('Cancelar la venta F-000001')
  await expect(heading(window)).toBeFocused()
  await expect(main(window)).toContainText('No se puede deshacer')
  await expect(refund(window)).toHaveText('$2,260.50')
  await expect(main(window)).toContainText('Se regresa en efectivo, como se pagó.')
  for (const name of ['Balatas delanteras', 'Llanta trasera']) await expect(condition(window, name, 'Buena')).toBeChecked()
  await expect(back(window, 'Balatas delanteras')).toHaveCount(0)
  expect(await seriousA11yViolations(window)).toEqual([])
  await tabTo(window, condition(window, 'Llanta trasera', 'Buena'))
  await window.keyboard.press('ArrowRight')
  await expect(condition(window, 'Llanta trasera', 'Dañada')).toBeChecked()

  await tabTo(window, control(window, 'Cancelar la venta'))
  await window.keyboard.press('Enter')
  await expect(window.getByRole('alert').filter({ hasText: 'Escribe por qué se regresa.' })).toBeVisible()
  await expect(reason(window)).toBeFocused()
  await window.keyboard.type('Se cobró a otro cliente')
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Venta F-000001 cancelada')
  await expect(heading(window)).toBeFocused()
  await expect(main(window)).toContainText(/Entrega en efectivo\s*\$2,260\.50/)
  await expect(main(window)).toContainText('Volvió a la existencia: 2 pza Balatas delanteras.')
  await expect(main(window)).not.toContainText('1 pza Llanta trasera')
  expect(await seriousA11yViolations(window)).toEqual([])
  await tabTo(window, control(window, 'Volver a Ventas'))
  await window.keyboard.press('Enter')

  await expect(heading(window)).toHaveText('Ventas de hoy')
  await expect(window.getByRole('radio', { name: 'Venta F-000001', exact: true })).toBeFocused()
  await expect.poll(() => names(window)).toEqual(['Cancelación de la venta F-000001', 'Venta F-000001'])
  await expect(entry(window, 'Venta F-000001').locator('.tag')).toHaveText('Cancelada')
  await expect(entry(window, 'Venta F-000001')).toContainText('«Se cobró a otro cliente»')
  for (const name of ['Cancelar venta', 'Devolver piezas']) await expect(control(window, name)).toHaveCount(0)
  await expect(main(window)).toContainText('1 venta · 1 cancelación ·')
  await expect(takings(window)).toHaveText(/Queda en efectivo\$0\.00Cobrado \$2,260\.50 · Regresado −\$2,260\.50Queda en tarjeta\$0\.00Cobrado \$0\.00Queda en total\$0\.00/)
  expect(await seriousA11yViolations(window)).toEqual([])

  await openSection(window, 'Catálogo')
  await window.keyboard.type('BD-FT150')
  await window.getByRole('radio', { name: 'Balatas delanteras' }).focus()
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Balatas delanteras')
  await expect(main(window)).toContainText('12 piezas')
  const movement = window.getByRole('list', { name: 'Movimientos' }).getByRole('listitem').first()
  await expect(movement).toContainText('Cancelación')
  await expect(movement).toContainText('F-000001')
  await openSection(window, 'Bitácora')
  const event = main(window).getByRole('listitem').filter({ hasText: 'Venta cancelada' })
  await expect(event).toContainText('se regresó $2,260.50 en efectivo')
  await expect(event).toContainText('Llanta trasera, 1 pieza, dañada · motivo: «Se cobró a otro cliente»')
})

test('devolver piezas de una venta con tarjeta solo con ratón, en dos partes y con sus errores (CA2, CA3, CA5, CA6, CA11)', async () => {
  const { window, products } = await start()
  await sell(window, [[products.balatas, '2'], [products.llanta, '1'], [products.aceite, '3']], '84512067331')
  await openSale(window, 'F-000001')
  await act(window, 'Devolver piezas')
  await expect(heading(window)).toHaveText('Devolver piezas de la venta F-000001')
  await expect(refund(window)).toHaveText('—')
  await expect(main(window)).toContainText('aunque se pagó con tarjeta. No hagas el reembolso en la terminal.')

  // Nada escrito: lo dice y no guarda.
  await act(window, 'Confirmar devolución')
  await expect(window.getByRole('alert').filter({ hasText: 'al menos una pieza' })).toBeVisible()
  await expect(window.getByRole('alert').filter({ hasText: 'Escribe por qué se regresa.' })).toBeVisible()
  await back(window, 'Balatas delanteras').fill('3')
  await condition(window, 'Balatas delanteras', 'Buena').click()
  await back(window, 'Llanta trasera').fill('1')
  await condition(window, 'Aceite 4T 1 L', 'Dañada').click()
  await reason(window).fill('4111 1111 1111 1111')
  await act(window, 'Confirmar devolución')
  await expect(row(window, 'Balatas delanteras').getByRole('alert')).toHaveText('Solo quedan 2 piezas por devolver.')
  await expect(back(window, 'Balatas delanteras')).toBeFocused()
  await expect(row(window, 'Llanta trasera').getByRole('alert')).toHaveText('Elige si está buena o dañada.')
  await expect(row(window, 'Aceite').getByRole('alert')).toHaveText('Escribe cuánto regresa.')
  await expect(window.getByRole('alert').filter({ hasText: 'parece el de una tarjeta' })).toBeVisible()
  await expect(back(window, 'Balatas delanteras')).toHaveValue('3')
  expect(await seriousA11yViolations(window)).toEqual([])
  expect(await returnsSaved(window)).toBe(0)

  await back(window, 'Balatas delanteras').fill('1')
  await expect(row(window, 'Balatas delanteras').locator('.ret__amount')).toHaveText('$185.00')
  await condition(window, 'Llanta trasera', 'Dañada').click()
  await back(window, 'Aceite 4T 1 L').fill('3')
  await expect(refund(window)).toHaveText('$2,570.50')
  await reason(window).fill('No le quedaron a su moto')
  await actTogether(window, 'Confirmar devolución', 'Confirmar devolución')
  await expect(heading(window)).toHaveText('Devolución de la venta F-000001 guardada')
  await expect(main(window)).toContainText(/Entrega en efectivo\s*\$2,570\.50/)
  await expect(main(window)).toContainText(/Queda cobrado\s*\$185\.00/)
  expect(await returnsSaved(window)).toBe(1)

  // Otra parte: lo ya devuelto no se puede repetir y la venta queda «Devuelta».
  await act(window, 'Ver la venta')
  await expect(heading(window)).toHaveText('Venta buscada')
  await expect(entry(window, 'Venta F-000001').locator('.tag')).toHaveText('Con devolución')
  await expect(entry(window, 'Venta F-000001')).toContainText('1 pza Llanta trasera, dañada')
  await expect(control(window, 'Cancelar venta')).toHaveCount(0)
  await act(window, 'Devolver piezas')
  await expect(row(window, 'Llanta trasera')).toContainText('Ya se devolvió')
  await expect(back(window, 'Llanta trasera')).toHaveCount(0)
  await expect(row(window, 'Balatas delanteras')).toContainText('de 1 pza')
  await back(window, 'Balatas delanteras').fill('1')
  await condition(window, 'Balatas delanteras', 'Buena').click()
  await reason(window).fill('Tampoco')
  await act(window, 'Confirmar devolución')
  await expect(main(window)).toContainText(/Queda cobrado\s*\$0\.00/)
  await act(window, 'Volver a Ventas')
  await expect(entry(window, 'Venta F-000001').locator('.tag')).toHaveText('Devuelta')
  await expect(control(window, 'Devolver piezas')).toHaveCount(0)
  await act(window, 'Ver las de hoy')
  // Lo cobrado con tarjeta no baja: todo salió del efectivo.
  await expect(takings(window)).toHaveText(/Queda en efectivo−\$2,755\.50.*Queda en tarjeta\$2,755\.50Cobrado \$2,755\.50Queda en total\$0\.00/)
  await expect.poll(() => names(window)).toEqual(['Devolución de la venta F-000001', 'Devolución de la venta F-000001', 'Venta F-000001'])
})

test('en ventanas angostas nada se encima en el renglón: pieza, precio, cantidad, estado e importe (K2)', async () => {
  const { window, products } = await start()
  const { app } = launched!
  await sell(window, [[products.llanta, '2'], [products.balatas, '1']])
  await openSale(window, 'F-000001')
  /** Pares de textos o controles que se tocan dentro de un renglón, y lo que se sale de él. */
  const overlaps = () =>
    main(window).locator('.ret__row').evaluateAll((rows) =>
      rows.flatMap((row) => {
        const boxes = [...row.children].flatMap((cell, column) => {
          const found: { column: number; what: string; box: DOMRect }[] = [...cell.querySelectorAll('input:not([type="radio"]), label')].map((el) => ({ column, what: el.tagName, box: el.getBoundingClientRect() }))
          const texts = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
          while (texts.nextNode()) {
            const range = document.createRange()
            range.selectNodeContents(texts.currentNode)
            if (!texts.currentNode.parentElement!.closest('.sr-only')) for (const box of range.getClientRects()) found.push({ column, what: texts.currentNode.textContent ?? '', box })
          }
          return found
        })
        const edge = row.getBoundingClientRect().right + 1
        return [
          ...boxes.filter((b) => b.box.right > edge).map((b) => `se sale: ${b.what}`),
          ...boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => b.column !== a.column && a.box.left < b.box.right && b.box.left < a.box.right && a.box.top < b.box.bottom && b.box.top < a.box.bottom).map((b) => `${a.what} / ${b.what}`))
        ]
      })
    )
  for (const action of ['Devolver piezas', 'Cancelar venta']) {
    await act(window, action)
    if (action === 'Devolver piezas') await back(window, 'Llanta trasera').fill('2')
    // 1266: una pantalla de 1920 con la escala de Windows al 150 %. 1024: lo mínimo de la ventana.
    for (const width of [1366, 1266, 1024]) {
      await app.evaluate(({ BrowserWindow }, width) => BrowserWindow.getAllWindows()[0]?.setContentSize(width, 700), width)
      await expect.poll(() => window.evaluate(() => innerWidth)).toBe(width)
      expect(await overlaps(), `${action} a ${width}`).toEqual([])
    }
    await act(window, 'Volver')
    if (action === 'Devolver piezas') await act(window, 'Descartar')
  }
})

test('si falla al guardar lo escrito sigue ahí, y salir a medias pregunta (CA6)', async () => {
  const { window, products } = await start()
  const { app } = launched!
  await sell(window, [[products.balatas, '2']])
  await openSale(window, 'F-000001')
  await act(window, 'Devolver piezas')
  // Sin escribir nada se sale sin preguntar, al mismo lugar.
  await act(window, 'Volver')
  await expect(window.getByRole('radio', { name: 'Venta F-000001', exact: true })).toBeFocused()
  await act(window, 'Devolver piezas')
  await back(window, 'Balatas delanteras').fill('1')
  await condition(window, 'Balatas delanteras', 'Buena').click()
  await reason(window).fill('No le quedó')
  const dialog = window.getByRole('dialog', { name: '¿Descartar lo que escribiste?' })
  for (const leave of ['Catálogo', 'Salir', 'Volver']) {
    await act(window, leave)
    await expect(dialog).toBeVisible()
    await act(window, 'Seguir capturando')
  }
  await app.evaluate(({ ipcMain }) => {
    const handlers = (ipcMain as unknown as { _invokeHandlers: Map<string, unknown> })._invokeHandlers
    const real = handlers.get('sale:return')
    handlers.set('sale:return', () => Promise.reject(new Error('sin disco')))
    Object.assign(globalThis, { repairReturn: () => handlers.set('sale:return', real) })
  })
  await act(window, 'Confirmar devolución')
  await expect(window.getByRole('alert').filter({ hasText: 'No entregues el dinero todavía' })).toBeVisible()
  await expect(back(window, 'Balatas delanteras')).toHaveValue('1')
  await expect(reason(window)).toHaveValue('No le quedó')
  expect(await returnsSaved(window)).toBe(0)
  await app.evaluate(() => (globalThis as unknown as { repairReturn: () => void }).repairReturn())
  await act(window, 'Confirmar devolución')
  await expect(heading(window)).toHaveText('Devolución de la venta F-000001 guardada')
  expect(await returnsSaved(window)).toBe(1)
  await act(window, 'Catálogo')
  await expect(heading(window)).toHaveText('Catálogo')
})

test('al volver a Ventas la lista es la de ahora, y si no se puede leer no queda la de antes (CA7, R1)', async () => {
  const { window, products } = await start()
  const { app } = launched!
  await sell(window, [[products.balatas, '3']])
  await openSale(window, 'F-000001')
  const returnOne = async () => {
    await act(window, 'Devolver piezas')
    await back(window, 'Balatas delanteras').fill('1')
    await condition(window, 'Balatas delanteras', 'Buena').click()
    await reason(window).fill('No le quedó')
    await act(window, 'Confirmar devolución')
  }
  // Se guarda, pero la respuesta no llega: al volver, la venta ya dice que tiene una devolución.
  await app.evaluate(({ ipcMain }) => {
    const handlers = (ipcMain as unknown as { _invokeHandlers: Map<string, (...args: unknown[]) => unknown> })._invokeHandlers
    const real = handlers.get('sale:return')!
    handlers.set('sale:return', async (...args) => {
      await real(...args)
      handlers.set('sale:return', real)
      throw new Error('sin respuesta')
    })
  })
  await returnOne()
  await expect(window.getByRole('alert').filter({ hasText: 'No entregues el dinero todavía' })).toBeVisible()
  await act(window, 'Volver')
  await act(window, 'Descartar')
  await expect(window.getByRole('radio', { name: 'Venta F-000001', exact: true })).toBeFocused()
  await expect(entry(window, 'Venta F-000001')).toContainText('Con devolución')
  await expect(entry(window, 'Venta F-000001').getByRole('button', { name: 'Cancelar venta' })).toHaveCount(0)
  // Se guarda, pero la lista no se puede leer: se dice, y no se ofrece nada sobre datos viejos.
  await returnOne()
  await expect(heading(window)).toHaveText('Devolución de la venta F-000001 guardada')
  await app.evaluate(({ ipcMain }) => {
    ;(ipcMain as unknown as { _invokeHandlers: Map<string, unknown> })._invokeHandlers.set('sale:list', () => Promise.reject(new Error('sin disco')))
  })
  await act(window, 'Volver a Ventas')
  await expect(heading(window)).toHaveText('Ventas de hoy')
  await expect(heading(window)).toBeFocused()
  await expect(main(window).getByRole('alert').filter({ hasText: /./ })).toBeVisible()
  await expect(main(window).getByRole('radio')).toHaveCount(0)
})

test('una venta de ayer: el dinero se resta hoy; el empleado solo ve lo de sus ventas (CA7, CA8)', async () => {
  const first = await start({ keepData: true })
  const { products } = first
  let { window } = first
  await sell(window, [[products.balatas, '2']])
  await window.evaluate((i) => (globalThis as unknown as { api: Api }).api.createUser(i), { name: EMPLOYEE, role: 'empleado' as const, temporaryPassword: TEMP_PW })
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
  await sell(window, [[products.aceite, '2']])
  await act(window, 'Salir')

  await loginAs(window, ADMIN, ADMIN_PW)
  await openSection(window, 'Ventas de hoy', 'Ventas')
  await window.getByLabel(/^Buscar por folio/).fill('1')
  await act(window, 'Buscar')
  await expect(heading(window)).toHaveText('Venta buscada')
  await main(window).locator('.p__line').click()
  await act(window, 'Devolver piezas')
  await back(window, 'Balatas delanteras').fill('2')
  await condition(window, 'Balatas delanteras', 'Dañada').click()
  await reason(window).fill('Venían gastadas')
  await act(window, 'Confirmar devolución')
  await act(window, 'Volver a Ventas')
  await expect(heading(window)).toHaveText('Venta buscada') // se vuelve a donde se estaba
  await act(window, 'Ver las de hoy')
  await expect.poll(() => names(window)).toEqual(['Devolución de la venta F-000001', 'Venta F-000002'])
  await expect(takings(window)).toHaveText(/Queda en efectivo−\$40\.00Cobrado \$330\.00 · Regresado −\$370\.00/)
  await main(window).locator('.p__line').first().click()
  const today = entry(window, 'Devolución de la venta F-000001')
  await expect(today).toContainText('2 pza Balatas delanteras')
  await expect(today).toContainText('dañada: no volvió a la existencia.')
  await expect(today).toContainText('Motivo: «Venían gastadas»')
  await expect(today).toContainText(/Es de una venta del \d+ de /)
  expect(await seriousA11yViolations(window)).toEqual([])
  await openSale(window, 'F-000002')
  await act(window, 'Devolver piezas')
  await back(window, 'Aceite 4T 1 L').fill('1')
  await condition(window, 'Aceite 4T 1 L', 'Buena').click()
  await reason(window).fill('MotivoReservado')
  await act(window, 'Confirmar devolución')
  await act(window, 'Volver a Ventas')
  // Desde lo regresado se llega a su venta, aunque sea de otro día.
  await main(window).locator('.p__line').filter({ has: window.getByRole('radio', { name: 'Devolución de la venta F-000001' }) }).click()
  await act(window, 'Ver la venta F-000001')
  await expect(heading(window)).toHaveText('Venta buscada')
  await expect(window.getByRole('radio', { name: 'Venta F-000001' })).toBeFocused()
  await act(window, 'Salir')

  await loginAs(window, EMPLOYEE, EMPLOYEE_PW)
  await openSection(window, 'Mis ventas de hoy', 'Ventas')
  await expect.poll(() => names(window)).toEqual(['Venta F-000002'])
  const mine = entry(window, 'Venta F-000002')
  await expect(mine.locator('.tag')).toHaveText('Con devolución')
  await main(window).locator('.p__line').click()
  await expect(mine).toContainText('1 pza Aceite 4T 1 L, buena')
  await expect(mine).toContainText('−$165.00')
  await expect(main(window)).not.toContainText('MotivoReservado')
  await expect(main(window)).not.toContainText(ADMIN)
  await expect(takings(window)).toHaveText(/Efectivo\$330\.00Tarjeta\$0\.00Total cobrado\$330\.00/)
  for (const name of ['Cancelar venta', 'Devolver piezas']) await expect(control(window, name)).toHaveCount(0)
  expect(await seriousA11yViolations(window)).toEqual([])
})
