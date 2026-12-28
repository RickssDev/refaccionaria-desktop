/// <reference lib="dom" />
// Alta, edición y duplicado sin ratón (spec 003: CA5–CA9, CA13, CA14; TM3).
import { expect, test, type Page } from '@playwright/test'
import { act, actTogether, ADMIN, ADMIN_PW, control, counted, heading, main, openSection, piece, pieces, searchBox, seedCatalog, seedMovement } from './helpers/catalog-data'
import type { Api } from '../src/shared/ipc/channels'
import { createAdmin, launchApp, seriousA11yViolations, type LaunchedApp } from './helpers/launch'

let launched: LaunchedApp | undefined
test.afterEach(async () => {
  await launched?.close()
  launched = undefined
})

async function start() {
  launched = await launchApp()
  const { window } = launched
  await createAdmin(window, ADMIN, ADMIN_PW)
  await seedCatalog(window)
  await openSection(window, 'Usuarios')
  await openSection(window, 'Catálogo')
  await expect(pieces(window)).toHaveCount(5)
  return window
}
const field = (window: Page, label: RegExp) => main(window).getByLabel(label)
/** Escribe en un campo con el teclado, sustituyendo lo que haya. */
async function fill(window: Page, label: RegExp, text: string) {
  await field(window, label).focus()
  await window.keyboard.press('Control+a')
  await window.keyboard.type(text)
}
async function openNew(window: Page) {
  await act(window, 'Agregar producto')
  await expect(heading(window)).toHaveText('Producto nuevo')
  await expect(field(window, /^Nombre/)).toBeFocused()
  await expect(field(window, /^Código/)).toHaveValue('0034')
}
/** Nombre → Categoría → Código → Precio, en ese orden de Tab. */
async function fillRequired(window: Page, name: string, price: string) {
  await field(window, /^Nombre/).focus()
  await window.keyboard.press('Control+a')
  await window.keyboard.type(name)
  await window.keyboard.press('Tab')
  await expect(field(window, /^Categoría/)).toBeFocused()
  await window.keyboard.type('Bal')
  await window.keyboard.press('Tab')
  await expect(field(window, /^Código/)).toBeFocused()
  await window.keyboard.press('Tab')
  await expect(field(window, /^Precio/)).toBeFocused()
  await window.keyboard.press('Control+a')
  await window.keyboard.type(price)
}
async function addFitment(window: Page, model: string, from = '', to = '') {
  await field(window, /^Otro modelo/).focus()
  await window.keyboard.type(model)
  await window.keyboard.press('Enter')
  await expect(field(window, /^Desde/)).toBeFocused()
  await window.keyboard.type(from)
  await window.keyboard.press('Tab')
  await window.keyboard.type(to)
  await window.keyboard.press('Enter')
}
/** Da de alta un modelo que falta, desde la captura. */
const openModel = (window: Page) => act(window, 'Agregar modelo')
const discard = (window: Page) => window.getByRole('dialog', { name: '¿Descartar lo que escribiste?' })
const event = (window: Page, title: string) => main(window).getByRole('listitem').filter({ hasText: title })

