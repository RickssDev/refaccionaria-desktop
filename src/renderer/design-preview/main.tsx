import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { coversYear } from '@shared/domain/fitment'
import { lookupKey, lookupWords } from '@shared/domain/lookup-key'
import type { Api, IpcResult } from '@shared/ipc/channels'
import type { AuthState } from '@shared/schemas/auth'
import type { AuditEvent } from '@shared/schemas/audit'
import type { CatalogOptions, Product, SearchInput } from '@shared/schemas/catalog'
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
 * mi-contrasena | empleado | catalogo | catalogo-lista | ficha | alta | motos-categorias`
 */
type Screen = 'catalogo' | 'catalogo-lista' | 'ficha' | 'alta' | 'motos-categorias' | 'crear-admin' | 'entrada' | 'entrada-espera' | 'contrasena-nueva' | 'marco' | 'bitacora' | 'mi-contrasena' | 'empleado'
const screen = (new URLSearchParams(location.search).get('pantalla') ?? 'marco') as Screen

const ok = <T,>(data: T): Promise<IpcResult<T>> => Promise.resolve({ ok: true, data })
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

let users: UserListItem[] = [
  { id: uuid(1), name: 'Rosa Méndez', role: 'admin', active: true, isSelf: true, isLastAdmin: true },
  { id: uuid(2), name: 'Luis Ortega', role: 'empleado', active: true, isSelf: false, isLastAdmin: false },
  { id: uuid(3), name: 'Pedro Sánchez', role: 'empleado', active: false, isSelf: false, isLastAdmin: false }
]
const employee = screen === 'empleado'
let session: AuthState['session'] =
  screen === 'crear-admin' || screen.startsWith('entrada')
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

// Datos de ejemplo del candidato aceptado (docs/specs/003-…/design/candidatos/c2-catalogo.html).
const categories = ['Aceites', 'Balatas', 'Baleros', 'Llantas', 'Piezas de motor', 'Tornillería'].map((name, i) => ({ id: uuid(200 + i), name, products: 0 }))
const models: CatalogOptions['models'] = [
  { id: uuid(300), kind: 'cuatrimoto', make: 'Honda', name: 'TRX 250', products: 0 },
  { id: uuid(301), kind: 'moto', make: 'Italika', name: 'DT150', products: 0 },
  { id: uuid(302), kind: 'moto', make: 'Italika', name: 'FT150', products: 0 },
  { id: uuid(303), kind: 'moto', make: 'Vento', name: 'Workman 150', products: 0 }
]
type Fit = [model: number, from: number | null, to: number | null]
const [DT150, FT150, WORKMAN] = [1, 2, 3] as const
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
const products: Product[] = [
  piece('0003', 'Balatas delanteras', 'Balatas', 'BD-FT150', null, 'A-2', 18500, [[FT150, 2019, 2024]]),
  piece('0004', 'Balatas traseras', 'Balatas', 'BT-FT150', '110 mm', 'A-2', 16000, [[FT150, 2019, 2024]]),
  piece('0015', 'Junta de cabeza', 'Piezas de motor', 'JC-FT150', '62 mm', 'D-4', 7500, [[FT150, 2017, 2022]]),
  piece('0007', 'Llanta trasera', 'Llantas', 'LT-9018', '90/90-18', 'C-1', 89000, [[FT150, 2019, 2024], [DT150, 2018, 2023], [WORKMAN, null, null]], {
    costCents: 61000,
    notes: 'Lleva cámara; revisar el sentido de giro.'
  }),
  piece('0021', 'Aceite 4T 1 L', 'Aceites', null, '20W-50', 'E-1', 16500, 'universal'),
  piece('0009', 'Balero de rueda', 'Baleros', '6204-2RS', '20×47×14', 'B-3', 9500, 'universal'),
  piece('0032', 'Tornillo hexagonal', 'Tornillería', null, 'M6×20', 'F-2', 450, 'universal')
]
const options: CatalogOptions = {
  categories: categories.map((c) => ({ ...c, products: products.filter((p) => p.categoryId === c.id).length })),
  models: models.map((m) => ({ ...m, products: products.filter((p) => p.fitments.some((f) => f.modelId === m.id)).length }))
}
const find = ({ text = '', modelId, year, categoryId }: SearchInput) => {
  const words = lookupWords(text)
  const items = products.filter(
    (p) =>
      (!categoryId || p.categoryId === categoryId) &&
      words.every((w) => lookupKey(`${p.code}${p.name}${p.partNumber ?? ''}${p.size ?? ''}`).includes(w)) &&
      (!modelId || p.universal || p.fitments.some((f) => f.modelId === modelId && (!year || coversYear(f, year))))
  )
  return { items, total: items.length, universalTotal: items.filter((p) => p.universal).length, lowTotal: 0 }
}

const api: Api = {
  getStatus: () => ok({ version: '0.3.0', schemaVersion: 3, state: 'ready' }),
  quit: () => ok(null),
  getAuthState: () =>
    ok({
      setupRequired: screen === 'crear-admin',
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
  getStockHistory: () => ok({ movements: [], next: null })
}

const sections: Partial<Record<Screen, Section>> = { marco: 'users', bitacora: 'audit', 'mi-contrasena': 'account', empleado: 'account' }

// En «entrada-espera» se ven a la vez los dos estados de c6: un intento fallido y un perfil en espera.
if (screen === 'entrada-espera') {
  const submit = () => {
    const form = document.querySelector('form')
    if (form) form.requestSubmit()
    else setTimeout(submit, 50)
  }
  setTimeout(submit, 50)
}

// «catalogo»: como lo haría quien atiende, elige la moto en su campo y abre la llanta.
if (screen === 'catalogo' || screen === 'ficha' || screen === 'alta' || screen === 'motos-categorias') {
  const until = async <T,>(get: () => T | null | undefined): Promise<T> => {
    for (;;) {
      const value = get()
      if (value) return value
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
  }
  void (async () => {
    const box = await until(() => document.querySelector<HTMLInputElement>('input[role="combobox"]'))
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'ft150 2020')
    box.dispatchEvent(new Event('input', { bubbles: true }))
    ;(await until(() => document.querySelector<HTMLElement>('[role="option"]'))).click()
    await until(() => document.querySelector('.p-group'))
    document.getElementById(`pieza-${uuid(407)}`)?.click()
    if (screen === 'ficha') (await until(() => document.querySelector<HTMLElement>('.p__body button'))).click()
    if (screen === 'motos-categorias') {
      document.querySelector<HTMLElement>('[aria-keyshortcuts="Alt+M"]')?.click()
      ;(await until(() => document.getElementById(`moto-${uuid(302)}`))).click()
    }
    if (screen === 'alta') (await until(() => document.querySelector<HTMLElement>('.p__body button:nth-child(3)'))).click()
  })()
}

const root = document.getElementById('root')
if (!root) throw new Error('falta #root')
createRoot(root).render(
  <StrictMode>
    <AppShell api={api} initialSection={sections[screen]} />
  </StrictMode>
)
