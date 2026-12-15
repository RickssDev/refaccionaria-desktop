/// <reference lib="dom" />
// El código dentro de evaluate() corre en la ventana: necesita los tipos del DOM.
import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test, type Page } from '@playwright/test'
import { launchApp, makeUserDataDir, seriousA11yViolations, waitForApp, type LaunchedApp } from './helpers/launch'

let launched: LaunchedApp | undefined
test.afterEach(async () => {
  await launched?.close()
  launched = undefined
})

const sizes = [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 }
]

async function resizeTo(l: LaunchedApp, size: { width: number; height: number }) {
  await l.app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0]?.setContentSize(s.width, s.height), size)
  await expect.poll(() => l.window.evaluate(() => [innerWidth, innerHeight])).toEqual([size.width, size.height])
}

/** Todo el contenido cabe sin desplazamiento y los elementos pedidos están dentro de la ventana (K1). */
async function expectVisibleWithoutScroll(page: Page, texts: (string | RegExp)[]) {
  const overflow = await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight)
  expect(overflow).toBeLessThanOrEqual(0)
  for (const text of texts) await expect(page.getByText(text)).toBeInViewport({ ratio: 1 })
}

// 002 CA1: con la base lista y sin perfiles, la app abre directamente en «Crear administrador»
// (reemplaza la pantalla «Base lista · esquema N» de la 001).
test('con la base lista y sin perfiles abre «Crear administrador» en menos de 5 s (001 CA1, CA3; 002 CA1)', async ({}, testInfo) => {
  const started = Date.now()
  launched = await launchApp()
  const { window, app, userDataDir } = launched
  await expect(window.getByRole('heading', { level: 1, name: 'Crear administrador' })).toBeVisible()
  expect(Date.now() - started).toBeLessThan(5_000)

  await expect(window.getByRole('banner')).toContainText('Refaccionaria')
  expect(await window.locator('h1').count()).toBe(1)
  expect(await window.evaluate(() => document.documentElement.lang)).toBe('es-MX')

  expect(existsSync(join(userDataDir, 'data', 'refaccionaria.sqlite'))).toBe(true)
  const exeDir = dirname(await app.evaluate(() => process.execPath))
  expect(readdirSync(exeDir).filter((f) => f.endsWith('.sqlite'))).toEqual([])

  expect(await seriousA11yViolations(window)).toEqual([])
  for (const size of sizes) {
    await resizeTo(launched, size)
    await expectVisibleWithoutScroll(window, ['Crear administrador', /Crear y entrar/])
    await testInfo.attach(`crear-admin-${size.width}x${size.height}`, { body: await window.screenshot(), contentType: 'image/png' })
  }
})

test('estado "preparando" accesible mientras la base no responde', async ({}, testInfo) => {
  launched = await launchApp()
  const { window, app } = launched
  await waitForApp(window)
  // El main deja de responder app:get-status: la pantalla se queda en "preparando".
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('app:get-status')
    ipcMain.handle('app:get-status', () => new Promise(() => undefined))
  })
  await window.reload()
  await expect(window.getByText('Preparando la información…')).toBeVisible()
  await expect(window.locator('[aria-busy="true"]')).toHaveCount(1)
  expect(await seriousA11yViolations(window)).toEqual([])
  await testInfo.attach('preparando-1366x768', { body: await window.screenshot(), contentType: 'image/png' })
})

for (const { name, handler } of [
  { name: 'responde INTERNAL', handler: 'ok-false' },
  { name: 'la llamada se rechaza', handler: 'reject' }
] as const) {
  test(`si app:get-status ${name} muestra "No se pudo iniciar" con el código y Esc cierra (CA1, CA5)`, async ({}, testInfo) => {
    launched = await launchApp()
    const { window, app } = launched
    await waitForApp(window)
    await app.evaluate(({ ipcMain }, mode) => {
      ipcMain.removeHandler('app:get-status')
      ipcMain.handle('app:get-status', () => {
        if (mode === 'reject') throw new Error('fallo')
        return { ok: false, error: { code: 'INTERNAL', operationId: 'op-7f3a9c' } }
      })
    }, handler)
    await window.reload()
    const alert = window.getByRole('alert')
    await expect(alert).toContainText('No se pudo iniciar Refaccionaria')
    await expect(alert).toContainText('Cierra el programa y vuelve a abrirlo. Si se repite, comunícate con soporte.')
    if (handler === 'ok-false') {
      await expect(alert).toContainText('Código: op-7f3a9c')
      await expect(alert.locator('.mono', { hasText: 'op-7f3a9c' })).toBeVisible()
    }
    await expect(window.getByText('Preparando la información…')).toHaveCount(0)
    const close = window.getByRole('button', { name: /Cerrar Refaccionaria/ })
    await expect(close).toBeFocused()
    await expect(close.locator('kbd')).toHaveText('Esc')
    expect(await seriousA11yViolations(window)).toEqual([])
    await resizeTo(launched, sizes[0]!)
    await expectVisibleWithoutScroll(window, ['No se pudo iniciar Refaccionaria', 'Cerrar Refaccionaria'])
    await testInfo.attach(`fallo-inicio-${handler}-1366x768`, { body: await window.screenshot(), contentType: 'image/png' })

    const closed = app.waitForEvent('close')
    await window.keyboard.press('Escape').catch(() => undefined)
    await closed
  })
}