test('errores junto a su campo, avisos que se aceptan y guardar (CA5, CA7)', async () => {
  const window = await start()
  await openNew(window)
  for (const name of ['Guardar', 'Guardar y capturar otro', 'Cancelar', 'Agregar']) await expect(control(window, name)).toBeVisible()
  expect(await seriousA11yViolations(window)).toEqual([])

  await act(window, 'Guardar')
  await expect(field(window, /^Nombre/)).toBeFocused()
  for (const [label, text] of [
    [/^Nombre/, 'Escribe el nombre.'],
    [/^Categoría/, 'Elige una categoría.'],
    [/^Precio/, 'Escribe el precio.']
  ] as const) {
    await expect(field(window, label)).toHaveAttribute('aria-invalid', 'true')
    await expect(field(window, label)).toHaveAccessibleDescription(new RegExp(text))
    await expect(window.getByRole('alert').filter({ hasText: text })).toBeVisible()
  }
  expect(await seriousA11yViolations(window)).toEqual([])

  // Más de 1,000 caracteres pegados: error en su campo y nada se pierde.
  const long = 'nota '.repeat(250)
  await field(window, /^Notas/).focus()
  await window.keyboard.insertText(long)
  await fillRequired(window, 'Balata trasera', '12,50')
  await act(window, 'Guardar')
  await expect(window.getByRole('alert').filter({ hasText: 'Usa punto para los centavos: 12.50.' })).toBeVisible()
  await expect(window.getByRole('alert').filter({ hasText: 'Usa como máximo 300 caracteres.' })).toBeVisible()
  await expect(field(window, /^Notas/)).toHaveValue(long)
  await expect(field(window, /^Nombre/)).toHaveValue('Balata trasera')

  // Código repetido, con otra escritura: dice qué producto lo tiene.
  await fill(window, /^Notas/, '')
  await window.keyboard.press('Delete')
  await fill(window, /^Precio/, '160')
  await fill(window, /^Código/, '00-07')
  await act(window, 'Guardar')
  await expect(window.getByRole('alert').filter({ hasText: 'Ese código ya lo tiene 0007 · Llanta trasera.' })).toBeVisible()
  await expect(field(window, /^Código/)).toBeFocused()

  // Avisos: no guardan hasta aceptarlos con un segundo Guardar sin cambios.
  await fill(window, /^Código/, '0034')
  await fill(window, /^Nº de parte/, 'bd ft150')
  await fill(window, /^Costo/, '200')
  await act(window, 'Guardar')
  await expect(main(window)).toContainText('Ya lo tiene 0003 · Balatas delanteras.')
  await expect(main(window)).toContainText('El precio es menor que el costo.')
  await expect(heading(window)).toHaveText('Producto nuevo')
  await act(window, 'Guardar')
  await expect(heading(window)).toHaveText('Balata trasera')
  await expect(window.getByRole('status').filter({ hasText: 'Producto guardado' })).toBeVisible()
  await act(window, 'Volver')
  await expect(pieces(window)).toHaveCount(6)
  await expect(window.getByRole('radio', { name: 'Balata trasera', exact: true })).toBeFocused()
})

