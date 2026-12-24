import { describe, expect, it } from 'vitest'
import { AnyBackupKind, BackupFailure, RejectReason } from '@shared/schemas/backups'
import { failureText } from '../app/ipc'
import {
  agoText,
  BUSY_TEXT,
  copiedText,
  copyFailedText,
  dailyFailedText,
  dayText,
  EXPIRED_TEXT,
  KIND_NAME,
  momentText,
  noticeText,
  rejectedText,
  restoredText,
  restoreFailedText,
  sizeText,
  timeText,
  titleDay
} from './backup-text'

const now = new Date(2026, 11, 23, 9, 0).getTime()
const day = (d: number, h = 9, m = 3) => new Date(2026, 11, d, h, m).getTime()

describe('fechas y tamaños (005 CA3)', () => {
  it('cuenta días de calendario, no periodos de 24 horas', () => {
    expect(agoText(day(14), now)).toBe('Hace 9 días')
    expect(agoText(day(23, 0, 1), now)).toBe('Hoy')
    expect(agoText(day(22, 23, 59), now)).toBe('Ayer')
    expect(agoText(day(21, 23, 59), now)).toBe('Hace 2 días')
    expect(agoText(null, now)).toBe('Nunca')
    // Un reloj atrasado no produce días negativos.
    expect(agoText(day(25), now)).toBe('Hoy')
  })

  it('día con su nombre; el año solo si no es este', () => {
    expect(dayText(day(23), now)).toBe('Hoy, 23 de diciembre')
    expect(dayText(day(20), now)).toBe('Domingo 20 de diciembre')
    expect(dayText(new Date(2025, 0, 3).getTime(), now)).toBe('Viernes 3 de enero de 2025')
    expect(titleDay(day(20), now)).toBe('20 de diciembre')
    expect(titleDay(new Date(2025, 0, 3).getTime(), now)).toBe('3 de enero de 2025')
    expect(timeText(day(20))).toBe('9:03')
    expect(timeText(day(20, 13, 20))).toBe('13:20')
    expect(momentText(day(20))).toBe('20 de diciembre de 2026, 9:03')
  })

  it('tamaño', () => {
    expect(sizeText(4.1 * 1024 * 1024)).toBe('4.1 MB')
    expect(sizeText(4 * 1024 * 1024)).toBe('4.0 MB')
    expect(sizeText(143_360)).toBe('140 KB')
    expect(sizeText(12)).toBe('1 KB')
  })

  it('cada tipo tiene su nombre', () => {
    expect(KIND_NAME).toEqual({
      daily: 'Diario',
      update: 'Antes de actualizar',
      'before-restore': 'Antes de restaurar',
      support: 'Antes de un restablecimiento de soporte',
      usb: 'Copia en USB',
      other: 'Respaldo'
    })
    expect(Object.keys(KIND_NAME).sort()).toEqual([...AnyBackupKind.options].sort())
  })
})

describe('resultados y fallas: qué pasó y qué hacer (005 CA4, CA5, CA8)', () => {
  it('la copia terminada dice nombre, lugar y que se expulse la USB', () => {
    expect(copiedText({ name: 'Refaccionaria 2026-12-23 085200.sqlite', folder: 'E:\\', counts: 'yes' })).toBe('Copia guardada: Refaccionaria 2026-12-23 085200.sqlite en E:\\. Expulsa la USB desde Windows antes de retirarla.')
    expect(copiedText({ name: 'x.sqlite', folder: 'C:\\copias', counts: 'same-disk' })).toBe(
      'Copia guardada: x.sqlite en C:\\copias. Está en el mismo disco que el programa: no protege si se descompone esta PC y no cuenta como copia en USB.'
    )
    expect(copiedText({ name: 'x.sqlite', folder: 'F:\\', counts: 'unknown-disk' })).toContain('Windows no dijo en qué disco está')
    expect(copiedText({ name: 'x.sqlite', folder: 'F:\\', counts: 'not-noted' })).toBe('Copia guardada: x.sqlite en F:\\. El programa no pudo anotarla y la seguirá pidiendo: revisa el espacio en el disco de esta PC. Expulsa la USB desde Windows antes de retirarla.')
    expect(copiedText({ name: 'x.sqlite', folder: 'F:\\', counts: 'unknown-disk' })).toContain('no cuenta como copia en USB')
  })

  it('hay un texto distinto por motivo, y todos dicen que la información sigue igual o qué hacer', () => {
    const copies = BackupFailure.options.map(copyFailedText)
    const dailies = BackupFailure.options.map(dailyFailedText)
    const restores = BackupFailure.options.map(restoreFailedText)
    const rejects = RejectReason.options.map((r) => rejectedText(r))
    for (const list of [copies, rejects]) expect(new Set(list).size).toBe(list.length)
    for (const text of copies) expect(text).toMatch(/^No se guardó la copia: .+\. .+ La información de esta PC sigue igual\.$/)
    for (const text of dailies) expect(text).toMatch(/^No se pudo hacer el respaldo de hoy: .+\. .+\.$/)
    for (const text of restores) expect(text).toMatch(/^No se restauró: .+\. .+\.$/)
    for (const text of rejects) expect(text).toMatch(/^.+\. .+\.$/)
    for (const text of [...copies, ...dailies, ...restores, ...rejects]) expect(text).not.toMatch(/undefined|sqlite|error/i)
    expect(copyFailedText('disconnected')).toContain('la USB se desconectó')
    expect(rejectedText('newer')).toContain('Instala primero')
    expect(rejectedText('too-big')).toContain('2 GB')
  })

  it('ocupado, vencido y restaurado', () => {
    expect(BUSY_TEXT).toBe('Hay una copia en curso. Espera a que termine e inténtalo de nuevo.')
    expect(EXPIRED_TEXT).toBe('Vuelve a elegir el respaldo.')
    expect(failureText({ ok: false, error: { code: 'BUSY', operationId: 'x' } })).toBe('Se está restaurando un respaldo. Espera un momento.')
    expect(failureText({ ok: false, error: { code: 'INTERNAL', operationId: 'abc' } })).toContain('Código: abc')
    expect(restoredText(day(20), now)).toBe('Se restauró el respaldo del 20 de diciembre, 9:03. Entra con la contraseña que tenías ese día.')
  })

  it('aviso del catálogo: copia vencida, nunca hecha y falla del diario (CA2, CA6)', () => {
    const base = { usb: { at: day(14), by: 'Rosa' }, due: false, today: null, dailyFailure: null, items: [] }
    expect(noticeText(base, now)).toEqual([])
    expect(noticeText({ ...base, due: true }, now)).toEqual(['La última copia en USB se hizo hace 9 días, el lunes 14 de diciembre.'])
    expect(noticeText({ ...base, usb: null, due: true }, now)).toEqual(['Nunca se ha hecho una copia en USB.'])
    expect(noticeText({ ...base, usb: null }, now)).toEqual([])
    expect(noticeText({ ...base, usb: { at: new Date(2027, 1, 3).getTime(), by: 'Rosa' }, due: true }, now)).toEqual(['La última copia en USB tiene una fecha que no ha llegado, el 3 de febrero de 2027. Revisa la fecha de Windows y haz otra copia.'])
    expect(noticeText({ ...base, due: true, dailyFailure: 'no-space' }, now)).toEqual([dailyFailedText('no-space'), 'La última copia en USB se hizo hace 9 días, el lunes 14 de diciembre.'])
  })
})
