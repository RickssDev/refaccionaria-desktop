import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { coversYear } from '@shared/domain/fitment'
import { lookupKey, lookupWords } from '@shared/domain/lookup-key'
import { lineAmount } from '@shared/domain/money'
import { dateOf, parseSaleSearch } from '@shared/domain/sales-rules'
import { isLowStock } from '@shared/domain/stock-rules'
import type { Api, IpcResult } from '@shared/ipc/channels'
import type { AuthState } from '@shared/schemas/auth'
import type { AuditEvent } from '@shared/schemas/audit'
import type { BackupKind, BackupOverview, CopyResult } from '@shared/schemas/backups'
import type { CatalogOptions, Product, SearchInput } from '@shared/schemas/catalog'
import type { Sale, SalesPage } from '@shared/schemas/sales'
import type { StockMovement } from '@shared/schemas/stock'
import type { UserListItem } from '@shared/schemas/users'
import { AppShell } from '../app/app-shell'
import type { Section } from '../components/app-bar'
import '../styles/fonts.css'
import '../styles/tokens.css'
import '../styles/base.css'

/**
 * VISTA-DE-DISEÑO-API-FALSA (T055): las pantallas reales de la app con un `window.api` en
 * memoria, para medirlas con evaluate.mjs. Solo se compila con `pnpm design:preview` en
 * `out-design/`; T028 comprueba que esta marca nunca llega al app.asar.
 *
 * `?pantalla=crear-admin | entrada | entrada-espera | contrasena-nueva | marco | bitacora |
 * mi-contrasena | empleado | catalogo | catalogo-moto | catalogo-lista | ficha | alta | movimiento |
 * ajuste | motos-categorias | catalogo-aviso | restaurar | restaurar-espera | restaurar-pc-nueva | respaldos |
 * mostrador | mostrador-(vacia | problema | precio) | cobro-(efectivo | falta | tarjeta | tarjeta-error) |
 * venta-terminada | ventas | ventas-empleado |
 * respaldos-(al-dia | nunca | copiando | terminada | mismo-disco | sin-disco | fallida | diario-fallido | vacio)`
 */
type BackupState = 'al-dia' | 'nunca' | 'copiando' | 'terminada' | 'mismo-disco' | 'sin-disco' | 'fallida' | 'diario-fallido' | 'vacio'
type SaleScreen = 'mostrador' | 'mostrador-vacia' | 'mostrador-problema' | 'mostrador-precio' | 'cobro-efectivo' | 'cobro-falta' | 'cobro-tarjeta' | 'cobro-tarjeta-error' | 'venta-terminada' | 'ventas' | 'ventas-empleado'
type Screen = SaleScreen | 'respaldos' | `respaldos-${BackupState}` | 'catalogo-aviso' | 'restaurar' | 'restaurar-espera' | 'restaurar-pc-nueva' | 'catalogo' | 'catalogo-moto' | 'catalogo-lista' | 'ficha' | 'alta' | 'movimiento' | 'ajuste' | 'motos-categorias' | 'crear-admin' | 'entrada' | 'entrada-espera' | 'contrasena-nueva' | 'marco' | 'bitacora' | 'mi-contrasena' | 'empleado'
const screen = (new URLSearchParams(location.search).get('pantalla') ?? 'marco') as Screen

const ok = <T,>(data: T): Promise<IpcResult<T>> => Promise.resolve({ ok: true, data })
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

let users: UserListItem[] = [
  { id: uuid(1), name: 'Rosa Méndez', role: 'admin', active: true, isSelf: true, isLastAdmin: true },
  { id: uuid(2), name: 'Luis Ortega', role: 'empleado', active: true, isSelf: false, isLastAdmin: false },
  { id: uuid(3), name: 'Pedro Sánchez', role: 'empleado', active: false, isSelf: false, isLastAdmin: false }
]
const employee = screen === 'empleado' || screen === 'ventas-empleado'
const atCounter = /^(mostrador|cobro|venta)/.test(screen)
let session: AuthState['session'] =
  screen === 'crear-admin' || screen === 'restaurar-pc-nueva' || screen.startsWith('entrada')
    ? null
    : { name: employee ? 'Luis Ortega' : 'Rosa Méndez', role: employee ? 'empleado' : 'admin', mustChangePassword: screen === 'contrasena-nueva' }