test('compatibilidades, modelo nuevo sin perder lo escrito, universal con confirmación y capturar otro (CA5, CA8, CA9)', async () => {
  const window = await start()
  await openNew(window)
  await fillRequired(window, 'Balata de tambor', '95')
  await addFitment(window, 'ft150', '2024', '2019')
  await expect(window.getByRole('alert').filter({ hasText: 'El año final no puede ser menor que el inicial.' })).toBeVisible()
  await fill(window, /^Hasta/, '2025')
  await window.keyboard.press('Enter')
  const fitments = window.getByRole('list', { name: 'Modelos a los que le queda' }).getByRole('listitem')
  await expect(fitments).toHaveCount(1)
  await expect(fitments.first()).toContainText('Italika FT150')
  await expect(fitments.first()).toContainText('2024–2025')
  await expect(field(window, /^Otro modelo/)).toBeFocused()
  await addFitment(window, 'ft150', '2025')
  await expect(window.getByRole('alert').filter({ hasText: 'Esos años se enciman con otros del mismo modelo.' })).toBeVisible()
  await fill(window, /^Desde/, '2026')
  await window.keyboard.press('Enter')
  await expect(fitments).toHaveCount(2)
  await expect(fitments.nth(1)).toContainText('2026 en adelante')

  // Modelo que no está: se da de alta aquí mismo y queda elegido.
  await openModel(window)
  const dialog = window.getByRole('dialog', { name: 'Moto o cuatrimoto nueva' })
  await expect(dialog.getByLabel(/^Marca/)).toBeFocused()
  expect(await seriousA11yViolations(window)).toEqual([])
  await window.keyboard.type('Honda')
  await window.keyboard.press('Tab')
  await window.keyboard.type('Cargo 150')
  await window.keyboard.press('Enter')
  await expect(dialog).toHaveCount(0)
  await expect(field(window, /^Otro modelo/)).toHaveValue('Honda Cargo 150')
  await expect(field(window, /^Desde/)).toBeFocused()
  await window.keyboard.press('Enter')
  await expect(fitments).toHaveCount(3)
  await expect(window.getByRole('listitem').filter({ hasText: 'Honda Cargo 150' })).toContainText('todos los años')
  await expect(field(window, /^Nombre/)).toHaveValue('Balata de tambor')
  await expect(field(window, /^Precio/)).toHaveValue('95')

  // «Quitar» saca el renglón y el foco no se pierde.
  await window.getByRole('button', { name: /Quitar Honda Cargo 150/ }).focus()
  await window.keyboard.press('Enter')
  await expect(fitments).toHaveCount(2)
  await expect(window.getByRole('button', { name: /Quitar Italika FT150/ }).last()).toBeFocused()
  expect(await seriousA11yViolations(window)).toEqual([])

  // Universal con modelos pide confirmar: cancelar no quita nada.
  const universal = window.getByRole('radio', { name: 'Universal' })
  await window.getByRole('radio', { name: 'Modelos de la lista' }).focus()
  await window.keyboard.press('ArrowRight')
  const confirm = window.getByRole('dialog', { name: '¿Marcar como universal?' })
  await expect(confirm).toContainText('Se quitarán sus 2 compatibilidades.')
  await window.keyboard.press('Escape')
  await expect(universal).not.toBeChecked()
  await expect(fitments).toHaveCount(2)
  await window.getByRole('radio', { name: 'Modelos de la lista' }).focus()
  await window.keyboard.press('ArrowRight')
  await window.keyboard.press('Enter')
  await expect(universal).toBeChecked()
  await expect(universal).toBeFocused()
  await expect(fitments).toHaveCount(0)

  // Guardar y capturar otro: anuncia lo guardado y deja una captura limpia.
  await act(window, 'Guardar y capturar otro')
  await expect(window.getByRole('status').filter({ hasText: 'Guardado: 0034 · Balata de tambor' })).toBeVisible()
  await expect(field(window, /^Nombre/)).toHaveValue('')
  await expect(field(window, /^Nombre/)).toBeFocused()
  await expect(field(window, /^Código/)).toHaveValue('0035')
  await expect(window.getByRole('radio', { name: 'Modelos de la lista' })).toBeChecked()
  await act(window, 'Cancelar')
  await expect(heading(window)).toHaveText('Catálogo')
  await expect(pieces(window)).toHaveCount(6)
  await expect(piece(window, 'Balata de tambor')).toContainText('Universal')
})

test('una moto escrita sin confirmar no se pierde: guardar la señala y salir pregunta; borrarla basta (CA5, CA8)', async () => {
  const window = await start()
  const model = field(window, /^Otro modelo/)
  const missing = window.getByRole('alert').filter({ hasText: 'Falta agregarla: usa «Agregar», o borra lo escrito.' })
  const fitments = window.getByRole('list', { name: 'Modelos a los que le queda' }).getByRole('listitem')
  await openNew(window)
  await model.focus()
  await window.keyboard.type('ft150')
  await expect(window.getByRole('status').filter({ hasText: '1 moto coincide' })).toHaveCount(1)
  // Es lo único escrito y aun así salir pregunta.
  await act(window, 'Catálogo')
  await expect(discard(window)).toBeVisible()
  await window.keyboard.press('Escape')
  await expect(model).toHaveValue('ft150')

  await fillRequired(window, 'Balata de tambor', '95')
  // Sigue escrita al pasar a otros campos.
  await expect(model).toHaveValue('ft150')
  await act(window, 'Guardar')
  await expect(missing).toBeVisible()
  await expect(model).toBeFocused()
  await expect(heading(window)).toHaveText('Producto nuevo')
  await window.keyboard.press('Enter')
  await expect(field(window, /^Desde/)).toBeFocused()
  await expect(missing).toHaveCount(0)
  await window.keyboard.press('Enter')
  await expect(fitments).toHaveCount(1)
  await expect(window.getByRole('status').filter({ hasText: 'Agregada: Italika FT150 todos los años.' })).toHaveCount(1)
  await window.getByRole('button', { name: /Quitar Italika FT150/ }).focus()
  await window.keyboard.press('Enter')
  await expect(window.getByRole('status').filter({ hasText: 'Quitada: Italika FT150 todos los años.' })).toHaveCount(1)
  await expect(model).toBeFocused()

  // Elegida y sin agregar: borrar el texto la quita, con el aviso, sin pulsar Enter.
  await window.keyboard.type('dt150')
  await window.keyboard.press('Enter')
  await act(window, 'Guardar')
  await expect(missing).toBeVisible()
  await window.keyboard.press('Control+a')
  await window.keyboard.press('Delete')
  await expect(missing).toHaveCount(0)
  await window.keyboard.press('Tab')
  await expect(model).toHaveValue('')
  await act(window, 'Guardar')
  await expect(heading(window)).toHaveText('Balata de tambor')
  await expect(main(window)).toContainText('Compatibilidad sin registrar')
})

