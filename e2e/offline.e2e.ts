/// <reference lib="dom" />
// El código dentro de evaluate() corre en la ventana: necesita los tipos del DOM.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { pickNext } from './helpers/backup-data'
import { pieces, seedCatalog } from './helpers/catalog-data'
import { createAdmin, launchApp, loginAs, type LaunchedApp } from './helpers/launch'

let launched: LaunchedApp | undefined
test.afterEach(async () => {
  await launched?.close()
  launched = undefined
})

test('crear admin, salir, entrar, consultar el catálogo, copiar un respaldo y abrir Usuarios sin ninguna petición fuera de la app; carga las fuentes del sistema (001 CA2, TM3; P12)', async () => {
  launched = await launchApp()
  const { window } = launched
  const external: string[] = []
  window.on('request', (r) => {
    if (!/^(file|devtools|data):/.test(r.url())) external.push(r.url())
  })
  await window.reload()
  await createAdmin(window, 'Rosa Méndez', 'Clave-Rosa-2026')
  await window.keyboard.press('Control+q')
  await loginAs(window, 'Rosa Méndez', 'Clave-Rosa-2026')
  await expect(window.getByRole('heading', { level: 1, name: 'Catálogo' })).toBeVisible()
  await seedCatalog(window)
  await window.keyboard.type('llanta')
  await expect(pieces(window)).toHaveCount(1)
  await window.keyboard.press('ArrowDown')
  await expect(window.getByRole('radio', { name: 'Llanta trasera' })).toBeFocused()
  await window.keyboard.press('Enter')
  await expect(window.getByRole('heading', { level: 1, name: 'Llanta trasera' })).toBeVisible()
  await window.keyboard.press('F8')
  await expect(window.getByLabel(/^Cuántas hay/)).toBeFocused()
  await window.keyboard.type('3')
  await window.keyboard.press('Control+g')
  await expect(window.getByRole('status').filter({ hasText: 'Hay 3 piezas' })).toBeVisible()
  await window.keyboard.press('Alt+u')
  await expect(window.getByRole('heading', { level: 1, name: 'Usuarios' })).toBeVisible()
  const usb = mkdtempSync(join(tmpdir(), 'refaccionaria-usb-'))
  try {
    await pickNext(launched.app, usb)
    await window.keyboard.press('Alt+p')
    await expect(window.getByRole('heading', { level: 1, name: 'Respaldos' })).toBeVisible()
    await window.keyboard.press('Control+u')
    await expect(window.getByRole('status').filter({ hasText: 'Copia guardada' })).toBeVisible()
  } finally {
    rmSync(usb, { recursive: true, force: true })
  }
  await window.keyboard.press('Alt+b')
  await expect(window.getByRole('heading', { level: 1, name: 'Bitácora' })).toBeVisible()

  const loaded = await window.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', ''))
  })
  expect(loaded).toContain('Atkinson Hyperlegible Next')
  expect(loaded).toContain('Atkinson Hyperlegible Mono')
  expect(external).toEqual([])
})
