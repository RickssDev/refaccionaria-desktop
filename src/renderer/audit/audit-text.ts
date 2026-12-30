import { categoryName, type EntryKind, type EntryMethod, type EntryValues } from '@shared/domain/ledger-rules'
import { formatCents } from '@shared/domain/money'
import { formatChange, formatQuantity, pricePer, quantityToInput, unitName } from '@shared/domain/quantity'
import { CONDITION_NAMES } from '@shared/domain/returns-rules'
import type { AuditEvent } from '@shared/schemas/audit'
import type { AuditedField, CatalogAction, CatalogAuditDetail, CatalogRejection } from '@shared/schemas/catalog'
import type { LedgerAction, LedgerAuditDetail } from '@shared/schemas/ledger'
import type { SalesAction, SalesAuditDetail } from '@shared/schemas/sales'
import type { StockAction, StockAuditDetail } from '@shared/schemas/stock'
import { KIND_NAME, momentText } from '../backups/backup-text'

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
    case 'backup.daily':
      return 'Respaldo diario fallido'
    case 'backup.usb-copied':
      return rejected ? 'Copia en USB fallida' : event.detail?.counts === 'yes' ? 'Copia en USB' : 'Copia guardada, no cuenta como USB'
    case 'backup.restored':
      return rejected ? 'Restauración rechazada' : 'Respaldo restaurado'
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
const BACKUP_REASON: Record<string, string> = {
  'no-space': 'no hay espacio',
  'read-only': 'no se puede escribir ahí',
  disconnected: 'se desconectó el disco o la USB',
  network: 'está en la red',
  unknown: 'falla desconocida',
  'too-big': 'pesa más de 2 GB',
  'not-backup': 'no es un respaldo del programa',
  damaged: 'está dañado o incompleto',
  altered: 'fue modificado fuera del programa',
  newer: 'es de una versión más nueva',
  'no-admin': 'no tiene un administrador activo',
  unreadable: 'no se pudo leer',
  'wrong-password': 'contraseña incorrecta',
  locked: 'en espera tras 5 intentos'
}
const COUNTS: Record<string, string> = { 'same-disk': 'en el mismo disco que el programa', 'unknown-disk': 'Windows no dijo en qué disco' }

function backupExtra({ action, result, detail }: AuditEvent): string {
  const d = detail ?? {}
  const reason = BACKUP_REASON[String(d.reason)] ?? String(d.reason)
  const at = typeof d.backupAt === 'number' ? momentText(d.backupAt) : null
  if (action === 'backup.restored') {
    const which = at ? `respaldo del ${at}` : 'respaldo de fecha desconocida'
    if (result === 'rechazado') return `${reason} · ${which}`
    const kind = KIND_NAME[d.kind as keyof typeof KIND_NAME] ?? KIND_NAME.other
    const name = kind[0]!.toLowerCase() + kind.slice(1)
    return [which, name, d.from === 'pc' ? 'de esta PC' : 'de un archivo', d.newEquipment && 'en una PC nueva'].filter(Boolean).join(' · ')
  }
  if (result === 'rechazado') return reason
  return [at, COUNTS[String(d.counts)]].filter(Boolean).join(' · ')
}

function accountExtra(event: AuditEvent): string | null {
  const d = event.detail
  if (!d) return null
  if (event.action === 'user.role-changed') return `${ROLE[String(d.from)] ?? d.from} → ${ROLE[String(d.to)] ?? d.to}`
  if (event.action === 'access.denied') return d.reason === 'profiles-exist' ? 'restaurar como PC nueva: ya hay perfiles' : String(d.channel)
  if (event.action.startsWith('backup.')) return backupExtra(event)
  if (event.action === 'support.admin-reset' && event.result === 'rechazado') return SUPPORT_REASON[String(d.reason)] ?? String(d.reason)
  return null
}

type Action = CatalogAction | StockAction | SalesAction | LedgerAction
type Detail = CatalogAuditDetail & StockAuditDetail & SalesAuditDetail & LedgerAuditDetail

