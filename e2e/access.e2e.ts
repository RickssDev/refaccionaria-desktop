/// <reference lib="dom" />
// Abuso de permisos desde la interfaz y la consola del renderer (spec 002: CA9, CA12; TM2, TM4).
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import type { Api } from '../src/shared/ipc/channels'
import { DAY, setMeta } from './helpers/backup-data'
import { act, control, counted, main, openSection, pieces, seedCatalog, seedMovement, seedSale } from './helpers/catalog-data'
import { createAdmin, launchApp, loginAs, readLog, type LaunchedApp } from './helpers/launch'

const ADMIN = 'Rosa Méndez'
const ADMIN_PW = 'Clave-Rosa-2026'
const EMPLOYEE = 'Luis Ortega'
const EMPLOYEE_PW = 'Clave-Luis-2026'

let launched: LaunchedApp | undefined
test.afterEach(async () => {
  await launched?.close()
  launched = undefined
})

const heading = (window: Page) => window.getByRole('heading', { level: 1 })
/** Lo que un atacante haría desde la consola de DevTools del renderer. */
const fromConsole = (window: Page) =>
  window.evaluate(async () => {
    const api = (globalThis as unknown as { api: Api }).api
    const users = await api.createUser({ name: 'Intruso', role: 'admin', temporaryPassword: 'Intruso-2026' })
    const audit = await api.listAudit({})
    const list = await api.listUsers()
    return [users, audit, list].map((r) => (r.ok ? 'ok' : r.error.code))
  })

test('un empleado no ve ni alcanza Usuarios ni Bitácora; la consola recibe FORBIDDEN y el admin lo ve en la Bitácora (CA9, CA12, TM2)', async () => {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  // Sin sesión: igual de rechazado.
  await act(window, 'Salir')
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  expect(await fromConsole(window)).toEqual(['FORBIDDEN', 'FORBIDDEN', 'FORBIDDEN'])

  await loginAs(window, ADMIN, ADMIN_PW)
  await window.evaluate((pw) => (globalThis as unknown as { api: Api }).api.createUser({ name: 'Luis Ortega', role: 'empleado', temporaryPassword: pw }), 'Temporal-2026')
  await act(window, 'Salir')
  await loginAs(window, EMPLOYEE, 'Temporal-2026')
  await expect(heading(window)).toHaveText('Contraseña nueva')
  expect(await fromConsole(window)).toEqual(['FORBIDDEN', 'FORBIDDEN', 'FORBIDDEN'])
  await window.keyboard.type(EMPLOYEE_PW)
  await window.keyboard.press('Tab')
  await window.keyboard.type(EMPLOYEE_PW)
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Mostrador')

  // Ni enlaces ni su texto.
  await expect(window.getByRole('link', { name: /Usuarios/ })).toHaveCount(0)
  await expect(window.getByRole('link', { name: /Bitácora/ })).toHaveCount(0)
  await expect(window.getByRole('banner').getByText(/Usuarios|Bitácora/)).toHaveCount(0)
  await window.keyboard.press('Alt+u')
  await window.keyboard.press('Alt+b')
  await expect(heading(window)).toHaveText('Mostrador')
  expect(await fromConsole(window)).toEqual(['FORBIDDEN', 'FORBIDDEN', 'FORBIDDEN'])

  await act(window, 'Salir')
  await loginAs(window, ADMIN, ADMIN_PW)
  await act(window, 'Bitácora')
  await expect(heading(window)).toHaveText('Bitácora')
  const denied = window.getByRole('main').getByRole('listitem').filter({ hasText: 'Acceso denegado' })
  await expect(denied.filter({ hasText: EMPLOYEE }).first()).toBeVisible()
  await expect(denied.filter({ hasText: 'sin sesión' }).first()).toBeVisible()
  expect(await denied.count()).toBe(9)
})