const now = Date.now()
const events: AuditEvent[] = [
  ['user.password-reset', 'Rosa Méndez', 'Luis Ortega', 'ok', null],
  ['access.denied', 'Luis Ortega', null, 'rechazado', { channel: 'users:list', reason: 'role' }],
  ['auth.lockout', 'sin sesión', 'Luis Ortega', 'ok', null],
  ['user.role-changed', 'Rosa Méndez', 'Luis Ortega', 'ok', { from: 'admin', to: 'empleado' }],
  ['user.deactivated', 'Rosa Méndez', 'Pedro Sánchez', 'ok', null],
  ['user.created', 'Rosa Méndez', 'Luis Ortega', 'ok', null],
  ['auth.setup', 'Rosa Méndez', 'Rosa Méndez', 'ok', null]
].map(([action, actorName, targetName, result, detail], i) => ({
  id: uuid(100 + i),
  occurredAt: now - i * 47 * 60_000,
  action: action as string,
  actorName: actorName as string,
  targetName: targetName as string | null,
  result: result as 'ok' | 'rechazado',
  detail: detail as Record<string, unknown> | null
}))

const lastAdmin = () => users.filter((u) => u.active && u.role === 'admin').length === 1
const relabel = () => (users = users.map((u) => ({ ...u, isLastAdmin: u.active && u.role === 'admin' && lastAdmin() })))