/** Título de cada evento del catálogo, de existencias, de ventas y de cuentas: hecho y, si puede rechazarse, rechazado. */
const CATALOG: Record<Action, [done: string, rejected?: string]> = {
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
  'category.deleted': ['Categoría eliminada', 'Eliminación de categoría rechazada'],
  'stock.entry': ['Entrada de mercancía'],
  'stock.adjusted': ['Ajuste de existencia'],
  'sale.completed': ['Venta'],
  'sale.cancelled': ['Venta cancelada'],
  'sale.returned': ['Devolución'],
  'expense.created': ['Gasto anotado'],
  'expense.corrected': ['Gasto corregido'],
  'expense.removed': ['Gasto quitado'],
  'income.created': ['Ingreso anotado'],
  'income.corrected': ['Ingreso corregido'],
  'income.removed': ['Ingreso quitado']
}
const REASON: Record<string, string> = { merma: 'merma o daño', uso: 'uso en el taller', otro: 'otro' }
const FIELD: Record<AuditedField, string> = {
  code: 'código',
  name: 'nombre',
  category: 'categoría',
  partNumber: 'nº de parte',
  brand: 'marca',
  size: 'medida',
  location: 'ubicación',
  notes: 'notas',
  unit: 'unidad',
  minimum: 'mínimo'
}
const cost = (cents: number | null) => (cents === null ? 'sin costo' : formatCents(cents))
const vehicles = (texts: string[]) => (texts.length > 0 ? texts.join('; ') : 'sin registrar')

/** «+6 piezas · 2 → 8 · costo $640.00 · «nota»». */
const stockChange = (d: Detail['stock.entry']) =>
  [
    `${formatChange(d.changeMilli)} ${unitName(d.changeMilli, d.unit)}`,
    `${d.beforeMilli === null ? 'sin contar' : quantityToInput(d.beforeMilli)} → ${quantityToInput(d.afterMilli)}`,
    d.costCents !== undefined && `costo ${formatCents(d.costCents)}`,
    d.note && `«${d.note}»`
  ]
    .filter(Boolean)
    .join(' · ')

const fieldValue = (text: string | null) => (text === null ? 'vacío' : `«${text}»`)
/** «nombre «Balata» → «Zapata»»; los eventos anteriores a la 0.4.1 solo traen los nombres de los campos. */
const fieldChanges = ({ fields, changes }: Detail['product.updated']): string[] => {
  if (!changes) return fields.length > 0 ? [`cambió: ${fields.map((f) => FIELD[f]).join(', ')}`] : []
  return fields.map((f) => `${FIELD[f]} ${fieldValue(changes[f]?.from ?? null)} → ${fieldValue(changes[f]?.to ?? null)}`)
}

/** «se regresó $65.00 en efectivo · 0021 Bujía, 1 pieza, dañada · motivo: «…»». */
const returned = (d: Detail['sale.returned']) =>
  [
    `se regresó ${formatCents(d.refundCents)} en efectivo`,
    d.saleMethod === 'tarjeta' && 'la venta se pagó con tarjeta',
    d.lines.map((l) => `${l.code} ${l.name}, ${formatQuantity(l.quantityMilli, l.unit)}, ${CONDITION_NAMES[l.condition].toLowerCase()}`).join('; '),
    `motivo: «${d.reason}»`
  ]
    .filter(Boolean)
    .join(' · ')

const HOW: Record<EntryMethod, string> = { efectivo: 'en efectivo', tarjeta: 'con tarjeta', transferencia: 'por transferencia' }
const calendarDay = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const dayOf = (date: string) => calendarDay.format(Date.parse(date))
/** «$6,500.00 por transferencia · Renta · del 1 dic 2026 · motivo: «…»». */
const entryText = (kind: EntryKind) => (d: EntryValues & { reason?: string }) =>
  [`${formatCents(d.amountCents)} ${HOW[d.method]}`, categoryName(kind, d.category), `del ${dayOf(d.date)}`, d.reason && `motivo: «${d.reason}»`].filter(Boolean).join(' · ')