test('un empleado consulta el catálogo pero no puede cambiarlo: ni acciones, ni atajos, ni consola (003 CA12; 004 CA11; TM1)', async () => {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  const { products, models } = await seedCatalog(window)
  const ids = { product: products.bujia, model: models.trx }
  await seedMovement(window, products.aceite, counted('12'))
  await seedMovement(window, products.junta, counted('0'))
  await window.evaluate(async ({ product, password }) => {
    const { api } = globalThis as unknown as { api: Api }
    await api.setProductActive({ productId: product, active: false })
    await api.createUser({ name: 'Luis Ortega', role: 'empleado', temporaryPassword: password })
  }, { product: ids.product, password: 'Temporal-2026' })
  await act(window, 'Salir')
  // Sin sesión tampoco se consulta.
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  expect(await window.evaluate(async () => ((await (globalThis as unknown as { api: Api }).api.searchProducts({})).ok))).toBe(false)
  await loginAs(window, EMPLOYEE, 'Temporal-2026')
  await expect(heading(window)).toHaveText('Contraseña nueva')
  await window.keyboard.type(EMPLOYEE_PW)
  await window.keyboard.press('Tab')
  await window.keyboard.type(EMPLOYEE_PW)
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Mostrador')
  await openSection(window, 'Catálogo')
  await expect(pieces(window)).toHaveCount(4)

  // Ve precio, costo y ficha, pero ninguna acción de administrador existe en el DOM.
  await window.keyboard.press('ArrowDown')
  const noActions = async () => {
    await expect(main(window).getByRole('button', { name: /Agregar(?! a la nota)|Editar|Duplicar|Desactivar|Reactivar|inactivos|Motos y categorías|Entrada|Ajuste/ })).toHaveCount(0)
  }
  const noShortcuts = async (title: string) => {
    for (const key of ['Control+n', 'Alt+e', 'Control+d', 'Alt+d', 'Alt+r', 'Alt+i', 'Alt+m', 'F7', 'F8']) await window.keyboard.press(key)
    await expect(window.getByRole('dialog')).toHaveCount(0)
    await expect(heading(window)).toHaveText(title)
  }
  await noActions()
  await expect(main(window)).toContainText('12 piezas')
  await expect(main(window)).toContainText('Agotado')
  await expect(main(window)).not.toContainText('Último movimiento')
  await noShortcuts('Catálogo')
  // «Por surtir» sí es suyo.
  await act(window, /^Ver (por surtir|todo)/)
  await expect(heading(window)).toHaveText('Por surtir')
  await expect(pieces(window)).toHaveCount(1)
  await act(window, /^Ver (por surtir|todo)/)
  await expect(pieces(window)).toHaveCount(4)
  await window.keyboard.press('ArrowDown')
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Aceite 4T 1 L')
  await noActions()
  await noShortcuts('Aceite 4T 1 L')
  await expect(main(window)).toContainText('12 piezas')
  await expect(window.getByRole('heading', { name: 'Movimientos' })).toHaveCount(0)

  // La ficha dice lo mismo que al administrador, costo incluido (003 CA4).
  await act(window, 'Volver')
  await expect(heading(window)).toHaveText('Catálogo')
  await window.getByRole('radio', { name: 'Llanta trasera', exact: true }).focus()
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Llanta trasera')
  for (const text of ['0007', 'LT-9018', 'Pirelli', 'Llantas', '90/90-18', 'C-1', 'Lleva cámara.', '$1,890.50', '$610.00', 'Italika DT150', '2018–2023', 'Italika FT150', '2019–2024', 'Vento Workman 150', 'todos los años'])
    await expect(main(window)).toContainText(text)
  await noActions()

  const attempts = await window.evaluate(async ({ product, model }) => {
    const { api } = globalThis as unknown as { api: Api }
    const input = { code: '9999', name: 'Intruso', categoryId: '' as const, partNumber: '', brand: '', size: '', location: '', notes: '', price: '1', cost: '', unit: 'pieza' as const, minimum: '', universal: false, fitments: [] }
    const results = [
      await api.searchInactiveProducts({}),
      await api.getNextCode(),
      await api.createProduct({ product: input, accepted: true }),
      await api.updateProduct({ productId: product, product: input, accepted: true }),
      await api.setProductActive({ productId: product, active: true }),
      await api.saveModel({ kind: 'moto', make: 'X', name: 'Y' }),
      await api.deleteModel({ modelId: model }),
      await api.saveCategory({ name: 'X' }),
      await api.deleteCategory({ categoryId: model }),
      await api.saveMovement({ id: crypto.randomUUID(), productId: product, accepted: true, movement: { kind: 'conteo', quantity: '1', note: '' } }),
      await api.getStockHistory({ productId: product })
    ].map((r) => (r.ok ? 'ok' : r.error.code))
    const inactive = await api.getProduct({ productId: product })
    return { results, inactive: inactive.ok ? inactive.data.status : inactive.error.code }
  }, ids)
  expect(attempts).toEqual({ results: Array(11).fill('FORBIDDEN'), inactive: 'not-found' })

  await act(window, 'Salir')
  await loginAs(window, ADMIN, ADMIN_PW)
  await act(window, 'Bitácora')
  await expect(heading(window)).toHaveText('Bitácora')
  const denied = main(window).getByRole('listitem').filter({ hasText: 'Acceso denegado' }).filter({ hasText: EMPLOYEE })
  await expect(denied).toHaveCount(12)
  for (const channel of ['catalog:create-product', 'catalog:update-product', 'catalog:search-inactive', 'catalog:get', 'stock:save-movement', 'stock:history']) await expect(denied.filter({ hasText: channel })).toHaveCount(1)
})