// Datos de ejemplo del candidato aceptado (docs/specs/004-…/design/candidatos/c2-catalogo.html).
const categories = ['Aceites', 'Balatas', 'Baleros', 'Llantas', 'Piezas de motor', 'Tornillería'].map((name, i) => ({ id: uuid(200 + i), name, products: 0 }))
const models: CatalogOptions['models'] = [
  { id: uuid(300), kind: 'cuatrimoto', make: 'Honda', name: 'TRX 250', products: 0 },
  { id: uuid(301), kind: 'moto', make: 'Italika', name: 'DT150', products: 0 },
  { id: uuid(302), kind: 'moto', make: 'Italika', name: 'FT150', products: 0 },
  { id: uuid(303), kind: 'moto', make: 'Vento', name: 'Workman 150', products: 0 }
]
type Fit = [model: number, from: number | null, to: number | null]
const [TRX, DT150, FT150, WORKMAN] = [0, 1, 2, 3] as const
const piece = (
  code: string,
  name: string,
  category: string,
  partNumber: string | null,
  size: string | null,
  location: string,
  priceCents: number,
  fits: Fit[] | 'universal',
  more: Partial<Product> = {}
): Product => ({
  id: uuid(400 + Number(code)),
  code,
  name,
  categoryId: categories.find((c) => c.name === category)!.id,
  categoryName: category,
  partNumber,
  brand: null,
  size,
  location,
  priceCents,
  costCents: null,
  notes: null,
  universal: fits === 'universal',
  active: true,
  unit: 'pieza',
  stockMilli: null,
  minMilli: null,
  lastMovement: null,
  fitments: fits === 'universal' ? [] : fits.map(([m, yearFrom, yearTo]) => ({ modelId: models[m]!.id, make: models[m]!.make, model: models[m]!.name, yearFrom, yearTo })),
  ...more
})
const month = (day: number, hours: number, minutes: number) => new Date(new Date().getFullYear(), 11, day, hours, minutes).getTime()
// Datos de ejemplo de docs/specs/008-…/design/candidatos/c1-*.html.
const counterProducts = (): Product[] => [
  piece('0103', 'Balatas delanteras', 'Balatas', null, null, 'A-3', 18_900, [[FT150, null, null], [DT150, null, null]], { stockMilli: 12_000 }),
  piece('0112', 'Balatas traseras', 'Balatas', null, null, 'A-3', 16_500, [[FT150, null, null], [WORKMAN, null, null]], { stockMilli: 8000 }),
  piece('0098', 'Balatas de tambor', 'Balatas', null, '110 mm', 'A-4', 14_900, [[DT150, null, null]], { stockMilli: 2000, minMilli: 4000 }),
  piece('0131', 'Balatas TRX 250', 'Balatas', null, null, 'A-5', 32_000, [[TRX, null, null]], { stockMilli: 0 }),
  piece('0140', 'Balatas semimetálicas', 'Balatas', null, null, 'A-5', 21_000, 'universal'),
  piece('0099', 'Resorte para balata', 'Balatas', null, null, 'A-4', 2500, 'universal', { stockMilli: 25_000 }),
  piece('0055', 'Aceite 4T 20W-50', 'Aceites', null, null, 'E-1', 9500, 'universal', { unit: 'litro', stockMilli: 18_500 }),
  piece('0021', 'Bujía CR7HSA', 'Piezas de motor', null, null, 'D-1', 6500, 'universal', { stockMilli: 20_000 }),
  piece('0067', 'Filtro de aire', 'Piezas de motor', null, null, 'D-2', 14_500, [[FT150, null, null]], { stockMilli: 5000, costCents: 9800 }),
  piece('0080', 'Cadena 428H', 'Piezas de motor', null, null, 'D-4', 38_500, 'universal', { stockMilli: 3000 }),
  piece('0081', 'Catarina trasera 41 dientes', 'Piezas de motor', null, null, 'D-4', 24_500, [[FT150, null, null]], { stockMilli: 4000 }),
  piece('0082', 'Piñón de ataque 15 dientes', 'Piezas de motor', null, null, 'D-4', 9900, [[FT150, null, null]], { stockMilli: 6000 }),
  piece('0044', 'Manguera de gasolina', 'Piezas de motor', null, null, 'D-1', 4500, 'universal', { unit: 'metro', stockMilli: 7250 })
]
const products: Product[] = atCounter ? counterProducts() : [
  piece('0022', 'Aceite 4T a granel', 'Aceites', null, '20W-50', 'E-1', 9500, 'universal', { unit: 'litro', stockMilli: 18_500, minMilli: 10_000 }),
  piece('0003', 'Balatas delanteras', 'Balatas', 'BD-FT150', null, 'A-2', 18500, [[FT150, 2019, 2024]], { stockMilli: 12_000 }),
  piece('0004', 'Balatas traseras', 'Balatas', 'BT-FT150', null, 'A-2', 17000, [[FT150, 2019, 2024]], { stockMilli: 0 }),
  piece('0009', 'Balero de rueda', 'Baleros', '6204-2RS', '20×47×14', 'B-4', 7500, 'universal', { stockMilli: 31_000 }),
  piece('0015', 'Cable de acelerador', 'Piezas de motor', null, null, 'D-3', 14000, [[TRX, 2015, 2022]]),
  piece('0007', 'Llanta trasera', 'Llantas', 'LT-9090', '90/90-18', 'C-1', 89000, [[FT150, 2019, 2024], [DT150, 2018, 2023], [WORKMAN, null, null]], {
    costCents: 64000,
    stockMilli: 2000,
    minMilli: 4000,
    lastMovement: { kind: 'venta', at: month(18, 17, 40) }
  }),
  piece('0030', 'Manguera de gasolina', 'Piezas de motor', null, '1/4"', 'D-1', 3800, 'universal', { unit: 'metro', stockMilli: 7250 }),
  piece('0011', 'Tornillo allen', 'Tornillería', null, 'M8×30', 'F-2', 650, 'universal', { stockMilli: 140_000 })
]
const movements: StockMovement[] = (
  [
    ['venta', -1000, 3000, null, null, month(18, 17, 40)],
    ['merma', -1000, 4000, null, 'llegó rajada', month(12, 10, 5)],
    ['entrada', 4000, 0, 64000, 'nota 1182', month(4, 12, 20)],
    ['conteo', 0, null, null, null, month(1, 9, 15)]
  ] as const
).map(([kind, changeMilli, beforeMilli, costCents, note, occurredAt], i) => ({ seq: 9 - i, kind, saleFolio: kind === 'venta' ? 118 : null, changeMilli, beforeMilli, afterMilli: (beforeMilli ?? 0) + changeMilli, costCents, note, actorName: 'Rosa Méndez', occurredAt }))
const options: CatalogOptions = {
  categories: categories.map((c) => ({ ...c, products: products.filter((p) => p.categoryId === c.id).length })),
  models: models.map((m) => ({ ...m, products: products.filter((p) => p.fitments.some((f) => f.modelId === m.id)).length }))
}
const find = ({ text = '', modelId, year, categoryId, low }: SearchInput) => {
  const words = lookupWords(text)
  const matching = products.filter(
    (p) =>
      (!categoryId || p.categoryId === categoryId) &&
      words.every((w) => lookupKey(`${p.code}${p.name}${p.partNumber ?? ''}${p.size ?? ''}`).includes(w)) &&
      (!modelId || p.universal || p.fitments.some((f) => f.modelId === modelId && (!year || coversYear(f, year))))
  )
  const items = low ? matching.filter(isLowStock) : matching
  return { items, total: items.length, universalTotal: items.filter((p) => p.universal).length, lowTotal: matching.filter(isLowStock).length }
}