// Con la base lista la app pasa a las pantallas de la 002; las regiones vivas de la pantalla de
// arranque se comprueban con el estado de error, que sigue en esa pantalla.
test('las regiones vivas existen desde el inicio y solo cambia su contenido (CA1, CA5)', async () => {
  launched = await launchApp()
  const { window, app } = launched
  await waitForApp(window)
  // El main retiene la respuesta de app:get-status hasta que el test la suelte.
  await app.evaluate(({ ipcMain }) => {
    const g = globalThis as unknown as { releaseStatus?: (value: unknown) => void }
    ipcMain.removeHandler('app:get-status')
    ipcMain.handle('app:get-status', () => new Promise((resolve) => (g.releaseStatus = resolve)))
  })
  await window.reload()
  const status = window.locator('[role=status]')
  const alert = window.locator('[role=alert]')
  await expect(status).toHaveText('Preparando la información…')
  await expect(alert).toHaveCount(1)
  await expect(alert).toHaveText('')
  await status.evaluate((el) => el.setAttribute('data-mismo-nodo', 'si'))
  await alert.evaluate((el) => el.setAttribute('data-mismo-nodo', 'si'))

  await app.evaluate(() => {
    const g = globalThis as unknown as { releaseStatus?: (value: unknown) => void }
    g.releaseStatus?.({ ok: true, data: { version: '0.1.0', schemaVersion: 1, state: 'migration-failed' } })
  })
  await expect(alert).toContainText('No se pudo actualizar la información')
  await expect(alert).toHaveAttribute('data-mismo-nodo', 'si')
  await expect(status).toHaveText('')
  await expect(status).toHaveAttribute('data-mismo-nodo', 'si')
  await expect(status).toHaveAttribute('aria-live', 'polite')
  await expect(status).toHaveAttribute('aria-atomic', 'true')
  await expect(status).not.toHaveAttribute('aria-busy', /.*/)
  await expect(window.locator('[role=status] [aria-busy], [role=status][aria-busy]')).toHaveCount(0)
  expect(await seriousA11yViolations(window)).toEqual([])
})

test('si la actualización falla muestra el error, la carpeta de respaldos y Esc cierra (CA5)', async ({}, testInfo) => {
  const userDataDir = makeUserDataDir()
  const first = await launchApp({ userDataDir, keepData: true })
  await waitForApp(first.window)
  await first.close()

  // Simula una migración ya aplicada cuyo contenido cambió.
  const db = new DatabaseSync(join(userDataDir, 'data', 'refaccionaria.sqlite'))
  db.prepare('UPDATE schema_migrations SET checksum = ? WHERE version = 1').run('editada')
  db.close()

  launched = await launchApp({ userDataDir })
  const { window, app } = launched
  const alert = window.getByRole('alert')
  await expect(alert).toContainText('No se pudo actualizar la información')
  await expect(alert).toContainText('Tus datos no se modificaron')
  await expect(alert).toContainText(join(userDataDir, 'backups'))
  const close = window.getByRole('button', { name: /Cerrar Refaccionaria/ })
  await expect(close).toBeFocused()
  await expect(close.locator('kbd')).toHaveText('Esc')
  expect(readdirSync(join(userDataDir, 'backups')).length).toBeGreaterThan(0)
  expect(await seriousA11yViolations(window)).toEqual([])
  for (const size of sizes) {
    await resizeTo(launched, size)
    await expectVisibleWithoutScroll(window, ['No se pudo actualizar la información', 'Cerrar Refaccionaria'])
    await testInfo.attach(`error-${size.width}x${size.height}`, { body: await window.screenshot(), contentType: 'image/png' })
  }

  const closed = app.waitForEvent('close')
  // La app se cierra al pulsar Esc, antes de que Playwright termine de soltar la tecla.
  await window.keyboard.press('Escape').catch(() => undefined)
  await closed
})

test('si además el respaldo no se puede crear, no promete un respaldo (CA5)', async () => {
  const userDataDir = makeUserDataDir()
  const first = await launchApp({ userDataDir, keepData: true })
  await waitForApp(first.window)
  await first.close()

  const db = new DatabaseSync(join(userDataDir, 'data', 'refaccionaria.sqlite'))
  db.prepare('UPDATE schema_migrations SET checksum = ? WHERE version = 1').run('editada')
  db.close()
  // Un archivo llamado `backups` impide crear la carpeta de respaldos.
  rmSync(join(userDataDir, 'backups'), { recursive: true, force: true })
  writeFileSync(join(userDataDir, 'backups'), '')

  launched = await launchApp({ userDataDir })
  const { window } = launched
  const alert = window.getByRole('alert')
  await expect(alert).toContainText('No se pudo actualizar la información')
  await expect(alert).toContainText('No se pudo crear un respaldo. No uses el programa y comunícate con soporte.')
  await expect(alert).not.toContainText('Hay un respaldo en')
  await expect(window.getByRole('button', { name: /Cerrar Refaccionaria/ })).toBeFocused()
  expect(await seriousA11yViolations(window)).toEqual([])
})