test('un empleado no cobra a otro precio ni ve ventas ajenas, tampoco por la consola; sin sesión no se vende (008 CA10, CA11, TM1)', async () => {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  const { products } = await seedCatalog(window)
  await seedMovement(window, products.balatas, counted('12'))
  await seedSale(window, products.balatas)
  await window.evaluate((pw) => (globalThis as unknown as { api: Api }).api.createUser({ name: 'Luis Ortega', role: 'empleado', temporaryPassword: pw }), 'Temporal-2026')
  await act(window, 'Salir')
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  const attempts = () =>
    window.evaluate(async (productId) => {
      const { api } = globalThis as unknown as { api: Api }
      const sale = { id: crypto.randomUUID(), lines: [{ productId, quantity: '1', seenPriceCents: 18_500 }], payment: { method: 'efectivo' as const, received: '185' } }
      const cheap = { ...sale, lines: [{ ...sale.lines[0]!, priceCents: 100 }] }
      const code = (r: { ok: true } | { ok: false; error: { code: string } }) => (r.ok ? 'ok' : r.error.code)
      return {
        discounted: code(await api.completeDiscountedSale(cheap)),
        // Un precio propio por el canal de todos: el campo no existe ahí.
        smuggled: code(await api.completeSale(cheap)),
        cancel: code(await api.returnSale({ kind: 'cancelacion', id: crypto.randomUUID(), folio: 1, lines: [{ position: 1, condition: 'buena' }], reason: 'Cobro equivocado' })),
        back: code(await api.returnSale({ kind: 'devolucion', id: crypto.randomUUID(), folio: 1, lines: [{ position: 1, quantity: '1', condition: 'danada' }], reason: 'No le quedó' })),
        list: code(await api.listSales({})),
        search: code(await api.listSales({ search: 'F-000001' })),
        mine: code(await api.getMySales({}))
      }
    }, products.balatas)
  expect(await attempts()).toEqual({ discounted: 'FORBIDDEN', smuggled: 'FORBIDDEN', cancel: 'FORBIDDEN', back: 'FORBIDDEN', list: 'FORBIDDEN', search: 'FORBIDDEN', mine: 'FORBIDDEN' })

  await loginAs(window, EMPLOYEE, 'Temporal-2026')
  await expect(heading(window)).toHaveText('Contraseña nueva')
  await window.keyboard.type(EMPLOYEE_PW)
  await window.keyboard.press('Tab')
  await window.keyboard.type(EMPLOYEE_PW)
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Mostrador')
  expect(await attempts()).toEqual({ discounted: 'FORBIDDEN', smuggled: 'INVALID_INPUT', cancel: 'FORBIDDEN', back: 'FORBIDDEN', list: 'FORBIDDEN', search: 'FORBIDDEN', mine: 'ok' })
  await act(window, 'Agregar Balatas delanteras')
  await expect(main(window)).not.toContainText('Cambiar el precio')
  await act(window, 'Vaciar')
  await window.getByRole('dialog').getByRole('button', { name: 'Vaciar' }).click()
  await openSection(window, 'Mis ventas de hoy', 'Ventas')
  await expect(main(window)).toContainText('No hay ventas este día')
  await act(window, 'Mostrador')
  await act(window, 'Agregar Balatas delanteras')
  await act(window, 'Cobrar')
  await act(window, 'Paga exacto')
  await act(window, 'Confirmar cobro')
  await act(window, 'Ver en Ventas')
  await main(window).locator('.p__line').click()
  await expect(main(window).getByRole('table')).toBeVisible()
  for (const name of ['Cancelar venta', 'Devolver piezas']) await expect(control(window, name)).toHaveCount(0)

  await act(window, 'Salir')
  await loginAs(window, ADMIN, ADMIN_PW)
  await openSection(window, 'Ventas de hoy', 'Ventas')
  // Ninguna devolución llegó a guardarse.
  await expect(main(window).getByRole('radio')).toHaveCount(2)
  await openSection(window, 'Bitácora')
  const denied = main(window).getByRole('listitem').filter({ hasText: 'Acceso denegado' }).filter({ hasText: EMPLOYEE })
  await expect(denied.filter({ hasText: 'sale:complete-discounted' })).toHaveCount(1)
  await expect(denied.filter({ hasText: 'sale:list' })).toHaveCount(2)
  await expect(denied.filter({ hasText: 'sale:return' })).toHaveCount(2)
})