// Datos de ejemplo de docs/specs/005-…/design/candidatos/c2-respaldos.html.
const state = (screen.startsWith('respaldos-') ? screen.slice('respaldos-'.length) : '') as BackupState | ''
const MB = 1024 * 1024
const saved: [BackupKind, number, number][] = [
  ['daily', new Date().setHours(8, 52, 0, 0), 4.1],
  ['daily', month(21, 8, 47), 4.1],
  ['daily', month(20, 9, 3), 4],
  ['daily', month(19, 8, 55), 4],
  ['update', month(18, 13, 20), 3.9],
  ['daily', month(18, 8, 50), 3.9]
]
const overview: BackupOverview = {
  usb: state === 'nunca' || state === 'vacio' ? null : { at: state === 'al-dia' || state === 'terminada' ? now : month(14, 18, 5), by: 'Rosa Méndez' },
  due: !['al-dia', 'terminada'].includes(state) && (state !== '' || screen.startsWith('respaldos') || screen === 'catalogo-aviso'),
  today: state === 'diario-fallido' || state === 'vacio' ? null : { at: saved[0]![1] },
  dailyFailure: state === 'diario-fallido' ? 'no-space' : null,
  items: state === 'vacio' ? [] : saved.slice(state === 'diario-fallido' ? 1 : 0).map(([kind, at, size]) => ({ file: `ejemplo-${at}.sqlite`, at, kind, bytes: size * MB }))
}
const copied = (folder: string, counts: 'yes' | 'same-disk' | 'unknown-disk'): Promise<IpcResult<CopyResult>> => ok({ status: 'ok', name: 'Refaccionaria 2026-12-23 095200.sqlite', folder, counts })
const restorable = { status: 'ready', token: uuid(500), at: month(20, 9, 3), brings: { products: 398, users: 3, sales: 337 } } as const

// Ventas de ejemplo de docs/specs/008-…/design/candidatos/c1-ventas.html.
const today = (hours: number, minutes: number) => new Date().setHours(hours, minutes, 0, 0)
const soldLine = (code: string, quantityMilli: number, priceCents?: number): Sale['lines'][number] => {
  const p = counterProducts().find((item) => item.code === code)!
  const price = priceCents ?? p.priceCents
  return { code, name: p.name, unit: p.unit, quantityMilli, listPriceCents: p.priceCents, priceCents: price, amountCents: lineAmount(quantityMilli, price) }
}
const sold = (folio: number, occurredAt: number, actorName: string, received: number | null, operationNumber: string | null, lines: Sale['lines']): Sale => ({
  folio,
  occurredAt,
  actorName,
  method: operationNumber ? 'tarjeta' : 'efectivo',
  operationNumber,
  totalCents: lines.reduce((total, l) => total + l.amountCents, 0),
  receivedCents: received,
  lines
})
const sales: Sale[] = [
  sold(124, today(13, 42), 'Rosa Méndez', 150_000, null, ['0103', '0055', '0021', '0067', '0080', '0081', '0082', '0044'].map((code) => soldLine(code, { '0055': 1500, '0021': 2000, '0044': 500 }[code] ?? 1000, code === '0067' ? 12_000 : undefined))),
  sold(123, today(12, 58), 'Rosa Méndez', null, '84512067331', [soldLine('0080', 2000), soldLine('0098', 1000, 10_000)]),
  sold(122, today(12, 10), 'Luis Ortega', 10_000, null, [soldLine('0021', 1000)]),
  sold(121, today(11, 35), 'Luis Ortega', 20_000, null, [soldLine('0103', 1000)]),
  sold(120, today(10, 20), 'Rosa Méndez', null, '70442918', [soldLine('0112', 2000), soldLine('0044', 2000)])
]
const pageOf = (list: Sale[], date: string): SalesPage => {
  const sum = (method: Sale['method']) => list.filter((s) => s.method === method).reduce((total, s) => total + s.totalCents, 0)
  return { sales: list, next: null, day: { date, count: list.length, cashCents: sum('efectivo'), cardCents: sum('tarjeta') } }
}

