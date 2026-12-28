/// <reference lib="dom" />
// Colores de la marca sin ratón y con axe (spec 006: CA2–CA5, CA9). El valor de cada color lo
// comprueba test/repo/brand-palette.test.ts; aquí, que cada pieza use el suyo.
import { rmSync } from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'
import type { Api } from '../src/shared/ipc/channels'
import { DAY, setMeta } from './helpers/backup-data'
import { ADMIN, ADMIN_PW, counted, EMPLOYEE, EMPLOYEE_PW, expectPieces, heading, main, openSection, piece, searchBox, seedCatalog, seedMovement, vehicleBox } from './helpers/catalog-data'
import { createAdmin, launchApp, loginAs, readLog, seriousA11yViolations, waitForApp, type LaunchedApp } from './helpers/launch'

let launched: LaunchedApp | undefined
test.afterEach(async () => {
  const dir = launched?.userDataDir
  await launched?.close()
  launched = undefined
  if (dir) rmSync(dir, { recursive: true, force: true })
})

async function open(userDataDir?: string) {
  launched = await launchApp({ userDataDir, keepData: true })
  const { app, window } = launched
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.setContentSize(1366, 768))
  await expect.poll(() => window.evaluate(() => [innerWidth, innerHeight])).toEqual([1366, 768])
  await waitForApp(window)
  return window
}

/** Catálogo con piezas agotadas, por surtir y sin contar, y otros dos perfiles, uno desactivado. */
async function prepared() {
  const window = await open()
  await createAdmin(window, ADMIN, ADMIN_PW)
  const { products } = await seedCatalog(window)
  await seedMovement(window, products.llanta, counted('2'))
  await seedMovement(window, products.junta, counted('0'))
  await window.evaluate(async ({ names, password }) => {
    const { api } = globalThis as unknown as { api: Api }
    for (const name of names) {
      const saved = await api.createUser({ name, role: 'empleado', temporaryPassword: password })
      if (!saved.ok || saved.data.status !== 'ok') throw new Error(`perfil ${name}: ${JSON.stringify(saved)}`)
    }
    const list = await api.listUsers()
    if (!list.ok) throw new Error('sin perfiles')
    await api.setUserActive({ userId: list.data.find((u) => u.name === names[1])!.id, active: false })
  }, { names: [EMPLOYEE, 'Marta Ruiz'], password: EMPLOYEE_PW })
  return window
}

/** Color final de un token, como lo devuelve `getComputedStyle`. */
const token = (window: Page, name: string) =>
  window.evaluate((name) => {
    const probe = document.createElement('i')
    probe.style.color = `var(${name}, rgb(1, 2, 3))`
    document.body.append(probe)
    const { color } = getComputedStyle(probe)
    probe.remove()
    return color
  }, name)

const look = (target: Locator, pseudo?: '::before' | '::after') =>
  target.evaluate((el, pseudo) => {
    const s = getComputedStyle(el, pseudo)
    // Con la pantalla al 125 o 150 %, Chromium ajusta los bordes al píxel: 3 px se leen como 2.67.
    const px = (width: string) => `${Math.round(parseFloat(width))}px`
    return { background: s.backgroundColor, color: s.color, content: s.content, mask: s.maskImage, image: s.backgroundImage, height: s.height, top: s.borderTopColor, left: s.borderLeftColor, leftWidth: px(s.borderLeftWidth), bottom: s.borderBottomColor, bottomWidth: px(s.borderBottomWidth) }
  }, pseudo)
/** Espera a que terminen las transiciones de color. */
const expectLook = (target: Locator, expected: Partial<Awaited<ReturnType<typeof look>>>) => expect.poll(() => look(target)).toMatchObject(expected)

const button = (scope: Page | Locator, name: string | RegExp) => scope.getByRole('button', { name })
const accessible = async (window: Page) => expect(await seriousA11yViolations(window)).toEqual([])

