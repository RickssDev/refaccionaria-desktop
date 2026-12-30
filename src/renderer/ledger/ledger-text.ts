import type { EntryKind } from '@shared/domain/ledger-rules'

/** Nombre y género de cada lado de las cuentas, para todos sus textos. */
export const KIND_NAMES: Record<EntryKind, { one: string; title: string }> = { gasto: { one: 'gasto', title: 'Gasto' }, ingreso: { one: 'ingreso', title: 'Ingreso' } }

const localDay = (date: string) => new Date(`${date}T00:00`)
const short = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' })
const shortYear = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })
const long = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long' })
const longYear = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })

/** «27 dic», con el año si no es el de hoy. */
export const shortDate = (date: string, today: string) => (date.slice(0, 4) === today.slice(0, 4) ? short : shortYear).format(localDay(date))
export const longDate = (date: string, today: string) => (date.slice(0, 4) === today.slice(0, 4) ? long : longYear).format(localDay(date))
/** «14 al 20 de diciembre», «28 de diciembre al 3 de enero de 2027» o un solo día. */
export function rangeText(from: string, to: string, today: string): string {
  if (from === to) return longDate(from, today)
  const start = from.slice(0, 7) === to.slice(0, 7) ? String(Number(from.slice(8))) : from.slice(0, 4) === to.slice(0, 4) ? long.format(localDay(from)) : longDate(from, today)
  return `${start} al ${longDate(to, today)}`
}