const api: Api = {
  quoteSale: ({ productIds }) => ok({ pieces: productIds.flatMap((id) => products.filter((p) => p.id === id)).map(({ id, ...p }) => ({ productId: id, code: p.code, name: p.name, unit: p.unit, priceCents: p.priceCents, costCents: p.costCents, stockMilli: p.stockMilli, active: p.active })) }),
  completeSale: () => ok({ status: 'ok', folio: 124, totalCents: 133_300, changeCents: 16_700 }),
  completeDiscountedSale: () => ok({ status: 'ok', folio: 124, totalCents: 133_300, changeCents: 16_700 }),
  getMySales: () => ok(pageOf(sales.filter((s) => s.actorName === 'Luis Ortega'), dateOf(now))),
  listSales: (input) => {
    if (!('search' in input)) return ok(pageOf(!input.day || input.day === dateOf(now) ? sales : [], input.day ?? dateOf(now)))
    const wanted = parseSaleSearch(input.search)
    return ok({ sales: sales.filter((s) => s.folio === wanted?.folio || (s.operationNumber !== null && s.operationNumber === wanted?.operation)), next: null, day: null })
  },
  getBackups: () => ok(overview),
  copyToUsb: () =>
    state === 'copiando'
      ? new Promise(() => undefined)
      : state === 'fallida'
        ? ok({ status: 'failed', reason: 'disconnected' })
        : state === 'mismo-disco'
          ? copied('C:\\Copias', 'same-disk')
          : copied('E:\\', state === 'sin-disco' ? 'unknown-disk' : 'yes'),
  openBackup: () => ok({ ...restorable, kind: 'daily', now: { products: 412, users: 3, sales: 341 } }),
  restoreBackup: () => ok(screen === 'restaurar-espera' ? { status: 'locked', waitSeconds: 252 } : { status: 'wrong-password' }),
  discardBackup: () => ok(null),
  openBackupOnSetup: () => ok({ ...restorable, kind: 'usb' }),
  restoreOnSetup: () => ok({ status: 'wrong-password' }),
  getStatus: () => ok({ version: '0.4.0', schemaVersion: 4, state: 'ready' }),
  quit: () => ok(null),
  getAuthState: () =>
    ok({
      setupRequired: screen === 'crear-admin' || screen === 'restaurar-pc-nueva',
      profiles: users
        .filter((u) => u.active)
        .map((u) => ({ id: u.id, name: u.name, role: u.role, waitSeconds: screen === 'entrada-espera' && u.name === 'Luis Ortega' ? 252 : null })),
      session
    }),
  setupAdmin: () => ok({ status: 'invalid', fields: { name: 'Escribe tu nombre.' } }),
  login: () => ok({ status: 'wrong-password' }),
  logout: () => {
    session = null
    return ok(null)
  },
  changePassword: () => ok({ status: 'ok' }),
  listUsers: () => ok(users),
  createUser: () => ok({ status: 'limit', limit: 'profiles' }),
  setUserRole: ({ userId, role }) => {
    users = users.map((u) => (u.id === userId ? { ...u, role } : u))
    relabel()
    return ok({ status: 'ok' })
  },
  setUserActive: ({ userId, active }) => {
    users = users.map((u) => (u.id === userId ? { ...u, active } : u))
    relabel()
    return ok({ status: 'ok' })
  },
  resetUserPassword: () => ok({ status: 'ok' }),
  listAudit: () => ok({ events, next: null }),
  searchProducts: (input) => ok(find(input)),
  searchInactiveProducts: () => ok({ items: [], total: 0, universalTotal: 0, lowTotal: 0 }),
  getProduct: ({ productId }) => {
    const product = products.find((p) => p.id === productId)
    return ok(product ? { status: 'ok', product } : { status: 'not-found' })
  },
  getCatalogOptions: () => ok(options),
  getNextCode: () => ok({ code: '0042' }),
  createProduct: () => ok({ status: 'invalid', fields: { name: 'Escribe el nombre.', categoryId: 'Elige una categoría.', price: 'Escribe el precio.' } }),
  updateProduct: () => ok({ status: 'ok' }),
  setProductActive: () => ok({ status: 'ok' }),
  saveModel: () => ok({ status: 'duplicate' }),
  deleteModel: () => ok({ status: 'in-use', products: 8 }),
  saveCategory: () => ok({ status: 'duplicate' }),
  deleteCategory: () => ok({ status: 'in-use', products: 3 }),
  saveMovement: () => ok({ status: 'inactive' }),
  getStockHistory: () => ok({ movements, next: null })
}