/** Como mucho una acción principal en la zona, y con el rojo de la marca (CA3). */
async function expectPrimary(window: Page, zone: Locator, name: string | RegExp) {
  await expectLook(button(zone, name), { background: await token(window, '--color-primary'), color: await token(window, '--color-on-primary') })
  await expect(zone.locator('.button--primary')).toHaveCount(1)
}
/** Contorno, texto y «×»; nunca relleno (CA3). */
async function expectDanger(window: Page, target: Locator) {
  const danger = await token(window, '--color-danger')
  await expectLook(target, { background: await token(window, '--color-surface'), color: danger, top: danger, left: danger })
  const icon = await look(target, '::before')
  expect(icon).toMatchObject({ content: '""', background: danger })
  expect(icon.mask).toContain('svg')
}
/** Línea amarilla y filete negro (CA4). */
async function expectChosen(window: Page, row: Locator, line: string) {
  await expectLook(row.locator(line), { background: await token(window, '--sol-1') })
  await expectLook(row, { left: await token(window, '--color-text'), leftWidth: '3px' })
}
/** El rojo es solo de la acción principal: ni filetes, ni bordes, ni texto (CA4). */
async function expectNoOtherRed(window: Page) {
  const primary = await token(window, '--color-primary')
  const red = await main(window).evaluate((root, primary) => {
    const shown = (el: Element) => {
      const s = getComputedStyle(el)
      return ['Top', 'Right', 'Bottom', 'Left'].some((side) => s.getPropertyValue(`border-${side.toLowerCase()}-width`) !== '0px' && s.getPropertyValue(`border-${side.toLowerCase()}-color`) === primary) || s.color === primary || s.backgroundColor === primary
    }
    return [...root.querySelectorAll('*')].filter((el) => !el.closest('.button--primary') && shown(el)).map((el) => el.className || el.tagName)
  }, primary)
  expect(red).toEqual([])
}

/** Foco del teclado: a la vista, con su anillo de 3 px y ≥ 3:1 sobre lo que lo rodea (CA9). */
const focusRing = (window: Page) =>
  window.evaluate(() => {
    const el = document.activeElement
    if (!el || el === document.body) return null
    const rgb = (text: string) => (text.match(/[\d.]+/g) ?? []).map(Number)
    const light = (c: number[]) => {
      const [r, g, b] = c.slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
    }
    const s = getComputedStyle(el)
    let around: Element | null = parseFloat(s.outlineOffset) < 0 ? el : el.parentElement
    while (around && rgb(getComputedStyle(around).backgroundColor)[3] === 0) around = around.parentElement
    const [low, high] = [light(rgb(s.outlineColor)), light(rgb(getComputedStyle(around ?? document.body).backgroundColor))].sort((a, b) => a - b)
    const box = el.getBoundingClientRect()
    return {
      name: `${el.tagName} ${el.id || (el.textContent ?? '').trim().slice(0, 30)}`,
      bar: Boolean(el.closest('header')),
      ok: s.outlineStyle === 'solid' && Math.round(parseFloat(s.outlineWidth)) >= 3 && (high! + 0.05) / (low! + 0.05) >= 3 && box.height > 0 && box.top >= 0 && box.bottom <= innerHeight,
      color: s.outlineColor
    }
  })
async function walkWithTab(window: Page) {
  const seen = new Map<string, NonNullable<Awaited<ReturnType<typeof focusRing>>>>()
  for (let i = 0; i < 60; i++) {
    await window.keyboard.press('Tab')
    const at = await focusRing(window)
    if (at && seen.has(at.name)) break
    if (at) seen.set(at.name, at)
  }
  const stops = [...seen.values()]
  expect(stops.filter((s) => !s.ok)).toEqual([])
  expect(stops.filter((s) => s.bar).length).toBeGreaterThan(4)
  expect(stops.filter((s) => !s.bar).length).toBeGreaterThan(1)
  const onBar = await token(window, '--color-focus-on-bar')
  expect(stops.filter((s) => s.bar && s.color !== onBar)).toEqual([])
}

