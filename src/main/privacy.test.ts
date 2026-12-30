import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildChannels } from './bootstrap'
import { bundledMigrations, migrate } from './db/migrator'
import { registerChannels } from './ipc/registry'
import { createLogger, LOG_FILE } from './logging/logger'

// Marcas fáciles de buscar en el log, la base y la bitácora.
const ADMIN = 'Zacarías Marcado'
const EMPLOYEE = 'Quintín Marcado'
const ADMIN_PW = 'ClaveMarcada-Adm1n'
const TEMP_PW = 'ClaveMarcada-Temp1'
const NEW_PW = 'ClaveMarcada-Nueva1'
const WRONG_PW = 'ClaveMarcada-Mala1'

let dir: string
let db: DatabaseSync

/** Un identificador al azar puede traer «1357», y la hora, «1.357»: se quitan antes de buscar cifras. */
const withoutNoise = (text: string) =>
  text.replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/g, '<id>').replace(/"timestamp":"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z"/g, '"timestamp":"<hora>"')

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'refaccionaria-privacidad-'))
  db = new DatabaseSync(join(dir, 'base.sqlite'))
  await migrate(db, bundledMigrations(), { backupsDir: join(dir, 'backups') })
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

describe('privacidad del log, la base y la bitácora (CA10, CA13, TM5)', () => {
  it('ni los nombres ni las contraseñas llegan a app.log; las contraseñas tampoco a la base ni a la bitácora', async () => {
    const logger = createLogger({ dir: join(dir, 'logs'), level: 'debug' })
    const setup = buildChannels({ status: { version: '0.2.0', schemaVersion: 2, state: 'ready' }, db, logger, quit: () => undefined })
    const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
    registerChannels(setup.definitions, {
      ipc: { handle: (name, listener) => void handlers.set(name, listener) },
      logger,
      getSession: setup.getSession,
      isTrustedSender: () => true,
      onDenied: setup.onDenied
    })
    const call = async (name: string, input?: unknown) => (await handlers.get(name)!({}, ...(input === undefined ? [] : [input]))) as { ok: boolean; data?: Record<string, unknown> }

    expect((await call('auth:setup-admin', { name: ADMIN, password: ADMIN_PW, confirmation: ADMIN_PW })).data).toEqual({ status: 'ok' })
    const created = await call('users:create', { name: EMPLOYEE, role: 'empleado', temporaryPassword: TEMP_PW })
    const employeeId = created.data!.id as string
    await call('users:reset-password', { userId: employeeId, temporaryPassword: TEMP_PW })
    await call('auth:logout')
    expect((await call('auth:login', { userId: employeeId, password: WRONG_PW })).data).toEqual({ status: 'wrong-password' })
    expect((await call('auth:login', { userId: employeeId, password: TEMP_PW })).data).toEqual({ status: 'ok', mustChangePassword: true })
    await call('users:list') // rechazado: deja access.denied
    expect((await call('auth:change-password', { password: NEW_PW, confirmation: NEW_PW })).data).toEqual({ status: 'ok' })
    await call('auth:change-password', { current: WRONG_PW, password: NEW_PW, confirmation: NEW_PW })
    await call('auth:logout')

    const log = readdirSync(join(dir, 'logs'))
      .map((f) => readFileSync(join(dir, 'logs', f), 'utf8'))
      .join('\n')
    expect(log).toContain('auth.login.failed')
    expect(log).toContain('access.denied')
    for (const secret of [ADMIN, EMPLOYEE, 'Zacarías', 'Quintín', 'Marcado', ADMIN_PW, TEMP_PW, NEW_PW, WRONG_PW]) expect(log, secret).not.toContain(secret)
    expect(readFileSync(join(dir, 'logs', LOG_FILE), 'utf8').length).toBeGreaterThan(0)

    // La base completa (tablas, bitácora y páginas libres) no contiene ninguna contraseña.
    const audit = JSON.stringify(db.prepare('SELECT * FROM audit_events').all())
    expect(audit).toContain(EMPLOYEE)
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    const files = readdirSync(dir).filter((f) => f.startsWith('base.sqlite'))
    const raw = Buffer.concat(files.map((f) => readFileSync(join(dir, f))))
    for (const secret of [ADMIN_PW, TEMP_PW, NEW_PW, WRONG_PW]) {
      expect(audit, secret).not.toContain(secret)
      expect(raw.includes(Buffer.from(secret)), secret).toBe(false)
    }
    // Varios hashes scrypt (N = 2^17) a propósito lentos: el mismo margen que passwords.test.ts.
  }, 30_000)

  it('los textos, importes y búsquedas del catálogo no llegan a app.log (003 CA14; 004 CA13, TM9)', async () => {
    const logger = createLogger({ dir: join(dir, 'logs'), level: 'debug' })
    const setup = buildChannels({ status: { version: '0.3.0', schemaVersion: 4, state: 'ready' }, db, logger, quit: () => undefined })
    const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
    registerChannels(setup.definitions, {
      ipc: { handle: (name, listener) => void handlers.set(name, listener) },
      logger,
      getSession: setup.getSession,
      isTrustedSender: () => true,
      onDenied: setup.onDenied
    })
    db.prepare("INSERT INTO users (id, name, name_key, role, password_hash, created_at, updated_at) VALUES ('u1', 'Rosa', 'rosa', 'admin', 'x', 1, 1)").run()
    setup.sessions!.start({ userId: 'u1', role: 'admin', mustChangePassword: false })
    const call = async (name: string, input?: unknown) => {
      const result = (await handlers.get(name)!({}, ...(input === undefined ? [] : [input]))) as { ok: boolean; data: { status: string; id: string } }
      expect(result.ok, name).toBe(true)
      return result.data
    }
    const model = await call('catalog:save-model', { kind: 'moto', make: 'MarcaMarcada', name: 'ModeloMarcado' })
    const category = await call('catalog:save-category', { name: 'CategoriaMarcada' })
    const product = {
      code: 'CodigoMarcado',
      name: 'NombreMarcado',
      categoryId: category.id,
      partNumber: 'ParteMarcada',
      brand: 'PiezaMarcada',
      size: 'MedidaMarcada',
      location: 'AnaquelMarcado',
      notes: 'NotaMarcada',
      price: '7654.32',
      cost: '6543.21',
      unit: 'litro',
      minimum: '1.357',
      universal: false,
      fitments: [{ modelId: model.id, yearFrom: null, yearTo: null }]
    }
    const { id: productId } = await call('catalog:create-product', { product, accepted: false })
    await call('catalog:create-product', { product, accepted: false }) // rechazado: repetido
    await call('catalog:update-product', { productId, product: { ...product, price: '8765.43', name: 'NombreMarcado2' }, accepted: false })
    await call('catalog:search', { text: 'BusquedaMarcada' })
    const move = (id: string, movement: object) => call('stock:save-movement', { id: `019b4000-0000-7000-8000-0000000000${id}`, productId, accepted: true, movement })
    await move('f1', { kind: 'entrada', quantity: '4321.987', cost: '9876.54', note: 'NotaMarcadaEntrada' })
    await move('f2', { kind: 'otro', quantity: '1234.567', note: 'NotaMarcadaAjuste' })
    await call('stock:history', { productId })
    await call('catalog:delete-model', { modelId: model.id }) // rechazado: en uso

    const log = readFileSync(join(dir, 'logs', LOG_FILE), 'utf8')
    for (const message of ['product.created', 'product.created.rejected', 'product.price-changed', 'product.updated', 'model.created', 'category.created', 'model.deleted.rejected', 'stock.entry', 'stock.adjusted']) expect(log).toContain(`"${message}"`)
    // Solo se quitan identificadores y horas completos: una cifra suelta o dentro de otro texto se sigue viendo.
    expect(withoutNoise('a9db8c62-1357-45a2-9b4e-0b4918765730 y 1357')).toBe('<id> y 1357')
    expect(withoutNoise('{"timestamp":"2026-12-28T16:08:01.357Z","x":"1.357"}')).toBe('{"timestamp":"<hora>","x":"1.357"}')
    const readable = withoutNoise(log)
    expect(readable).toContain('"timestamp":"<hora>"')
    expect(readable).toContain('"operation_id":"<id>"')
    for (const secret of ['arcad', '7654', '765432', '6543', '654321', '8765', '876543', '1357', '1.357', '4321', '9876', '1234', '3087']) expect(readable, secret).not.toContain(secret)
    expect(JSON.stringify(db.prepare('SELECT * FROM audit_events').all())).toContain('NombreMarcado')
  })

  it('una venta no deja importes, piezas ni números en app.log; uno del largo de una tarjeta, en ningún lado (008 CA13, TM7)', async () => {
    const logger = createLogger({ dir: join(dir, 'logs'), level: 'debug' })
    const setup = buildChannels({ status: { version: '0.9.0', schemaVersion: 6, state: 'ready' }, db, logger, quit: () => undefined })
    const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
    registerChannels(setup.definitions, {
      ipc: { handle: (name, listener) => void handlers.set(name, listener) },
      logger,
      getSession: setup.getSession,
      isTrustedSender: () => true,
      onDenied: setup.onDenied
    })
    db.prepare("INSERT INTO users (id, name, name_key, role, password_hash, created_at, updated_at) VALUES ('u1', 'Rosa', 'rosa', 'admin', 'x', 1, 1)").run()
    setup.sessions!.start({ userId: 'u1', role: 'admin', mustChangePassword: false })
    const call = async (name: string, input: unknown) => (await handlers.get(name)!({}, input)) as { ok: boolean; data: Record<string, unknown> & { status: string; id: string } }
    const category = (await call('catalog:save-category', { name: 'Prueba' })).data.id
    const product = { code: 'CodigoMarcado', name: 'NombreMarcado', categoryId: category, partNumber: '', brand: '', size: '', location: '', notes: '', price: '7654.32', cost: '', unit: 'pieza', minimum: '', universal: false, fitments: [] }
    const { id: productId } = (await call('catalog:create-product', { product, accepted: true })).data
    await call('stock:save-movement', { id: '019b4000-0000-7000-8000-0000000000f1', productId, accepted: true, movement: { kind: 'conteo', quantity: '50', note: '' } })
    const CARD = '4152313398765432'
    const sell = async (n: number, priceCents: number, payment: object) =>
      (await call('sale:complete-discounted', { id: `019b4000-0000-7000-8000-0000000000a${n}`, lines: [{ productId, quantity: '1', seenPriceCents: 765_432, priceCents }], payment })).data
    expect(await sell(1, 543_219, { method: 'tarjeta', operationNumber: CARD })).toMatchObject({ status: 'invalid' })
    expect(await sell(1, 543_219, { method: 'tarjeta', operationNumber: '84512067331' })).toMatchObject({ status: 'ok' })
    expect(await sell(2, 543_219, { method: 'tarjeta', operationNumber: '84512067331' })).toMatchObject({ status: 'operation-used' })
    expect(await sell(3, 543_219, { method: 'efectivo', received: '9876.54' })).toMatchObject({ status: 'ok' })
    await call('sale:list', { search: CARD })
    await call('sale:list', { search: '84512067331' })
    const back = async (n: number, reason: string) =>
      (await call('sale:return', { kind: 'devolucion', id: `019b4000-0000-7000-8000-0000000000b${n}`, folio: n, lines: [{ position: 1, quantity: '1', condition: 'buena' }], reason })).data
    for (const reason of [`Tarjeta ${CARD}`, `Tarjeta ${CARD.replace(/(.{4})(?=.)/g, '$1 ')}`]) expect(await back(1, reason)).toMatchObject({ status: 'invalid' })
    expect(await back(1, 'MotivoMarcado')).toMatchObject({ status: 'ok', refundCents: 543_219 })

    const entry = (over: object = {}) => ({ kind: 'gasto', category: 'renta', date: '2026-12-01', concept: 'ConceptoMarcado', amount: '4321.09', method: 'efectivo', ...over })
    const LEDGER = '019b4000-0000-7000-8000-0000000000c1'
    for (const text of [`Pago ${CARD}`, `Pago ${CARD.replace(/(.{4})(?=.)/g, '$1 ')}`]) expect((await call('ledger:save', { id: LEDGER, entry: entry({ concept: text }) })).data).toMatchObject({ status: 'invalid' })
    expect((await call('ledger:save', { id: LEDGER, entry: entry() })).data).toEqual({ status: 'ok' })
    expect((await call('ledger:remove', { id: '019b4000-0000-7000-8000-0000000000c2', entryId: LEDGER, version: 1, reason: `Era de ${CARD}` })).data).toMatchObject({ status: 'invalid' })
    expect((await call('ledger:remove', { id: '019b4000-0000-7000-8000-0000000000c2', entryId: LEDGER, version: 1, reason: 'BajaMarcada' })).data).toEqual({ status: 'ok' })
    await call('ledger:get', { from: '2026-12-01', to: '2026-12-01' })

    const log = withoutNoise(readFileSync(join(dir, 'logs', LOG_FILE), 'utf8'))
    for (const message of ['sale.completed', 'expense.created', 'expense.removed', 'ledger.rejected', 'sale.rejected', 'sale.returned', 'sale.return-rejected']) expect(log).toContain(`"${message}"`)
    for (const secret of ['Marcado', '7654', '765432', '5432', '543219', '5,432', '4321', '432109', 'BajaMarcada', '9876', '987654', '84512067331', CARD, CARD.slice(0, 6), CARD.slice(-4)]) expect(log, secret).not.toContain(secret)
    expect(JSON.stringify(db.prepare('SELECT * FROM audit_events').all())).toContain('84512067331')
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    const raw = Buffer.concat(readdirSync(dir).filter((f) => f.startsWith('base.sqlite')).map((f) => readFileSync(join(dir, f))))
    expect(raw.includes(Buffer.from('84512067331'))).toBe(true)
    for (const kept of ['MotivoMarcado', 'ConceptoMarcado', 'BajaMarcada']) expect(raw.includes(Buffer.from(kept)), kept).toBe(true)
    for (const card of [CARD, '4152 3133']) expect(raw.includes(Buffer.from(card)), card).toBe(false)
  })

  it('copiar, fallar, restaurar y rechazar no dejan rutas, archivos de la USB ni contraseñas (005 CA14, TM10)', async () => {
    const logger = createLogger({ dir: join(dir, 'logs'), level: 'debug' })
    const usb = join(dir, 'CarpetaMarcada')
    mkdirSync(usb)
    writeFileSync(join(usb, 'ArchivoMarcado.sqlite'), 'no es una base')
    const network = { on: false }
    const picked: { folder: string | null; file: string | null } = { folder: usb, file: join(usb, 'ArchivoMarcado.sqlite') }
    db.exec('PRAGMA journal_mode = WAL')
    const setup = buildChannels({
      status: { version: '0.5.0', schemaVersion: 4, state: 'ready' },
      db,
      logger,
      quit: () => undefined,
      backups: {
        dataDir: dir,
        dbFile: join(dir, 'base.sqlite'),
        backupsDir: join(dir, 'backups'),
        disk: { compare: async () => 'other', isNetwork: () => network.on, freeBytes: () => 1e12 },
        pickFolder: async () => picked.folder,
        pickFile: async () => picked.file
      }
    })
    const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
    registerChannels(setup.definitions, {
      ipc: { handle: (name, listener) => void handlers.set(name, listener) },
      logger,
      getSession: setup.getSession,
      isTrustedSender: () => true,
      onDenied: setup.onDenied,
      gate: setup.gate
    })
    const call = async (name: string, input?: unknown) => {
      const result = (await handlers.get(name)!({}, ...(input === undefined ? [] : [input]))) as { ok: boolean; data: Record<string, unknown> }
      expect(result.ok, name).toBe(true)
      return result.data
    }

    await call('auth:setup-admin', { name: ADMIN, password: ADMIN_PW, confirmation: ADMIN_PW })
    expect(await setup.runDaily!()).toBe('done')
    expect(await call('backup:copy')).toMatchObject({ status: 'ok' })
    network.on = true
    expect(await call('backup:copy')).toEqual({ status: 'failed', reason: 'network' })
    expect(await call('backup:open', { from: 'file' })).toEqual({ status: 'rejected', reason: 'network' })
    network.on = false
    expect(await call('backup:open', { from: 'file' })).toEqual({ status: 'rejected', reason: 'not-backup' })
    picked.file = join(usb, readdirSync(usb).find((f) => f.startsWith('Refaccionaria '))!)
    const { token } = await call('backup:open', { from: 'file' })
    expect(await call('backup:restore', { token, password: WRONG_PW })).toEqual({ status: 'wrong-password' })
    expect(await call('backup:restore', { token, password: ADMIN_PW })).toEqual({ status: 'ok' })

    const log = readFileSync(join(dir, 'logs', LOG_FILE), 'utf8')
    for (const message of ['backup.created', 'backup.usb.created', 'backup.usb.failed', 'restore.rejected', 'restore.done']) expect(log).toContain(`"${message}"`)
    const audit = JSON.stringify(db.prepare('SELECT * FROM audit_events').all())
    for (const action of ['backup.usb-copied', 'backup.restored']) expect(audit).toContain(action)
    for (const secret of ['CarpetaMarcada', 'ArchivoMarcado', 'Refaccionaria 20', '.sqlite', 'refaccionaria-privacidad-', ADMIN_PW, WRONG_PW]) {
      expect(log, secret).not.toContain(secret)
      expect(audit, secret).not.toContain(secret)
    }
    for (const secret of [ADMIN, 'Zacarías', 'Marcado']) expect(log, secret).not.toContain(secret)
  }, 30_000)
})