test('un empleado no ve Cuentas ni un importe, tampoco por la consola; sin sesión tampoco (010 CA8, TM1)', async () => {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await window.evaluate((pw) => (globalThis as unknown as { api: Api }).api.createUser({ name: 'Luis Ortega', role: 'empleado', temporaryPassword: pw }), 'Temporal-2026')
  const attempts = () =>
    window.evaluate(async () => {
      const { api } = globalThis as unknown as { api: Api }
      const entry = { kind: 'gasto' as const, category: 'renta', date: '2026-01-01', concept: 'Renta', amount: '4321.09', method: 'efectivo' }
      const id = crypto.randomUUID()
      const day = { from: '2026-01-01', to: '2026-01-01' }
      const results = [
        await api.saveEntry({ id, entry }),
        await api.saveEntry({ id: crypto.randomUUID(), entry: { ...entry, amount: '1' }, replaces: { entryId: id, version: 1 } }),
        await api.getLedger(day),
        await api.listLedger({ ...day, before: { date: '2026-01-02', seq: 1 } }),
        await api.removeEntry({ id: crypto.randomUUID(), entryId: id, version: 2, reason: 'Prueba' })
      ]
      return { codes: results.map((r) => (r.ok ? r.data : r.error.code)), text: JSON.stringify(results) }
    })
  expect((await attempts()).codes[0]).toEqual({ status: 'ok' })
  await act(window, 'Salir')
  await expect(heading(window)).toHaveText('¿Quién atiende?')
  expect((await attempts()).codes).toEqual(Array(5).fill('FORBIDDEN'))
  await loginAs(window, EMPLOYEE, 'Temporal-2026')
  await expect(heading(window)).toHaveText('Contraseña nueva')
  await window.keyboard.type(EMPLOYEE_PW)
  await window.keyboard.press('Tab')
  await window.keyboard.type(EMPLOYEE_PW)
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Mostrador')
  await expect(control(window, 'Cuentas')).toHaveCount(0)
  const denied = await attempts()
  expect(denied.codes).toEqual(Array(5).fill('FORBIDDEN'))
  expect(denied.text).not.toMatch(/4,?321|432109/)
  await act(window, 'Salir')
  await loginAs(window, ADMIN, ADMIN_PW)
  await openSection(window, 'Bitácora')
  const rejected = main(window).getByRole('listitem').filter({ hasText: 'Acceso denegado' }).filter({ hasText: EMPLOYEE })
  for (const [channel, times] of [['ledger:get', 1], ['ledger:list', 1], ['ledger:save', 2], ['ledger:remove', 1]] as const) await expect(rejected.filter({ hasText: channel })).toHaveCount(times)
})

