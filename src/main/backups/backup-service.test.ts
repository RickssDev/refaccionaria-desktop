import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { backupFileName, createCopy, listBackups } from '../db/backup'
import { createBackupService, createTurn, type BackupServiceDeps } from './backup-service'
import { ADMIN_ID, DAY, testPc, type TestPc } from './test-support'

// Copian bases de verdad: en un disco lento (CI) tardan más de los 5 s de Vitest.
vi.setConfig({ testTimeout: 30_000 })

let pc: TestPc
beforeEach(() => {
  pc = testPc()
  pc.login()
})
afterEach(() => pc.close())

const service = (over: Partial<BackupServiceDeps> = {}) =>
  createBackupService({ db: pc.db, sessions: pc.sessions, logger: pc.logger, clock: () => pc.time.now, dataDir: pc.dataDir, backupsDir: pc.backupsDir, disk: pc.disk, turn: createTurn(), ...over })
const full = Object.assign(new Error('lleno'), { code: 'ENOSPC' })
const pick = (folder: string | null = pc.usb) => async () => folder
const kinds = () => listBackups(pc.backupsDir).map((b) => b.kind)

describe('respaldo diario (005 CA1, CA2)', () => {
  it('uno por fecha local: al abrir, al cambiar el día, y ninguno de más', async () => {
    const s = service()
    expect(await s.runDaily()).toBe('done')
    expect(await s.runDaily()).toBe('not-needed')
    expect(await service().runDaily()).toBe('not-needed') // al volver a abrir el mismo día
    pc.time.now = new Date(2026, 11, 23, 23, 59).getTime()
    expect(await s.runDaily()).toBe('not-needed')
    pc.time.now = new Date(2026, 11, 24, 0, 0).getTime()
    expect(await s.runDaily()).toBe('done')
    expect(kinds()).toEqual(['daily', 'daily'])
    expect(pc.logs.filter((l) => l.message === 'backup.created')).toHaveLength(2)
    expect(pc.events('backup.daily')).toEqual([])
  })

  it('sin perfiles no hay nada que respaldar', async () => {
    const empty = testPc({ schema: null })
    const { bundledMigrations, migrate } = await import('../db/migrator')
    await migrate(empty.db, bundledMigrations())
    const s = createBackupService({ db: empty.db, sessions: empty.sessions, logger: empty.logger, clock: () => empty.time.now, dataDir: empty.dataDir, backupsDir: empty.backupsDir, disk: empty.disk, turn: createTurn() })
    expect(await s.runDaily()).toBe('not-needed')
    expect(readdirSync(empty.backupsDir)).toEqual([])
    empty.close()
  })

  it('al pasar de 30 borra el más viejo', async () => {
    for (let i = 1; i <= 30; i++) writeFileSync(join(pc.backupsDir, backupFileName(4, new Date(pc.time.now - i * DAY), 'daily')), 'x')
    await service().runDaily()
    const list = listBackups(pc.backupsDir)
    expect(list).toHaveLength(30)
    expect(list[0]!.at).toBe(pc.time.now)
    expect(pc.logs.some((l) => l.message === 'backup.rotated')).toBe(true)
  })

  it('con el reloj atrasado conserva el de hoy y no lo repite cada minuto', async () => {
    for (let i = 1; i <= 30; i++) writeFileSync(join(pc.backupsDir, backupFileName(4, new Date(pc.time.now - i * DAY), 'daily')), 'x')
    pc.time.now = new Date(2020, 0, 1, 8).getTime()
    const s = service()
    expect(await s.runDaily()).toBe('done')
    expect(await s.runDaily()).toBe('not-needed')
    expect(s.overview().today).toEqual({ at: pc.time.now })
    expect(listBackups(pc.backupsDir)).toHaveLength(30)
  })

  it('si falla lo dice con su motivo, no borra nada y no reintenta hasta otro día u otra apertura', async () => {
    for (let i = 1; i <= 31; i++) writeFileSync(join(pc.backupsDir, backupFileName(4, new Date(pc.time.now - i * DAY), 'daily')), 'x')
    const copy = vi.fn(async () => {
      throw full
    })
    const s = service({ copy })
    expect(await s.runDaily()).toBe('failed')
    expect(await s.runDaily()).toBe('not-needed')
    expect(copy).toHaveBeenCalledTimes(1)
    expect(listBackups(pc.backupsDir)).toHaveLength(31)
    expect(s.overview()).toMatchObject({ today: null, dailyFailure: 'no-space' })
    expect(pc.events('backup.daily')).toEqual([{ actor_user_id: null, actor_name: 'programa', action: 'backup.daily', result: 'rechazado', detail: { reason: 'no-space' } }])
    pc.time.now += DAY
    await s.runDaily()
    expect(copy).toHaveBeenCalledTimes(2)
    expect(await service().runDaily()).toBe('done')
  })

  it('sin espacio suficiente ni siquiera empieza', async () => {
    pc.disk.free = 1000
    const s = service()
    expect(await s.runDaily()).toBe('failed')
    expect(s.overview().dailyFailure).toBe('no-space')
  })

  it('una carpeta de respaldos ilegible se avisa como falla y no impide ver el estado', async () => {
    rmSync(pc.backupsDir, { recursive: true })
    writeFileSync(pc.backupsDir, '')
    const s = service()
    expect(await s.runDaily()).toBe('failed')
    expect(s.overview()).toMatchObject({ dailyFailure: 'unknown', items: [] })
  })

  it('si ni el evento se puede escribir, queda en el log y la app sigue', async () => {
    const s = service({ copy: async () => { throw full } })
    pc.db.exec("CREATE TEMP TRIGGER lleno BEFORE INSERT ON main.audit_events BEGIN SELECT RAISE(ABORT, 'lleno'); END")
    expect(await s.runDaily()).toBe('failed')
    expect(pc.logs.filter((l) => l.message === 'backup.failed').length).toBeGreaterThan(0)
  })
})

