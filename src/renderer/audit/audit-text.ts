import { formatCents } from '@shared/domain/money'
import type { AuditEvent } from '@shared/schemas/audit'
import type { AuditedField, CatalogAction, CatalogAuditDetail, CatalogRejection } from '@shared/schemas/catalog'

// Textos de cada evento de la bitácora (CA14). El `detail` lo escriben los servicios del main.

function accountLabel(event: AuditEvent): string {
  const reason = event.detail?.reason
  const rejected = event.result === 'rechazado'
  switch (event.action) {
    case 'auth.setup':
      return 'Administrador creado'
    case 'auth.login':
      return rejected ? (reason === 'locked' ? 'Entrada rechazada (en espera)' : 'Entrada rechazada (contraseña incorrecta)') : 'Entrada'
    case 'auth.lockout':
      return 'Perfil en espera tras 5 intentos fallidos'
    case 'auth.logout':
      return 'Salida'
    case 'account.password-changed':
      return rejected ? 'Cambio de contraseña rechazado' : 'Contraseña cambiada'
    case 'user.created':
      return rejected ? 'Alta de perfil rechazada (límite)' : 'Perfil creado'
    case 'user.role-changed':
      return 'Rol cambiado'
    case 'user.deactivated':
      return 'Perfil desactivado'
    case 'user.reactivated':
      return 'Perfil reactivado'
    case 'user.password-reset':
      return 'Contraseña restablecida'
    case 'access.denied':
      return 'Acceso denegado'
    case 'support.admin-reset':
      return rejected ? 'Restablecimiento de soporte rechazado' : 'Restablecimiento de soporte'
    default:
      return event.action
  }
}

const ROLE = { admin: 'administrador', empleado: 'empleado' } as Record<string, string>
const SUPPORT_REASON: Record<string, string> = {
  malformed: 'archivo dañado',
  'bad-signature': 'firma no válida',
  'other-equipment': 'de otro equipo',
  expired: 'vencido',
  'nonce-used': 'ya usado',
  'unknown-admin': 'administrador desconocido'
}
function accountExtra(event: AuditEvent): string | null {
  const d = event.detail
  if (!d) return null
  if (event.action === 'user.role-changed') return `${ROLE[String(d.from)] ?? d.from} → ${ROLE[String(d.to)] ?? d.to}`
  if (event.action === 'access.denied') return String(d.channel)
  if (event.action === 'support.admin-reset' && event.result === 'rechazado') return SUPPORT_REASON[String(d.reason)] ?? String(d.reason)
  return null
}

/** Título de cada evento del catálogo: hecho y, si puede rechazarse, rechazado. */
const CATALOG: Record<CatalogAction, [done: string, rejected?: string]> = {
  'product.created': ['Producto agregado', 'Alta de producto rechazada'],
  'product.price-changed': ['Precio cambiado'],
  'product.updated': ['Producto editado', 'Edición de producto rechazada'],
  'product.deactivated': ['Producto desactivado'],
  'product.reactivated': ['Producto reactivado'],
  'model.created': ['Moto o cuatrimoto agregada', 'Alta de moto o cuatrimoto rechazada'],
  'model.updated': ['Moto o cuatrimoto corregida', 'Corrección de moto o cuatrimoto rechazada'],
  'model.deleted': ['Moto o cuatrimoto eliminada', 'Eliminación de moto o cuatrimoto rechazada'],
  'category.created': ['Categoría agregada', 'Alta de categoría rechazada'],
  'category.updated': ['Categoría renombrada', 'Cambio de categoría rechazado'],
  'category.deleted': ['Categoría eliminada', 'Eliminación de categoría rechazada']
}
const FIELD: Record<AuditedField, string> = {
  code: 'código',
  name: 'nombre',
  category: 'categoría',
  partNumber: 'nº de parte',
  brand: 'marca',
  size: 'medida',
  location: 'ubicación',
  notes: 'notas'
}
const cost = (cents: number | null) => (cents === null ? 'sin costo' : formatCents(cents))
const vehicles = (texts: string[]) => (texts.length > 0 ? texts.join('; ') : 'sin registrar')

type DetailText = { [A in CatalogAction]?: (detail: NonNullable<CatalogAuditDetail[A]>) => string }
const DETAIL: DetailText = {
  'product.created': (d) => [`precio ${formatCents(d.priceCents)}`, d.costCents === null ? 'sin costo' : `costo ${formatCents(d.costCents)}`, `le queda a: ${vehicles(d.fitments)}`].join(' · '),
  'product.price-changed': (d) =>
    [d.price && `precio ${formatCents(d.price.from)} → ${formatCents(d.price.to)}`, d.cost && `costo ${cost(d.cost.from)} → ${cost(d.cost.to)}`].filter(Boolean).join(' · '),
  'product.updated': (d) =>
    [d.fields.length > 0 && `cambió: ${d.fields.map((f) => FIELD[f]).join(', ')}`, d.fitments && `le queda a: ${vehicles(d.fitments.from)} → ${vehicles(d.fitments.to)}`]
      .filter(Boolean)
      .join(' · '),
  'model.updated': (d) => `${d.from} → ${d.to}${d.models > 1 ? ` · la marca cambió en ${d.models} modelos` : ''}`,
  'category.updated': (d) => `${d.from} → ${d.to}`
}
const isCatalog = (action: string): action is CatalogAction => Object.hasOwn(CATALOG, action)

export function eventLabel(event: AuditEvent): string {
  if (!isCatalog(event.action)) return accountLabel(event)
  const [done, rejected] = CATALOG[event.action]
  if (event.result === 'rechazado') return rejected ?? done
  return event.action === 'product.price-changed' && !event.detail?.price ? 'Costo cambiado' : done
}

export function eventExtra(event: AuditEvent): string | null {
  const { action, detail } = event
  if (!detail || !isCatalog(action)) return accountExtra(event)
  if (event.result === 'rechazado') {
    const { reason, products = 0 } = detail as unknown as CatalogRejection
    if (reason === 'in-use') return `en uso por ${products} ${products === 1 ? 'producto' : 'productos'}`
    return action.startsWith('product.') ? 'código repetido' : 'ya existe'
  }
  const text = DETAIL[action] as ((detail: unknown) => string) | undefined
  return text?.(detail) ?? null
}