test('duplicar copia todo menos código y nº de parte, y no guarda hasta confirmar (CA6)', async () => {
  const window = await start()
  await window.keyboard.type('llanta')
  await expect(pieces(window)).toHaveCount(1)
  await window.keyboard.press('ArrowDown')
  await act(window, 'Duplicar')
  await expect(heading(window)).toHaveText('Producto nuevo')
  await expect(field(window, /^Nombre/)).toHaveValue('Llanta trasera')
  await expect(field(window, /^Código/)).toHaveValue('0034')
  await expect(field(window, /^Nº de parte/)).toHaveValue('')
  await expect(field(window, /^Precio/)).toHaveValue('1,890.50')
  await expect(window.getByRole('list', { name: 'Modelos a los que le queda' }).getByRole('listitem')).toHaveCount(3)
  await act(window, 'Cancelar')
  await expect(heading(window)).toHaveText('Catálogo')
  await expect(pieces(window)).toHaveCount(1)
  await window.getByRole('radio', { name: 'Llanta trasera', exact: true }).focus()
  await act(window, 'Duplicar')
  await expect(field(window, /^Nombre/)).toHaveValue('Llanta trasera')
  await fill(window, /^Nombre/, 'Llanta trasera reforzada')
  await act(window, 'Guardar')
  await expect(heading(window)).toHaveText('Llanta trasera reforzada')
  await act(window, 'Volver')
  await expect(pieces(window)).toHaveCount(2)
})

test('salir con cambios pregunta siempre; seguir conserva todo y descartar sale; sin cambios no pregunta (CA5)', async () => {
  const window = await start()
  await openNew(window)
  await act(window, 'Catálogo')
  await expect(heading(window)).toHaveText('Catálogo')
  await expect(searchBox(window)).toBeFocused()

  await openNew(window)
  await window.keyboard.type('Balata a medias')
  for (const name of ['Cancelar', 'Catálogo', 'Mi contraseña', 'Usuarios', 'Bitácora', 'Salir']) {
    await act(window, name)
    await expect(discard(window), name).toBeVisible()
    await window.keyboard.press('Escape')
    await expect(discard(window)).toHaveCount(0)
    await expect(field(window, /^Nombre/)).toHaveValue('Balata a medias')
    await expect(control(window, name)).toBeFocused()
  }
  await window.getByRole('link', { name: /Usuarios/ }).click()
  await expect(discard(window)).toBeVisible()
  expect(await seriousA11yViolations(window)).toEqual([])
  await discard(window).getByRole('button', { name: /Descartar/ }).focus()
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Usuarios')

  await openSection(window, 'Catálogo')
  await expect(pieces(window)).toHaveCount(5)
  await openNew(window)
  await window.keyboard.type('Otra')
  await act(window, 'Salir')
  await discard(window).getByRole('button', { name: /Descartar/ }).focus()
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('¿Quién atiende?')
})

