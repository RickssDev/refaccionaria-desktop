import { copyFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ADMIN_ID, fixture, testPc, type TestPc } from '../../backups/test-support'
import { buildChannels, type ChannelSetup } from '../../bootstrap'
import { backupFileName } from '../../db/backup'
import { bundledMigrations, migrate } from '../../db/migrator'
import { registerChannels } from '../registry'

type Reply = { ok: boolean; data?: Record<string, unknown> | null; error?: { code: string } }
let pc: TestPc
let setup: ChannelSetup
let pickFolder: ReturnType<typeof vi.fn<() => Promise<string | null>>>
let pickFile: ReturnType<typeof vi.fn<() => Promise<string | null>>>
let call: (name: string, ...args: unknown[]) => Promise<Reply>

function start(on: TestPc) {
  pc = on
  pickFolder = vi.fn(async (): Promise<string | null> => null)
  pickFile = vi.fn(async (): Promise<string | null> => null)
  setup = buildChannels({
    status: { version: '0.5.0', schemaVersion: 4, state: 'ready' },
    db: pc.db,
    logger: pc.logger,
    quit: () => undefined,
    clock: () => pc.time.now,
    backups: { dataDir: pc.dataDir, dbFile: pc.dbFile, backupsDir: pc.backupsDir, disk: pc.disk, pickFolder, pickFile }
  })
  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  registerChannels(setup.definitions, {
    ipc: { handle: (name, listener) => void handlers.set(name, listener) },
    logger: pc.logger,
    getSession: setup.getSession,
    isTrustedSender: () => true,
    onDenied: setup.onDenied,
    gate: setup.gate
  })
  call = async (name, ...args) => {
    const handler = handlers.get(name)
    expect(handler, `falta el canal ${name}`).toBeDefined()
    return (await handler!({}, ...args)) as Reply
  }
}
beforeEach(() => {
  start(testPc())
  setup.sessions!.start({ userId: ADMIN_ID, role: 'admin', mustChangePassword: false })
})
afterEach(() => pc.close())
const TOKEN = '3f1b6c1e-6a55-4a0e-9b0c-6f7a3a1c9d10'

