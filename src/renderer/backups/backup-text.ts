import { CLOCK_TOLERANCE_MS, type AnyBackupKind, type BackupFailure, type BackupOverview, type CopyResult, type RejectReason } from '@shared/schemas/backups'

// Textos de Respaldos (005): fechas, tamaños y, para cada falla, qué pasó y qué hacer.

const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-MX', options)
const dayMonth = format({ day: 'numeric', month: 'long' })
const dayMonthYear = format({ day: 'numeric', month: 'long', year: 'numeric' })
const weekday = format({ weekday: 'long' })
const oneDecimal = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const midnight = (ms: number) => new Date(ms).setHours(0, 0, 0, 0)
const sentence = (text: string) => text[0]!.toUpperCase() + text.slice(1)

/** Días de calendario entre dos momentos; nunca negativos, aunque el reloj se haya atrasado. */
const daysAgo = (at: number, now: number) => Math.max(0, Math.round((midnight(now) - midnight(at)) / 86_400_000))

export function agoText(at: number | null, now: number): string {
  if (at === null) return 'Nunca'
  const days = daysAgo(at, now)
  return days === 0 ? 'Hoy' : days === 1 ? 'Ayer' : `Hace ${days} días`
}

/** La copia dice ser de un día que no ha llegado: se hizo, o se mira, con el reloj mal. */
export const isAhead = (at: number, now: number): boolean => at - now > CLOCK_TOLERANCE_MS

/** «9:03», en 24 horas. */
export function timeText(at: number): string {
  const date = new Date(at)
  return `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`
}
/** «20 de diciembre», con el año si no es este. */
export const titleDay = (at: number, now: number): string => (new Date(at).getFullYear() === new Date(now).getFullYear() ? dayMonth : dayMonthYear).format(at)
export const weekdayText = (at: number): string => weekday.format(at)
/** «Hoy, 23 de diciembre» o «Domingo 20 de diciembre». */
export const dayText = (at: number, now: number): string => (midnight(at) === midnight(now) ? `Hoy, ${titleDay(at, now)}` : `${sentence(weekdayText(at))} ${titleDay(at, now)}`)
/** Fecha completa, para la bitácora: «20 de diciembre de 2026, 9:03». */
export const momentText = (at: number): string => `${dayMonthYear.format(at)}, ${timeText(at)}`

export const sizeText = (bytes: number): string => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${oneDecimal.format(bytes / 1024 / 1024)} MB`)

export const KIND_NAME: Record<AnyBackupKind, string> = {
  daily: 'Diario',
  update: 'Antes de actualizar',
  'before-restore': 'Antes de restaurar',
  support: 'Antes de un restablecimiento de soporte',
  usb: 'Copia en USB',
  other: 'Respaldo'
}

export function copiedText({ name, folder, counts }: Pick<Extract<CopyResult, { status: 'ok' }>, 'name' | 'folder' | 'counts'>): string {
  const saved = `Copia guardada: ${name} en ${folder}.`
  if (counts === 'same-disk') return `${saved} Está en el mismo disco que el programa: no protege si se descompone esta PC y no cuenta como copia en USB.`
  if (counts === 'unknown-disk') return `${saved} Windows no dijo en qué disco está, así que no cuenta como copia en USB. Prueba con otra USB.`
  if (counts === 'not-noted') return `${saved} El programa no pudo anotarla y la seguirá pidiendo: revisa el espacio en el disco de esta PC. Expulsa la USB desde Windows antes de retirarla.`
  return `${saved} Expulsa la USB desde Windows antes de retirarla.`
}

const COPY_FAILED: Record<BackupFailure, string> = {
  'no-space': 'no hay espacio suficiente en ese lugar. Libera espacio o usa otra USB.',
  'read-only': 'no se puede escribir ahí. Quita la protección de la USB o elige otra carpeta.',
  disconnected: 'la USB se desconectó antes de terminar. Conéctala y vuelve a copiar.',
  network: 'esa carpeta está en la red. Elige una USB conectada a esta PC.',
  unknown: 'algo falló al escribirla. Inténtalo de nuevo o usa otra USB.'
}
export const copyFailedText = (reason: BackupFailure): string => `No se guardó la copia: ${COPY_FAILED[reason]} La información de esta PC sigue igual.`

const OWN_DISK: Record<BackupFailure, string> = {
  'no-space': 'el disco de esta PC está lleno. Libera espacio',
  'read-only': 'Windows no deja escribir en la carpeta de respaldos. Revisa sus permisos',
  disconnected: 'no se encuentra la carpeta de respaldos. Revisa el disco de esta PC',
  network: 'la carpeta de respaldos está en la red. Comunícate con soporte',
  unknown: 'algo falló al guardarlo. Si se repite, comunícate con soporte'
}
export const dailyFailedText = (reason: BackupFailure): string => `No se pudo hacer el respaldo de hoy: ${OWN_DISK[reason]}. Se intentará otra vez al abrir el programa.`
export const restoreFailedText = (reason: BackupFailure): string => `No se restauró: ${OWN_DISK[reason]}. Todo sigue como estaba.`

const REJECTED: Record<RejectReason, string> = {
  'too-big': 'Ese archivo pesa más de 2 GB. No parece un respaldo de Refaccionaria; elige otro.',
  'not-backup': 'Ese archivo no es un respaldo de Refaccionaria. Elige otro.',
  damaged: 'Ese respaldo está dañado o incompleto. Elige otro.',
  altered: 'Ese respaldo fue modificado fuera del programa y no es seguro usarlo. Elige otro.',
  newer: 'Ese respaldo es de una versión más nueva del programa. Instala primero esa versión.',
  'no-admin': 'Ese respaldo no tiene un administrador activo y nadie podría entrar. Elige otro.',
  'no-space': 'No hay espacio en el disco de esta PC para abrirlo. Libera espacio e inténtalo de nuevo.',
  unreadable: 'No se pudo leer ese archivo. Revisa que la USB siga conectada y vuelve a elegirlo.',
  network: 'Ese archivo está en la red. Cópialo a esta PC o a una USB y elígelo desde ahí.'
}
export const rejectedText = (reason: RejectReason): string => REJECTED[reason]

export const BUSY_TEXT = 'Hay una copia en curso. Espera a que termine e inténtalo de nuevo.'
export const EXPIRED_TEXT = 'Vuelve a elegir el respaldo.'
export const restoredText = (at: number, now: number): string => `Se restauró el respaldo del ${titleDay(at, now)}, ${timeText(at)}. Entra con la contraseña que tenías ese día.`

/** Avisos del catálogo: falla del diario y copia en USB vencida (CA2, CA6). */
export function noticeText({ usb, due, dailyFailure }: BackupOverview, now: number): string[] {
  const texts = dailyFailure ? [dailyFailedText(dailyFailure)] : []
  if (due && usb && isAhead(usb.at, now)) texts.push(`La última copia en USB tiene una fecha que no ha llegado, el ${titleDay(usb.at, now)}. Revisa la fecha de Windows y haz otra copia.`)
  else if (due) texts.push(usb ? `La última copia en USB se hizo ${agoText(usb.at, now).toLowerCase()}, el ${weekdayText(usb.at)} ${titleDay(usb.at, now)}.` : 'Nunca se ha hecho una copia en USB.')
  return texts
}