const sections: Partial<Record<Screen, Section>> = { ventas: 'sales', 'ventas-empleado': 'sales', ...Object.fromEntries(['catalogo', 'catalogo-moto', 'catalogo-lista', 'catalogo-aviso', 'ficha', 'alta', 'movimiento', 'ajuste', 'motos-categorias'].map((s) => [s, 'catalog'])), marco: 'users', bitacora: 'audit', 'mi-contrasena': 'account', empleado: 'account', ...(screen.startsWith('respaldos') || screen === 'restaurar' || screen === 'restaurar-espera' ? { [screen]: 'backups' as const } : {}) }

// En «entrada-espera» se ven a la vez los dos estados de c6: un intento fallido y un perfil en espera.
if (screen === 'entrada-espera') {
  const submit = () => {
    const form = document.querySelector('form')
    if (form) form.requestSubmit()
    else setTimeout(submit, 50)
  }
  setTimeout(submit, 50)
}

// Como lo haría quien atiende: se elige la llanta y se abre cada pantalla con su botón.
const until = async <T,>(get: () => T | null | undefined): Promise<T> => {
  for (;;) {
    const value = get()
    if (value) return value
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
}
/** Pulsa el botón que empieza con ese nombre, en cuanto aparece. */
const press = async (name: string) => (await until(() => [...document.querySelectorAll('button')].find((b) => b.textContent.startsWith(name)))).click()
const type = (input: HTMLInputElement, text: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
const open: Partial<Record<Screen, () => Promise<unknown>>> = {
  catalogo: async () => undefined,
  'catalogo-moto': async () => {
    const vehicle = await until(() => document.querySelector<HTMLInputElement>('input[role="combobox"]'))
    vehicle.focus() // la lista solo se abre con el foco en el campo
    type(vehicle, 'ft150 2020')
    ;(await until(() => document.querySelector<HTMLElement>('[role="option"]'))).click()
    await until(() => document.querySelector('.p-group'))
  },
  ficha: async () => press('Ver ficha'),
  alta: async () => press('Duplicar'),
  movimiento: async () => {
    await press('Entrada')
    await until(() => document.querySelector('.capture'))
    const [quantity, cost, note] = document.querySelectorAll<HTMLInputElement>('.capture .field input')
    type(quantity!, '6')
    type(cost!, '640.00')
    type(note!, 'nota 1204')
  },
  ajuste: async () => {
    await press('Ajuste')
    await until(() => document.querySelector('.capture'))
    document.querySelectorAll<HTMLElement>('.kinds input')[2]!.click()
    const [quantity, note] = await until(() => {
      const fields = document.querySelectorAll<HTMLInputElement>('.capture .field input')
      return fields.length === 2 ? fields : null
    })
    type(quantity!, '1')
    type(note!, 'llegó rajada')
  },
  'motos-categorias': async () => {
    await press('Motos y categorías')
    ;(await until(() => document.getElementById(`moto-${uuid(302)}`))).click()
  }
}
const steps = open[screen]
if (steps)
  void (async () => {
    const row = await until(() => document.getElementById(`pieza-${uuid(407)}`))
    if (screen === 'catalogo-moto') await steps()
    const target = screen === 'catalogo-moto' ? await until(() => document.getElementById(`pieza-${uuid(407)}`)) : row
    target.focus()
    await until(() => document.querySelector('.p__body'))
    if (screen !== 'catalogo-moto') await steps()
  })()

// Respaldos (005): cada estado se alcanza con sus botones.
const wait = <T extends Element>(selector: string) => until(() => document.querySelector<T>(selector))
if (screen.startsWith('respaldos') || screen === 'restaurar' || screen === 'restaurar-espera')
  void (async () => {
    await wait('.usb')
    if (['copiando', 'terminada', 'mismo-disco', 'sin-disco', 'fallida'].includes(state)) return press('Copiar a USB')
    if (screen !== 'respaldos' && !screen.startsWith('restaurar')) return
    document.querySelector<HTMLElement>(`[id="respaldo-ejemplo-${month(20, 9, 3)}.sqlite"]`)!.click()
    await wait('.b__body')
    if (screen === 'respaldos') return
    await press('Restaurar este respaldo')
    const password = await wait<HTMLInputElement>('.rs input')
    if (screen === 'restaurar') return
    type(password, 'ejemplo')
    document.querySelector('form')!.requestSubmit()
  })()
if (screen === 'restaurar-pc-nueva')
  void (async () => {
    await wait('.other-pc')
    await press('Restaurar un respaldo')
  })()

// Mostrador (008): se arma la nota de los bocetos con sus botones y campos.
const labelled = <T extends HTMLElement>(name: string) => until(() => document.querySelector<T>(`[aria-label="${name}"]`))
const set = async (label: string, text: string) => type(await labelled<HTMLInputElement>(label), text)
if (/^(mostrador|cobro|venta-)/.test(screen))
  void (async () => {
    await wait('.pick__row')
    if (screen === 'mostrador-vacia') return
    const names = ['Balatas delanteras', 'Aceite 4T 20W-50', 'Bujía CR7HSA', 'Filtro de aire', 'Cadena 428H', 'Catarina trasera 41 dientes', 'Piñón de ataque 15 dientes', 'Manguera de gasolina']
    for (const name of screen === 'mostrador-problema' ? names.slice(0, 3) : names) (await labelled(`Agregar ${name}`)).click()
    await set('Cantidad de Aceite 4T 20W-50', '1.5')
    await set('Cantidad de Bujía CR7HSA', '2')
    if (screen === 'mostrador-problema') await set('Cantidad de Balatas delanteras', '14')
    else {
      await set('Cantidad de Manguera de gasolina', '0.5')
      const filter = (await until(() => [...document.querySelectorAll<HTMLElement>('.line__info')].find((b) => b.textContent.includes('Filtro de aire'))))
      filter.click()
      type(await wait<HTMLInputElement>('dialog input'), screen === 'mostrador-precio' ? '90.00' : '120.00')
      if (screen === 'mostrador-precio') return
      document.querySelector<HTMLFormElement>('dialog form')!.requestSubmit()
    }
    type(await wait<HTMLInputElement>('input[type="search"]'), 'balata')
    await until(() => document.querySelectorAll('.pick__row').length === 6)
    if (screen.startsWith('mostrador')) return
    document.getElementById('nota-cobrar')!.click()
    await wait('.pay')
    if (screen.startsWith('cobro-tarjeta')) document.querySelectorAll<HTMLElement>('.pay__how input')[1]!.click()
    const card = screen.startsWith('cobro-tarjeta')
    const input = await until(() => [...document.querySelectorAll('.pay .field')].find((f) => f.textContent.includes(card ? 'Número de operación' : '¿Con cuánto paga?'))?.querySelector('input'))
    type(input, screen === 'cobro-falta' ? '1,300.00' : screen === 'cobro-tarjeta-error' ? '4152' : card ? '84512067331' : '1,500.00')
    if (screen === 'venta-terminada' || screen === 'cobro-tarjeta-error') document.querySelector<HTMLFormElement>('.pay')!.requestSubmit()
  })()
if (screen === 'ventas') void (async () => (await wait<HTMLElement>('#venta-124')).click())()

const root = document.getElementById('root')
if (!root) throw new Error('falta #root')
createRoot(root).render(
  <StrictMode>
    <AppShell api={api} initialSection={sections[screen]} />
  </StrictMode>
)
