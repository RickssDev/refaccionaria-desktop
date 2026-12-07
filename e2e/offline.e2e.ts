/// <reference lib="dom" />
// El código dentro de evaluate() corre en la ventana: necesita los tipos del DOM.
import { expect, test } from '@playwright/test'
import { launchApp, type LaunchedApp } from './helpers/launch'

let launched: LaunchedApp | undefined
test.afterEach(async () => {
  await launched?.close()
  launched = undefined
})

test('no pide nada fuera de la app y carga las fuentes del sistema (CA2, TM3)', async () => {
  launched = await launchApp()
  const { window } = launched
  const external: string[] = []
  window.on('request', (r) => {
    if (!/^(file|devtools|data):/.test(r.url())) external.push(r.url())
  })
  await window.reload()
  await expect(window.getByRole('status')).toHaveText('Base lista · esquema 1')

  const loaded = await window.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', ''))
  })
  expect(loaded).toContain('Atkinson Hyperlegible Next')
  expect(loaded).toContain('Atkinson Hyperlegible Mono')
  expect(external).toEqual([])
})