describe('copiar a USB (005 CA4, CA14)', () => {
  it('copia con fecha y hora en el nombre, comprobada, y actualiza la última copia y la bitácora', async () => {
    const s = service()
    expect(await s.copyToUsb(pick(), { operationId: 'op' })).toEqual({ status: 'ok', name: 'Refaccionaria 2026-12-23 085200.sqlite', folder: pc.usb, counts: 'yes' })
    expect(readdirSync(pc.usb)).toEqual(['Refaccionaria 2026-12-23 085200.sqlite'])
    expect(s.overview().usb).toEqual({ at: pc.time.now, by: 'Admin Prueba' })
    expect(pc.events('backup.usb-copied')).toEqual([
      { actor_user_id: ADMIN_ID, actor_name: 'Admin Prueba', action: 'backup.usb-copied', result: 'ok', detail: { backupAt: pc.time.now, counts: 'yes' } }
    ])
    const copy = new DatabaseSync(join(pc.usb, 'Refaccionaria 2026-12-23 085200.sqlite'), { readOnly: true })
    expect(copy.prepare('SELECT COUNT(*) AS n FROM products').get()).toEqual({ n: 3 })
    expect(copy.prepare("SELECT value FROM app_meta WHERE key = 'backup_by'").get()).toEqual({ value: 'Admin Prueba' })
    copy.close()
  })

  it('no reemplaza una copia con el mismo nombre', async () => {
    const s = service()
    await s.copyToUsb(pick(), {})
    expect(await s.copyToUsb(pick(), {})).toMatchObject({ name: 'Refaccionaria 2026-12-23 085200 (2).sqlite' })
    expect(await s.copyToUsb(pick(), {})).toMatchObject({ name: 'Refaccionaria 2026-12-23 085200 (3).sqlite' })
    expect(readdirSync(pc.usb)).toHaveLength(3)
  })

  it('cancelar no copia ni deja evento', async () => {
    expect(await service().copyToUsb(pick(null), {})).toEqual({ status: 'cancelled' })
    expect(readdirSync(pc.usb)).toEqual([])
    expect(pc.events('backup.usb-copied')).toEqual([])
  })

  it.each([
    ['same', 'same-disk'],
    ['unknown', 'unknown-disk']
  ] as const)('con el disco «%s» la copia se hace, pero no cuenta y la fecha no cambia', async (answer, counts) => {
    pc.setMeta('usb_copy_last', JSON.stringify({ at: 5, by: 'Rosa' }))
    pc.disk.answer = answer
    const s = service()
    expect(await s.copyToUsb(pick(), {})).toMatchObject({ status: 'ok', counts })
    expect(readdirSync(pc.usb)).toHaveLength(1)
    expect(s.overview().usb).toEqual({ at: 5, by: 'Rosa' })
    expect(pc.events('backup.usb-copied')[0]).toMatchObject({ result: 'ok', detail: { counts } })
  })
})

describe('la copia a USB falla (005 CA5)', () => {
  const fails = async (over: Partial<BackupServiceDeps>, reason: string, folder = pc.usb) => {
    pc.setMeta('usb_copy_last', JSON.stringify({ at: 5, by: 'Rosa' }))
    const products = pc.db.prepare('SELECT * FROM products').all()
    const s = service(over)
    expect(await s.copyToUsb(pick(folder), {})).toEqual({ status: 'failed', reason })
    expect(s.overview().usb).toEqual({ at: 5, by: 'Rosa' })
    expect(pc.events('backup.usb-copied').at(-1)).toMatchObject({ result: 'rechazado', detail: { reason, backupAt: pc.time.now } })
    expect(pc.db.prepare('SELECT * FROM products').all()).toEqual(products)
  }

  it('sin espacio, carpeta de red, solo lectura o error desconocido', async () => {
    await fails({ copy: async () => { throw full } }, 'no-space')
    await fails({ copy: async () => { throw Object.assign(new Error('x'), { code: 'EPERM' }) } }, 'read-only')
    await fails({ copy: async () => { throw new Error('x') } }, 'unknown')
    pc.disk.network = true
    await fails({}, 'network')
    pc.disk.network = false
    pc.disk.free = 10
    await fails({}, 'no-space')
    expect(readdirSync(pc.usb)).toEqual([])
  })

  it('la USB se retira a la mitad: no queda archivo final y el motivo lo dice', async () => {
    const copy: typeof createCopy = async (db, target, mark) =>
      createCopy(db, target, mark, {
        check: () => {
          rmSync(pc.usb, { recursive: true, force: true })
          return true
        }
      })
    await fails({ copy }, 'disconnected')
    await fails({}, 'disconnected', join(pc.dir, 'nunca-estuvo'))
    mkdirSync(pc.usb, { recursive: true })
  })
})

