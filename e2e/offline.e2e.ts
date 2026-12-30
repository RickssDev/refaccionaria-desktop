/// <reference lib="dom" />
// El código dentro de evaluate() corre en la ventana: necesita los tipos del DOM.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { pickNext } from './helpers/backup-data'
import { act, openSection, pieces, seedCatalog } from './helpers/catalog-data'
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
  await act(window, 'Salir')
  await loginAs(window, 'Rosa Méndez', 'Clave-Rosa-2026')
  await expect(window.getByRole('heading', { level: 1, name: 'Mostrador' })).toBeVisible()
  await openSection(window, 'Catálogo')
  await seedCatalog(window)
  await window.keyboard.type('llanta')
  await expect(pieces(window)).toHaveCount(1)
  await window.keyboard.press('ArrowDown')
  await expect(window.getByRole('radio', { name: 'Llanta trasera' })).toBeFocused()
  await window.keyboard.press('Enter')
  await expect(window.getByRole('heading', { level: 1, name: 'Llanta trasera' })).toBeVisible()
  await act(window, 'Ajuste')
  await expect(window.getByLabel(/^Cuántas hay/)).toBeFocused()
  await window.keyboard.type('3')
  await act(window, 'Guardar ajuste')
  await expect(window.getByRole('status').filter({ hasText: 'Hay 3 piezas' })).toBeVisible()
  // Una venta de principio a fin (008).
  await openSection(window, 'Mostrador')
  await act(window, 'Agregar Llanta trasera')
  await act(window, 'Cobrar')
  await act(window, 'Paga exacto')
  await act(window, 'Confirmar cobro')
  await expect(window.getByRole('heading', { level: 1, name: 'Venta F-000001 guardada' })).toBeVisible()
  await act(window, 'Ver en Ventas')
  await expect(window.getByRole('radio', { name: 'Venta F-000001' })).toBeVisible()
  // Y su cancelación (009).
  await window.getByRole('radio', { name: 'Venta F-000001' }).focus()
  await act(window, 'Cancelar venta')
  await window.getByLabel('Motivo').fill('Cobro equivocado')
  await act(window, 'Cancelar la venta')
  await expect(window.getByRole('heading', { level: 1, name: 'Venta F-000001 cancelada' })).toBeVisible()
  // Un gasto en las cuentas (010).
  await openSection(window, 'Cuentas de este mes', 'Cuentas')
  await act(window, 'Anotar gasto')
  await window.getByLabel('Importe').fill('100')
  await window.getByLabel('Tipo').selectOption('Renta')
  await window.getByLabel('Concepto').fill('Renta')
  await window.getByRole('radio', { name: 'Efectivo' }).check()
  await act(window, 'Guardar gasto')
  await expect(window.getByRole('radio', { name: 'Gasto: Renta, $100.00' })).toBeVisible()
  await act(window, 'Usuarios')
  await expect(window.getByRole('heading', { level: 1, name: 'Usuarios' })).toBeVisible()
  const usb = mkdtempSync(join(tmpdir(), 'refaccionaria-usb-'))
  try {
    await pickNext(launched.app, usb)
    await act(window, 'Respaldos')
    await expect(window.getByRole('heading', { level: 1, name: 'Respaldos' })).toBeVisible()
    await act(window, 'Copiar a USB')
    await expect(window.getByRole('status').filter({ hasText: 'Copia guardada' })).toBeVisible()
  } finally {
    rmSync(usb, { recursive: true, force: true })
  }
  await act(window, 'Bitácora')
  await expect(window.getByRole('heading', { level: 1, name: 'Bitácora' })).toBeVisible()

  const loaded = await window.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', ''))
  })
  expect(loaded).toContain('Atkinson Hyperlegible Next')
  expect(loaded).toContain('Atkinson Hyperlegible Mono')
  expect(external).toEqual([])
})