describe('canales backup:* (005 CA3, CA4, CA7)', () => {
  it('copia, lista, abre y descarta; cancelar el selector no es un error', async () => {
    expect((await call('backup:copy')).data).toEqual({ status: 'cancelled' })
    expect((await call('backup:open', { from: 'file' })).data).toEqual({ status: 'cancelled' })
    pickFolder.mockResolvedValue(pc.usb)
    expect((await call('backup:copy')).data).toEqual({ status: 'ok', name: 'Refaccionaria 2026-12-23 085200.sqlite', folder: pc.usb, counts: 'yes' })
    const file = backupFileName(4, new Date(2026, 11, 20, 9, 3), 'daily')
    copyFileSync(fixture(4), join(pc.backupsDir, file))
    expect((await call('backup:overview')).data).toMatchObject({ usb: { by: 'Admin Prueba' }, due: false, items: [{ file, kind: 'daily' }] })
    const opened = await call('backup:open', { from: 'list', file })
    expect(opened.data).toMatchObject({ status: 'ready', brings: { products: 3, users: 2, sales: 0 }, now: { products: 3, users: 2, sales: 0 } })
    const token = opened.data!.token
    expect(await call('backup:discard', { token })).toEqual({ ok: true, data: null })
    expect((await call('backup:restore', { token, password: 'x' })).data).toEqual({ status: 'expired' })
  })

  it('las entradas son estrictas y ninguna acepta rutas ni campos de más (TM5)', async () => {
    const bad: [string, ...unknown[]][] = [
      ['backup:overview', {}],
      ['backup:copy', { folder: 'E:/' }],
      ['backup:copy', 'E:/'],
      ['backup:open'],
      ['backup:open', { from: 'file', path: 'E:/x.sqlite' }],
      ['backup:open', { from: 'list' }],
      ['backup:open', { from: 'list', file: '' }],
      ['backup:open', { from: 'list', file: 'x'.repeat(121) }],
      ['backup:open', { from: 'usb' }],
      ['backup:restore', { token: 'x', password: 'x' }],
      ['backup:restore', { token: TOKEN }],
      ['backup:restore', { token: TOKEN, password: 'x'.repeat(129) }],
      ['backup:restore', { token: TOKEN, password: 'x', name: 'Otro' }],
      ['backup:discard', {}],
      ['setup:open-backup', { path: 'E:/x.sqlite' }],
      ['setup:restore', { token: TOKEN, password: 'x' }],
      ['setup:restore', { token: TOKEN, password: 'x', name: 'x'.repeat(41) }]
    ]
    for (const [name, ...args] of bad) expect(await call(name, ...args), `${name} ${JSON.stringify(args).slice(0, 80)}`).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } })
    expect(pickFolder).not.toHaveBeenCalled()
    expect(pickFile).not.toHaveBeenCalled()
  })

  it('un nombre con ruta o fuera de la lista se rechaza (TM5)', async () => {
    copyFileSync(fixture(4), join(pc.dir, 'fuera.sqlite'))
    for (const file of ['..\\fuera.sqlite', '../fuera.sqlite', join(pc.dir, 'fuera.sqlite').slice(-120), 'refaccionaria.sqlite']) expect((await call('backup:open', { from: 'list', file })).data).toEqual({ status: 'rejected', reason: 'unreadable' })
  })

  it('ninguna salida lleva rutas, salvo la carpeta elegida al copiar', async () => {
    pickFolder.mockResolvedValue(pc.usb)
    pickFile.mockResolvedValue(join(pc.usb, 'nada.sqlite'))
    await call('backup:copy')
    const file = backupFileName(4, new Date(2026, 11, 20, 9, 3), 'daily')
    copyFileSync(fixture(4), join(pc.backupsDir, file))
    const all = JSON.stringify([await call('backup:overview'), await call('backup:open', { from: 'file' }), await call('backup:open', { from: 'list', file })])
    expect(all).not.toContain('refaccionaria-pc-')
    expect(all).not.toMatch(/[a-z]:[\\/]/i)
  })
})

describe('canales setup:* (005 CA10, TM2)', () => {
  it('con perfiles creados responden not-allowed, no abren el selector y dejan access.denied', async () => {
    setup.sessions!.end()
    expect((await call('setup:open-backup')).data).toEqual({ status: 'not-allowed' })
    expect((await call('setup:restore', { token: TOKEN, name: 'Admin Prueba', password: 'x' })).data).toEqual({ status: 'not-allowed' })
    expect(pickFile).not.toHaveBeenCalled()
    expect(pc.events('access.denied').map((e) => [e.result, e.detail])).toEqual([
      ['rechazado', { channel: 'setup:open-backup', reason: 'profiles-exist' }],
      ['rechazado', { channel: 'setup:restore', reason: 'profiles-exist' }]
    ])
    expect(pc.logs.filter((l) => l.message === 'access.denied')).toHaveLength(2)
  })

  it('sin perfiles abren el archivo elegido y no dicen qué hay hoy', async () => {
    pc.close()
    const fresh = testPc({ schema: null })
    await migrate(fresh.db, bundledMigrations())
    start(fresh)
    expect((await call('setup:open-backup')).data).toEqual({ status: 'cancelled' })
    const file = join(pc.usb, 'copia.sqlite')
    copyFileSync(fixture(4), file)
    pickFile.mockResolvedValue(file)
    const opened = await call('setup:open-backup')
    expect(opened.data).toMatchObject({ status: 'ready', brings: { products: 3, users: 2, sales: 0 } })
    expect(opened.data).not.toHaveProperty('now')
    // Los canales con sesión siguen cerrados.
    expect(await call('backup:overview')).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } })
    expect(pc.events('access.denied').map((e) => e.detail)).toEqual([{ channel: 'backup:overview', reason: 'role' }])
  })
})