describe('el disco de la PC se llena al anotar el resultado (005 CA4, CA5)', () => {
  const noWrites = () => pc.db.exec("CREATE TEMP TRIGGER lleno BEFORE INSERT ON main.audit_events BEGIN SELECT RAISE(ABORT, 'lleno'); END")

  it('la copia sí se hizo: lo dice, y que no quedó anotada', async () => {
    noWrites()
    const s = service()
    expect(await s.copyToUsb(pick(), { operationId: 'op' })).toMatchObject({ status: 'ok', counts: 'not-noted' })
    expect(readdirSync(pc.usb)).toHaveLength(1)
    expect(s.overview().usb).toBeNull()
    expect(pc.logs.some((l) => l.level === 'error' && l.message === 'backup.audit-failed')).toBe(true)
  })

  it('una copia fallida conserva su motivo', async () => {
    noWrites()
    expect(await service({ copy: async () => { throw full } }).copyToUsb(pick(), {})).toEqual({ status: 'failed', reason: 'no-space' })
  })
})

describe('un turno a la vez', () => {
  it('quien llega durante una copia recibe «busy»; el diario espera y se hace después', async () => {
    const turn = createTurn()
    const s = service({ turn })
    let release!: (folder: string | null) => void
    const first = s.copyToUsb(() => new Promise((r) => (release = r)), {}) // el selector sigue abierto
    expect(await s.copyToUsb(pick(), {})).toEqual({ status: 'busy' })
    const daily = s.runDaily()
    expect(kinds()).toEqual([])
    const idle = turn.idle()
    expect(idle).not.toBeNull()
    release(pc.usb)
    await idle
    expect(turn.idle()).toBeNull()
    expect(await first).toMatchObject({ status: 'ok' })
    expect(await daily).toBe('done')
    expect(await s.copyToUsb(pick(null), {})).toEqual({ status: 'cancelled' })
  })

  it('el turno se libera también si algo lanza', async () => {
    const s = service()
    await expect(s.copyToUsb(async () => { throw new Error('diálogo') }, {})).rejects.toThrow()
    expect(await s.copyToUsb(pick(null), {})).toEqual({ status: 'cancelled' })
  })
})

describe('estado (005 CA3, CA6)', () => {
  it('lista, respaldo de hoy y última copia', async () => {
    writeFileSync(join(pc.backupsDir, backupFileName(3, new Date(2026, 11, 18, 13, 20))), 'abc')
    const s = service()
    await s.runDaily()
    expect(s.overview()).toMatchObject({ usb: null, today: { at: pc.time.now }, dailyFailure: null, items: [{ kind: 'daily' }, { kind: 'update', bytes: 3 }] })
    pc.setMeta('usb_copy_last', 'no es json')
    expect(s.overview().usb).toBeNull()
  })

  it('toca copiar después de 7 días exactos; sin copia, cuenta desde el administrador más antiguo', () => {
    const s = service()
    const due = (at: number) => {
      pc.setMeta('usb_copy_last', JSON.stringify({ at, by: 'Rosa' }))
      return s.overview().due
    }
    expect(due(pc.time.now - 7 * DAY)).toBe(false)
    expect(due(pc.time.now - 7 * DAY - 1)).toBe(true)
    expect(due(pc.time.now)).toBe(false)
    // Hecha con el reloj adelantado: no puede apagar el recordatorio; un ajuste pequeño sí se tolera.
    expect(due(pc.time.now + 60 * 60_000)).toBe(false)
    expect(due(pc.time.now + DAY + 1)).toBe(true)
    pc.db.prepare("DELETE FROM app_meta WHERE key = 'usb_copy_last'").run()
    const since = (at: number) => {
      pc.db.prepare('UPDATE users SET created_at = ?').run(at)
      return s.overview().due
    }
    expect(since(pc.time.now - 7 * DAY)).toBe(false)
    expect(since(pc.time.now - 7 * DAY - 1)).toBe(true)
    // Administrador creado con el reloj adelantado.
    expect(since(pc.time.now + 60 * 60_000)).toBe(false)
    expect(since(pc.time.now + DAY + 1)).toBe(true)
  })
})