test('barra negra con franjas, acción principal, peligro y renglón elegido (CA2, CA3, CA4)', async () => {
  const window = await prepared()
  const bar = window.getByRole('banner')
  const nav = window.getByRole('navigation', { name: 'Secciones' })

  await openSection(window, 'Alt+u', 'Usuarios')
  await expectLook(bar, { background: await token(window, '--color-bar') })
  const stripes = await look(bar, '::after')
  for (const n of [1, 2, 3, 4]) expect(stripes.image).toContain(await token(window, `--sol-${n}`))
  expect(stripes.height).toBe('8px')
  const links = nav.getByRole('link')
  await expect(links).toHaveCount(4)
  expect(new Set(await links.evaluateAll((all) => all.map((a) => a.getBoundingClientRect().top))).size).toBe(1)
  await expectLook(nav.locator('[aria-current="page"]'), { color: await token(window, '--color-on-bar'), bottom: await token(window, '--sol-2'), bottomWidth: '3px' })
  await expect(nav.locator('[aria-current="page"]')).toContainText('Usuarios')
  await expectLook(links.first(), { color: await token(window, '--color-on-bar-muted'), bottom: 'rgba(0, 0, 0, 0)' })

  // Usuarios
  await expectPrimary(window, main(window), /Crear perfil/)
  await window.getByRole('radio', { name: new RegExp(EMPLOYEE) }).focus()
  await window.keyboard.press('Space')
  await expectChosen(window, window.locator('.r--open'), '.r__line')
  const deactivate = button(main(window), /^Desactivar/)
  await expectDanger(window, deactivate)
  await deactivate.focus()
  await expectDanger(window, deactivate)
  await expect(window.locator('.r--off').getByText('Desactivado')).toBeVisible()
  await expectNoOtherRed(window)
  await accessible(window)

  // Catálogo y ficha
  await openSection(window, 'Alt+t', 'Catálogo')
  await window.keyboard.type('llanta')
  await expectPieces(window, ['Llanta trasera'])
  await window.keyboard.press('ArrowDown')
  await expectChosen(window, window.locator('.p--open'), '.p__line')
  await expectNoOtherRed(window)
  await window.keyboard.press('Enter')
  await expect(heading(window)).toContainText('Llanta trasera')
  await expectPrimary(window, main(window).locator('.end'), /^Editar/)
  await expectDanger(window, button(main(window), /^Desactivar/))
  await expectNoOtherRed(window)
  await accessible(window)
  await window.keyboard.press('Alt+d')
  const dialog = window.getByRole('dialog')
  await expect(button(dialog, /^Desactivar/)).toBeFocused()
  await expectDanger(window, button(dialog, /^Desactivar/))
  await expect(dialog.locator('.button--primary')).toHaveCount(0)
  await accessible(window)
  await window.keyboard.press('Escape')
  await window.keyboard.press('Escape')

  // Alta, con su vista previa
  await expect(heading(window)).toHaveText('Catálogo')
  await window.keyboard.press('Control+n')
  await expect(window.locator('.preview__row')).toBeVisible()
  await expectLook(window.locator('.preview__row'), { left: await token(window, '--color-text'), leftWidth: '3px' })
  await expectPrimary(window, main(window), /Ctrl\+Shift\+G/)
  await expectNoOtherRed(window)
  await window.keyboard.press('Escape')

  // Motos y categorías
  await expect(heading(window)).toHaveText('Catálogo')
  await window.keyboard.press('Alt+m')
  await expect(heading(window)).toHaveText('Motos y categorías')
  await window.getByRole('radio', { name: /TRX 250/ }).focus()
  await window.keyboard.press('Space')
  await expectChosen(window, window.locator('.r--open'), '.r__line')
  await expectDanger(window, button(main(window), /^Eliminar/))
  await expectNoOtherRed(window)
  await window.keyboard.press('Delete')
  await expect(button(dialog, /^Eliminar/)).toBeFocused()
  await expectDanger(window, button(dialog, /^Eliminar/))
  await accessible(window)
  await window.keyboard.press('Escape')
})