test('un empleado no ve Respaldos ni sus avisos, y la consola recibe FORBIDDEN (005 CA6, CA11, TM1)', async () => {
  launched = await launchApp({ keepData: true })
  const { userDataDir } = launched
  await createAdmin(launched.window, ADMIN, ADMIN_PW)
  await launched.window.evaluate((pw) => (globalThis as unknown as { api: Api }).api.createUser({ name: 'Luis Ortega', role: 'empleado', temporaryPassword: pw }), 'Temporal-2026')
  await launched.close()
  // Copia vencida: el administrador vería el aviso.
  setMeta(userDataDir, 'usb_copy_last', JSON.stringify({ at: Date.now() - 9 * DAY, by: ADMIN }))
  launched = await launchApp({ userDataDir })
  const { window } = launched
  await loginAs(window, EMPLOYEE, 'Temporal-2026')
  await window.keyboard.type(EMPLOYEE_PW)
  await window.keyboard.press('Tab')
  await window.keyboard.type(EMPLOYEE_PW)
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Mostrador')
  await expect(window.getByRole('link', { name: /Respaldos/ })).toHaveCount(0)
  await expect(window.locator('body')).not.toContainText(/respaldo|copia en USB/i)
  await window.keyboard.press('Alt+p')
  await expect(heading(window)).toHaveText('Mostrador')
  const codes = await window.evaluate(async () => {
    const { api } = globalThis as unknown as { api: Api }
    const token = crypto.randomUUID()
    const results = [await api.getBackups(), await api.copyToUsb(), await api.openBackup({ from: 'file' }), await api.restoreBackup({ token, password: 'x' }), await api.discardBackup({ token })]
    const setup = [await api.openBackupOnSetup(), await api.restoreOnSetup({ token, name: 'x', password: 'x' })]
    return { results: results.map((r) => (r.ok ? 'ok' : r.error.code)), setup: setup.map((r) => (r.ok ? r.data.status : r.error.code)) }
  })
  expect(codes).toEqual({ results: Array(5).fill('FORBIDDEN'), setup: ['not-allowed', 'not-allowed'] })

  await act(window, 'Salir')
  await loginAs(window, ADMIN, ADMIN_PW)
  await expect(main(window).getByRole('status').filter({ hasText: 'hace 9 días' })).toBeVisible()
  await act(window, 'Bitácora')
  await expect(heading(window)).toHaveText('Bitácora')
  const denied = main(window).getByRole('listitem').filter({ hasText: 'Acceso denegado' }).filter({ hasText: EMPLOYEE })
  await expect(denied).toHaveCount(7)
  await expect(denied.filter({ hasText: 'ya hay perfiles' })).toHaveCount(2)
})

test('una llamada IPC desde otra webContents de la app se rechaza y queda en el log (TM4, A13)', async () => {
  launched = await launchApp()
  const { app, window, userDataDir } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  // Otra ventana con el mismo preload y la misma página: no es la ventana principal.
  const result = await app.evaluate(async ({ BrowserWindow, app: electronApp }, preloadDir) => {
    const main = BrowserWindow.getAllWindows()[0]!
    const other = new BrowserWindow({
      show: false,
      webPreferences: { preload: preloadDir, contextIsolation: true, sandbox: true, nodeIntegration: false }
    })
    try {
      await other.loadURL(main.webContents.getURL())
      return (await other.webContents.executeJavaScript('window.api.listUsers().then((r) => (r.ok ? "ok" : r.error.code))')) as string
    } finally {
      other.destroy()
      void electronApp
    }
  }, join(process.cwd(), 'out', 'preload', 'index.cjs'))
  expect(result).toBe('FORBIDDEN')
  await expect.poll(() => readLog(userDataDir).filter((e) => e.message === 'ipc.untrusted-sender').length).toBeGreaterThan(0)
  // La ventana principal sigue funcionando con su sesión.
  expect(await window.evaluate(async () => ((await (globalThis as unknown as { api: Api }).api.listUsers()).ok ? 'ok' : 'error'))).toBe('ok')
})