test('salir mientras se guarda no pregunta si descartar lo que ya se guardó (CA5)', async () => {
  const window = await start()
  // Los dos en el mismo instante: el segundo siempre llega con el guardado en curso.
  for (const [name, leave] of [
    ['Con cancelar', 'Cancelar'],
    ['Con sección', 'Catálogo'],
    ['Con salir', 'Salir']
  ] as const) {
    await openSection(window, 'Catálogo')
    await act(window, 'Agregar producto')
    await expect(field(window, /^Nombre/)).toBeFocused()
    await fillRequired(window, name, '185')
    await actTogether(window, 'Guardar', leave)
    await expect(heading(window)).toHaveText(name)
    await expect(window.getByRole('status').filter({ hasText: 'Producto guardado.' })).toBeVisible()
    await expect(discard(window)).toHaveCount(0)
  }
  // Tras un rechazo la captura sigue ahí, y salir vuelve a preguntar.
  await openSection(window, 'Catálogo')
  await act(window, 'Agregar producto')
  await expect(field(window, /^Nombre/)).toBeFocused()
  await fillRequired(window, 'Repetida', '10')
  await fill(window, /^Código/, '0007')
  await actTogether(window, 'Guardar', 'Cancelar')
  await expect(window.getByRole('alert').filter({ hasText: 'Ese código ya lo tiene' })).toBeVisible()
  await expect(discard(window)).toHaveCount(0)
  await act(window, 'Cancelar')
  await expect(discard(window)).toBeVisible()
})

test('el marcado es texto, y la bitácora cuenta alta, precio, compatibilidad y repetido (CA13, CA14, TM3)', async () => {
  const window = await start()
  const markup = `<img src=x onerror="document.title='roto'"> Balata`
  await openNew(window)
  await fillRequired(window, markup, '185')
  await fill(window, /^Notas/, '<b>ojo</b>')
  await act(window, 'Guardar')
  await expect(heading(window)).toHaveText(markup)
  await expect(main(window)).toContainText('<b>ojo</b>')

  await act(window, 'Editar')
  await expect(heading(window)).toHaveText('Editar producto')
  await fill(window, /^Precio/, '199.90')
  await addFitment(window, 'ft150', '2020')
  await act(window, 'Guardar')
  // La captura también muestra el precio: hay que esperar a la ficha para saber que ya se guardó.
  await expect(heading(window)).toHaveText(markup)
  await expect(main(window)).toContainText('$199.90')
  await act(window, 'Volver')
  await expect(piece(window, markup)).toContainText(markup)
  await act(window, 'Agregar producto')
  await expect(field(window, /^Nombre/)).toBeFocused()
  await fillRequired(window, 'Repetida', '10')
  await fill(window, /^Código/, '0007')
  await act(window, 'Guardar')
  await expect(window.getByRole('alert').filter({ hasText: 'Ese código ya lo tiene' })).toBeVisible()
  await act(window, 'Bitácora')
  await discard(window).getByRole('button', { name: /Descartar/ }).focus()
  await window.keyboard.press('Enter')
  await expect(heading(window)).toHaveText('Bitácora')

  await expect(event(window, 'Producto agregado').first()).toContainText(`0034 · ${markup}`)
  await expect(event(window, 'Producto agregado').first()).toContainText('precio $185.00 · sin costo · le queda a: sin registrar')
  await expect(event(window, 'Precio cambiado')).toContainText('precio $185.00 → $199.90')
  await expect(event(window, 'Producto editado')).toContainText('le queda a: sin registrar → Italika FT150 2020 en adelante')
  await expect(event(window, 'Alta de producto rechazada')).toContainText('código repetido')
  await expect(event(window, 'Precio cambiado')).toContainText(ADMIN)
  expect(await window.title()).not.toBe('roto')
  expect(await window.locator('main img').count()).toBe(0)
})