test('con el ratón encima, el peligro no se rellena y la principal se oscurece (CA3)', async () => {
  const window = await prepared()
  await openSection(window, 'Alt+u', 'Usuarios')
  await button(main(window), /Crear perfil/).hover()
  await expectLook(button(main(window), /Crear perfil/), { background: await token(window, '--color-primary-strong') })
  await window.getByRole('radio', { name: new RegExp(EMPLOYEE) }).focus()
  await window.keyboard.press('Space')
  await button(main(window), /^Desactivar/).hover()
  await window.waitForTimeout(400) // que termine la transición: aquí se comprueba que no cambia
  await expectDanger(window, button(main(window), /^Desactivar/))
  await openSection(window, 'Alt+t', 'Catálogo')
  await window.keyboard.type('llanta')
  await expectPieces(window, ['Llanta trasera'])
  await window.keyboard.press('ArrowDown')
  await window.keyboard.press('Enter')
  await expect(heading(window)).toContainText('Llanta trasera')
  await window.keyboard.press('Alt+d')
  const confirm = button(window.getByRole('dialog'), /^Desactivar/)
  await confirm.hover()
  await window.waitForTimeout(400)
  await expectDanger(window, confirm)
})

test('entrada, errores, avisos y existencias con ícono y texto (CA3, CA4, CA5)', async () => {
  let window = await prepared()
  const iconOf = async (target: Locator, color: string) => {
    const icon = await look(target, '::before')
    expect(icon).toMatchObject({ content: '""', background: await token(window, color) })
    expect(icon.mask).toContain('svg')
    return icon.mask
  }

  // Existencias
  await openSection(window, 'Alt+t', 'Catálogo')
  const stock = (name: string) => piece(window, name)
  await expectLook(stock('Junta de cabeza').getByText('Agotado', { exact: true }), { color: await token(window, '--color-danger'), background: await token(window, '--color-danger-bg'), top: await token(window, '--color-danger') })
  await expectLook(stock('Llanta trasera').getByText('Por surtir', { exact: true }), { color: await token(window, '--color-text'), background: await token(window, '--sol-2') })
  await expect(stock('Bujía').getByText('Sin contar', { exact: true })).toBeVisible()

  // Error de un campo; vacío no lleva ícono
  await window.keyboard.press('Control+n')
  await expect(window.locator('.preview__row')).toBeVisible()
  const empty = window.locator('.field__error').first()
  expect((await look(empty, '::before')).content).toBe('none')
  await window.keyboard.press('Control+g')
  const fieldError = window.locator('.field__error:not(:empty)').first()
  await expect(fieldError).toBeVisible()
  const bang = await iconOf(fieldError, '--color-danger')
  await accessible(window)
  await window.keyboard.press('Escape')

  // Aviso de error y de confirmación: dibujos distintos
  await expect(heading(window)).toHaveText('Catálogo')
  await window.keyboard.press('Alt+m')
  await expect(heading(window)).toHaveText('Motos y categorías')
  await window.getByRole('radio', { name: /FT150/ }).focus()
  await window.keyboard.press('Space')
  await window.keyboard.press('Delete')
  const error = window.locator('.notice--error')
  await expect(error).toBeVisible()
  await expectLook(error, { background: await token(window, '--color-danger-bg') })
  expect(await iconOf(error, '--color-danger')).toBe(bang)
  await accessible(window)
  await window.getByRole('radio', { name: /TRX 250/ }).focus()
  await window.keyboard.press('Space')
  await window.keyboard.press('Delete')
  await expect(window.getByRole('dialog')).toBeVisible()
  await window.keyboard.press('Enter')
  const success = window.locator('.notice--success')
  await expect(success).toContainText('Se eliminó')
  await expectLook(success, { background: await token(window, '--color-success-bg') })
  expect(await iconOf(success, '--color-success')).not.toBe(bang)
  await accessible(window)

  // Entrada: principal, elegido y perfil en espera
  await window.keyboard.press('Control+q')
  await loginAs(window, EMPLOYEE, 'mala-mala-1')
  await expectChosen(window, window.locator('.r--open'), '.r__line')
  await expectPrimary(window, main(window), /^Entrar/)
  await expect(window.getByRole('alert').filter({ hasText: 'Contraseña incorrecta' })).toBeVisible()
  expect(await iconOf(window.locator('#contrasena-error'), '--color-danger')).toBe(bang)
  await expectNoOtherRed(window)
  await accessible(window)
  for (let i = 2; i <= 5; i++) {
    await window.getByLabel('Contraseña').focus()
    await window.keyboard.press('Control+a')
    await window.keyboard.type(`mala-mala-${i}`)
    await window.keyboard.press('Enter')
    if (i < 5) await expect(window.locator('#contrasena-error')).toHaveText(/incorrecta/)
  }
  await expect(window.getByText(/En espera\s*[45]:\d\d/)).toBeVisible()

  // Copia vencida: advertencia, y Respaldos
  const { userDataDir } = launched!
  await launched!.close()
  setMeta(userDataDir, 'usb_copy_last', JSON.stringify({ at: Date.now() - 9 * DAY, by: ADMIN }))
  window = await open(userDataDir)
  await expect.poll(() => readLog(userDataDir).some((e) => e.message === 'backup.created' && e.context?.kind === 'daily')).toBe(true)
  await loginAs(window, ADMIN, ADMIN_PW)
  const warning = window.locator('.notice--warning')
  await expect(warning).toContainText('hace 9 días')
  await expectLook(warning, { background: await token(window, '--color-warning-bg'), left: await token(window, '--sol-2') })
  expect(await iconOf(warning, '--color-warning')).toBe(bang)
  await accessible(window)
  await openSection(window, 'Alt+p', 'Respaldos')
  await expectPrimary(window, main(window), /Ctrl\+U/)
  await window.getByRole('group', { name: 'Elige un respaldo' }).getByRole('radio').first().focus()
  await window.keyboard.press('Space')
  await expectChosen(window, window.locator('.b--open'), '.b__data')
  expect(await iconOf(window.locator('.usb__due').first(), '--color-warning')).toBe(bang)
  await expectNoOtherRed(window)
  await accessible(window)
})

