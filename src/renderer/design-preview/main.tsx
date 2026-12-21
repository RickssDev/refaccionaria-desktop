import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type { Api, IpcResult } from '@shared/ipc/channels'
import type { AuthState } from '@shared/schemas/auth'
import type { AuditEvent } from '@shared/schemas/audit'
import type { CatalogOptions, Product } from '@shared/schemas/catalog'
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
 * mi-contrasena | empleado`
 */
type Screen = 'crear-admin' | 'entrada' | 'entrada-espera' | 'contrasena-nueva' | 'marco' | 'bitacora' | 'mi-contrasena' | 'empleado'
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
const options: CatalogOptions = {
  categories: ['Aceites', 'Balatas', 'Baleros', 'Llantas', 'Piezas de motor', 'Tornillería'].map((name, i) => ({ id: uuid(200 + i), name, products: i === 5 ? 0 : 3 })),
  models: [
    { id: uuid(300), kind: 'cuatrimoto', make: 'Honda', name: 'TRX 250', products: 0 },
    { id: uuid(301), kind: 'moto', make: 'Italika', name: 'DM200', products: 4 },
    { id: uuid(302), kind: 'moto', make: 'Italika', name: 'FT150', products: 8 }
  ]
}
const products: Product[] = []

const api: Api = {
  getStatus: () => ok({ version: '0.2.0', schemaVersion: 2, state: 'ready' }),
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
  searchProducts: () => ok({ items: products, total: products.length, universalTotal: products.filter((p) => p.universal).length }),
  searchInactiveProducts: () => ok({ items: [], total: 0, universalTotal: 0 }),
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
  deleteCategory: () => ok({ status: 'in-use', products: 3 })
}

const sections: Partial<Record<Screen, Section>> = { bitacora: 'audit', 'mi-contrasena': 'account', empleado: 'account' }

// En «entrada-espera» se ven a la vez los dos estados de c6: un intento fallido y un perfil en espera.
if (screen === 'entrada-espera') {
  const submit = () => {
    const form = document.querySelector('form')
    if (form) form.requestSubmit()
    else setTimeout(submit, 50)
  }
  setTimeout(submit, 50)
}

const root = document.getElementById('root')
if (!root) throw new Error('falta #root')
createRoot(root).render(
  <StrictMode>
    <AppShell api={api} initialSection={sections[screen]} />
  </StrictMode>
)