const entryChanges =
  (kind: EntryKind) =>
  ({ changes: c }: Detail['expense.corrected']) =>
    [
      c.amountCents && `importe ${formatCents(c.amountCents.from)} → ${formatCents(c.amountCents.to)}`,
      c.concept && `concepto «${c.concept.from}» → «${c.concept.to}»`,
      c.category && `tipo ${categoryName(kind, c.category.from)} → ${categoryName(kind, c.category.to)}`,
      c.date && `fecha ${dayOf(c.date.from)} → ${dayOf(c.date.to)}`,
      c.method && `${HOW[c.method.from]} → ${HOW[c.method.to]}`
    ]
      .filter(Boolean)
      .join(' · ')

type DetailText = { [A in Action]?: (detail: NonNullable<Detail[A]>) => string }
const DETAIL: DetailText = {
  'product.created': (d) =>
    [
      ['precio', formatCents(d.priceCents), pricePer(d.unit ?? 'pieza')].filter(Boolean).join(' '),
      d.costCents === null ? 'sin costo' : `costo ${formatCents(d.costCents)}`,
      d.minMilli != null && `mínimo ${formatQuantity(d.minMilli, d.unit ?? 'pieza')}`,
      `le queda a: ${vehicles(d.fitments)}`
    ]
      .filter(Boolean)
      .join(' · '),
  'product.price-changed': (d) =>
    [d.price && `precio ${formatCents(d.price.from)} → ${formatCents(d.price.to)}`, d.cost && `costo ${cost(d.cost.from)} → ${cost(d.cost.to)}`].filter(Boolean).join(' · '),
  'product.updated': (d) =>
    [...fieldChanges(d), d.fitments && `le queda a: ${vehicles(d.fitments.from)} → ${vehicles(d.fitments.to)}`]
      .filter(Boolean)
      .join(' · '),
  'model.updated': (d) => `${d.from} → ${d.to}${d.models > 1 ? ` · la marca cambió en ${d.models} modelos` : ''}`,
  'category.updated': (d) => `${d.from} → ${d.to}`,
  'stock.entry': stockChange,
  'stock.adjusted': stockChange,
  'sale.cancelled': returned,
  'sale.returned': returned,
  'expense.created': entryText('gasto'),
  'expense.corrected': entryChanges('gasto'),
  'expense.removed': entryText('gasto'),
  'income.created': entryText('ingreso'),
  'income.corrected': entryChanges('ingreso'),
  'income.removed': entryText('ingreso'),
  'sale.completed': (d) =>
    [
      `${formatCents(d.totalCents)} ${d.method === 'tarjeta' ? `con tarjeta, operación ${d.operationNumber}` : 'en efectivo'}`,
      d.lines === 1 ? '1 pieza' : `${d.lines} piezas distintas`,
      d.discounts && `precio cambiado: ${d.discounts.map(({ code, name, from, to }) => `${code} ${name} ${formatCents(from)} → ${formatCents(to)}`).join('; ')}`
    ]
      .filter(Boolean)
      .join(' · ')
}
const isCatalog = (action: string): action is Action => Object.hasOwn(CATALOG, action)

export function eventLabel(event: AuditEvent): string {
  if (!isCatalog(event.action)) return accountLabel(event)
  const [done, rejected] = CATALOG[event.action]
  if (event.result === 'rechazado') return rejected ?? done
  const reason = event.action === 'stock.adjusted' ? String(event.detail?.reason) : ''
  if (reason === 'conteo') return 'Conteo de existencia'
  if (reason) return `${done}: ${Object.hasOwn(REASON, reason) ? REASON[reason] : reason}`
  return event.action === 'product.price-changed' && !event.detail?.price ? 'Costo cambiado' : done
}

/**
 * Datos del evento, o `null`. Un detalle con otra forma (de un respaldo editado por fuera) se
 * muestra sin datos: la bitácora no se puede corregir, y uno solo la dejaría en blanco para siempre.
 */
export function eventExtra(event: AuditEvent): string | null {
  try {
    return extraOf(event)
  } catch {
    return null
  }
}

function extraOf(event: AuditEvent): string | null {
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