test('el foco se ve en cada parada, en la barra, la hoja y la lista de motos (CA9)', async () => {
  const window = await prepared()
  await openSection(window, 'Alt+u', 'Usuarios')
  await walkWithTab(window)
  await openSection(window, 'Alt+t', 'Catálogo')
  await expect(searchBox(window)).toBeFocused()
  await walkWithTab(window)

  await openSection(window, 'Alt+t', 'Catálogo')
  await window.keyboard.press('F3')
  await expect(vehicleBox(window)).toBeFocused()
  await window.keyboard.type('i')
  await expect(window.getByRole('option')).not.toHaveCount(0)
  const marked = window.locator('.combo__option[aria-selected="true"]')
  const names = new Set<string>()
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp']) {
    await window.keyboard.press(key)
    await expect(marked).toHaveCount(1)
    names.add((await marked.textContent())!)
    await expect(marked).toBeInViewport({ ratio: 1 })
    await expectLook(marked, { background: await token(window, '--sol-1'), color: await token(window, '--color-text'), left: await token(window, '--color-text'), leftWidth: '3px' })
  }
  expect(names.size).toBeGreaterThan(1)
  await accessible(window)
})

test('las dos fallas al iniciar llevan su ícono (CA5)', async () => {
  const window = await open()
  const { app } = launched!
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('app:get-status')
    ipcMain.handle('app:get-status', () => ({ ok: false, error: { code: 'INTERNAL', operationId: 'op-7f3a9c' } }))
  })
  await window.reload()
  const base = window.getByRole('alert')
  await expect(base).toContainText('No se pudo iniciar Refaccionaria')
  const icon = await look(base, '::before')
  expect(icon).toMatchObject({ content: '""', background: await token(window, '--color-danger') })
  expect(icon.mask).toContain('svg')
  await accessible(window)

  // La base responde, pero no la sesión: la falla de app-shell
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('app:get-status')
    ipcMain.handle('app:get-status', () => ({ ok: true, data: { version: '0.1.0', schemaVersion: 1, state: 'ready' } }))
    ipcMain.removeHandler('auth:get-state')
    ipcMain.handle('auth:get-state', () => ({ ok: false, error: { code: 'INTERNAL', operationId: 'op-7f3a9c' } }))
  })
  await window.reload()
  const title = window.getByRole('heading', { level: 1, name: 'No se pudo iniciar Refaccionaria' })
  await expect(title).toBeVisible()
  const other = await look(title, '::before')
  expect(other.content).toBe('""')
  expect(other.mask).toBe(icon.mask)
  await accessible(window)
})
