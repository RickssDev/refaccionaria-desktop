import type { VehicleOption } from '@shared/domain/fitment'

/** Lo que se está viendo en la lista del catálogo: la consulta que la dio y sus totales. */
export interface ShownList {
  query: { text: string; vehicle: VehicleOption | null; inactive: boolean; low: boolean }
  total: number
  universalTotal: number
  lowTotal: number
}

export const count = new Intl.NumberFormat('es-MX')

/** Texto de la lista sin piezas: nombra todos los filtros puestos, para no negar piezas que sí hay (CA3). */
export function emptyText({ query, total }: ShownList, category: string | undefined): string {
  if (total > 0) return ''
  const text = query.text.trim()
  const where = `${category ? ` en ${category}` : ''}${query.vehicle ? ` para ${query.vehicle.label}` : ''}`
  if (text) return `No encontramos «${text}»${query.low ? ' por surtir' : ''}${query.inactive ? ' entre los inactivos' : ''}${where}`
  if (query.inactive) return `No hay productos inactivos${where}`
  if (query.low) return `No hay nada por surtir${where}`
  return where ? `No hay piezas registradas${where}` : 'Aún no hay productos'
}

export function summaryText({ query, total, universalTotal, lowTotal }: ShownList, category: string | undefined): string {
  if (total === 0) return ''
  const filters = `${query.text.trim() ? ` con «${query.text.trim()}»` : ''}${category ? ` en ${category}` : ''}`
  const products = `${count.format(total)} ${total === 1 ? 'producto' : 'productos'}`
  if (query.low) return `${products} por surtir${query.vehicle ? ` para ${query.vehicle.label}` : ''}${filters}`
  const low = lowTotal > 0 && !query.inactive ? ` · ${count.format(lowTotal)} por surtir` : ''
  if (!query.vehicle) return `${products}${filters}${low}`
  const pieces = total === 1 ? 'Le queda 1 pieza' : `Le quedan ${count.format(total)} piezas`
  return `${pieces}${filters}: ${count.format(total - universalTotal)} de su modelo y ${count.format(universalTotal)} para cualquier moto${low}`
}