test('unidad y mínimo: pieza propuesta, mínimo según la unidad, se copian al duplicar y la unidad queda fija con movimientos (004 CA2)', async () => {
  const window = await start()
  await openNew(window)
  const unit = field(window, /^Se cuenta por/)
  await expect(unit).toHaveValue('pieza')
  await fillRequired(window, 'Balero a granel', '95')
  await fill(window, /^Mínimo/, '2.5')
  await act(window, 'Guardar')
  await expect(window.getByRole('alert').filter({ hasText: 'Se cuenta por pieza: escribe un número entero.' })).toBeVisible()
  await expect(field(window, /^Mínimo/)).toBeFocused()
  await window.keyboard.press('Shift+Tab')
  await expect(unit).toBeFocused()
  await window.keyboard.type('Li')
  await expect(unit).toHaveValue('litro')
  await expect(field(window, /^Precio por litro/)).toHaveValue('95')
  expect(await seriousA11yViolations(window)).toEqual([])
  await act(window, 'Guardar')
  await expect(heading(window)).toHaveText('Balero a granel')
  for (const text of ['por litro', '2.5 litros', 'Sin contar']) await expect(main(window)).toContainText(text)

  await act(window, 'Ajuste')
  await expect(field(window, /^Cuántos litros hay/)).toBeFocused()
  await window.keyboard.type('7.25')
  await act(window, 'Guardar ajuste')
  await expect(main(window)).toContainText('Hay 7.25 litros')
  await act(window, 'Duplicar')
  await expect(heading(window)).toHaveText('Producto nuevo')
  await expect(unit).toHaveValue('litro')
  await expect(field(window, /^Mínimo/)).toHaveValue('2.5')
  await fill(window, /^Nombre/, 'Balero copia')
  await act(window, 'Guardar')
  await expect(heading(window)).toHaveText('Balero copia')
  await expect(main(window)).toContainText('Sin contar')

  // Sin movimientos la unidad se puede corregir; con ellos se lee con su motivo.
  await act(window, 'Editar')
  await expect(unit).toBeEnabled()
  await act(window, 'Cancelar')
  await act(window, 'Volver')
  await searchBox(window).click()
  await window.keyboard.press('Control+a')
  await window.keyboard.type('granel')
  await expect(pieces(window)).toHaveCount(1)
  await window.keyboard.press('ArrowDown')
  await act(window, 'Editar')
  await expect(heading(window)).toHaveText('Editar producto')
  await expect(main(window)).toContainText('Ya tiene movimientos: la unidad no se puede cambiar.')
  await expect(main(window).getByRole('combobox', { name: /Se cuenta por/ })).toHaveCount(0)
  await expect(unit).toHaveValue('Litro')
  await expect(unit).toHaveAttribute('readonly', '')
  await expect(unit).toHaveAccessibleDescription(/Ya tiene movimientos/)
  expect(await seriousA11yViolations(window)).toEqual([])
  await fill(window, /^Mínimo/, '3')
  await act(window, 'Guardar')
  await expect(main(window)).toContainText('3 litros')
  await openSection(window, 'Bitácora')
  await expect(event(window, '→ «3 litros»')).toBeVisible()
})

test('si la pieza se contó mientras se editaba, el cambio de unidad se rechaza en su campo (004 CA2, TM5)', async () => {
  const window = await start()
  await window.keyboard.type('bujia')
  await expect(pieces(window)).toHaveCount(1)
  await window.keyboard.press('ArrowDown')
  await act(window, 'Editar')
  await expect(field(window, /^Nombre/)).toHaveValue('Bujía')
  const id = await window.evaluate(async () => {
    const found = await (globalThis as unknown as { api: Api }).api.searchProducts({ text: 'bujia' })
    return found.ok ? found.data.items[0]!.id : ''
  })
  await seedMovement(window, id, counted('5'))
  await field(window, /^Se cuenta por/).focus()
  await window.keyboard.type('Me')
  await act(window, 'Guardar')
  await expect(window.getByRole('alert').filter({ hasText: 'Ya tiene movimientos: la unidad no se puede cambiar.' })).toBeVisible()
  await expect(field(window, /^Se cuenta por/)).toBeFocused()
})
