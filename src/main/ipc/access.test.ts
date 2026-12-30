import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Session } from '@shared/access/policy'
import { CHANNELS } from '@shared/ipc/channels'
import { buildChannels } from '../bootstrap'
import { newId } from '../db/ids'
import { bundledMigrations, migrate } from '../db/migrator'
import type { Logger, LogFields } from '../logging/logger'
import { registerChannels } from './registry'

type Who = 'ninguna' | 'empleado' | 'admin' | 'admin-pendiente'
const WHO: Who[] = ['ninguna', 'empleado', 'admin', 'admin-pendiente']

/**
 * Matriz esperada, escrita a mano (no se deriva de PERMISSIONS): quién puede llamar cada canal.
 * Un canal nuevo en CHANNELS sin fila aquí hace fallar el test.
 */
const PUBLIC: Who[] = WHO
const SESSION: Who[] = ['empleado', 'admin', 'admin-pendiente']
const ADMIN: Who[] = ['admin']
const BOTH: Who[] = ['empleado', 'admin']
const EXPECTED: Record<string, Who[]> = {
  'app:get-status': PUBLIC,
  'app:quit': PUBLIC,
  'auth:get-state': PUBLIC,
  'auth:setup-admin': PUBLIC,
  'auth:login': PUBLIC,
  'auth:logout': SESSION,
  'auth:change-password': SESSION,
  'users:list': ADMIN,
  'users:create': ADMIN,
  'users:set-role': ADMIN,
  'users:set-active': ADMIN,
  'users:reset-password': ADMIN,
  'audit:list': ADMIN,
  'catalog:search': BOTH,
  'catalog:search-inactive': ADMIN,
  'catalog:get': BOTH,
  'catalog:options': BOTH,
  'catalog:next-code': ADMIN,
  'catalog:create-product': ADMIN,
  'catalog:update-product': ADMIN,
  'catalog:set-active': ADMIN,
  'catalog:save-model': ADMIN,
  'catalog:delete-model': ADMIN,
  'catalog:save-category': ADMIN,
  'catalog:delete-category': ADMIN,
  'stock:save-movement': ADMIN,
  'stock:history': ADMIN,
  'sale:quote': BOTH,
  'sale:complete': BOTH,
  'sale:complete-discounted': ADMIN,
  'sale:return': ADMIN,
  'sale:mine': BOTH,
  'sale:list': ADMIN,
  'ledger:get': ADMIN,
  'ledger:list': ADMIN,
  'ledger:save': ADMIN,
  'ledger:remove': ADMIN,
  'backup:overview': ADMIN,
  'backup:copy': ADMIN,
  'backup:open': ADMIN,
  'backup:restore': ADMIN,
  'backup:discard': ADMIN,
  // Públicos, pero solo sirven sin perfiles: con perfiles los rechaza el servicio (005 CA10, TM2).
  'setup:open-backup': PUBLIC,
  'setup:restore': PUBLIC
}

let dir: string
let db: DatabaseSync
const logs: { message: string; fields?: LogFields }[] = []
const logger: Logger = (() => {
  const push = (message: string, fields?: LogFields) => void logs.push({ message, fields })
  return { level: 'debug', debug: push, info: push, warn: push, error: push }
})()

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'refaccionaria-access-'))
  db = new DatabaseSync(join(dir, 'base.sqlite'))
  // Base desechable: sin esperar al disco en cada evento (decenas de rechazos; en el CI pasaba de 5 s).
  db.exec('PRAGMA synchronous = OFF')
  await migrate(db, bundledMigrations(), { backupsDir: join(dir, 'backups') })
  logs.length = 0
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

function insert(name: string, role: 'admin' | 'empleado') {
  const id = newId()
  db.prepare("INSERT INTO users (id, name, name_key, role, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, 'scrypt$x', 1, 1)").run(id, name, name.toLowerCase(), role)
  return id
}

describe('acceso por canal (CA9, CA13, TM2)', () => {
  it('la matriz esperada cubre exactamente CHANNELS', () => {
    expect(Object.keys(EXPECTED).sort()).toEqual([...CHANNELS].sort())
  })

  it('cada canal deja pasar solo a quien la matriz permite; cada rechazo es FORBIDDEN y queda en la bitácora', async () => {
    const none = async () => null
    const setup = buildChannels({
      status: { version: '0.2.0', schemaVersion: 2, state: 'ready' },
      db,
      logger,
      quit: () => undefined,
      backups: { dataDir: dir, dbFile: join(dir, 'base.sqlite'), backupsDir: join(dir, 'backups'), disk: { compare: async () => 'unknown', isNetwork: () => false, freeBytes: () => 0 }, pickFolder: none, pickFile: none }
    })
    const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
    registerChannels(setup.definitions, {
      ipc: { handle: (name, listener) => void handlers.set(name, listener) },
      logger,
      getSession: setup.getSession,
      isTrustedSender: () => true,
      onDenied: setup.onDenied
    })
    expect([...handlers.keys()].sort()).toEqual([...CHANNELS].sort())

    const rosa = insert('Rosa', 'admin')
    const luis = insert('Luis', 'empleado')
    const sessions: Record<Who, Session | null> = {
      ninguna: null,
      empleado: { userId: luis, role: 'empleado', mustChangePassword: false },
      admin: { userId: rosa, role: 'admin', mustChangePassword: false },
      'admin-pendiente': { userId: rosa, role: 'admin', mustChangePassword: true }
    }

    const denied: { channel: string; who: Who }[] = []
    for (const who of WHO) {
      for (const channel of CHANNELS) {
        // Cada llamada parte de la sesión indicada (auth:logout la cierra).
        const session = sessions[who]
        if (session) setup.sessions!.start(session)
        else setup.sessions!.end()
        const result = (await handlers.get(channel)!({})) as { ok: boolean; error?: { code: string } }
        const allowed = EXPECTED[channel]!.includes(who)
        if (allowed) expect(result.error?.code, `${channel} con ${who}`).not.toBe('FORBIDDEN')
        // Con perfiles creados el servicio lo niega a todos, también con sesión de administrador (005 CA10, TM2).
        if (channel === 'setup:open-backup') {
          expect(result, `${channel} con ${who}`).toEqual({ ok: true, data: { status: 'not-allowed' } })
          denied.push({ channel, who })
        } else if (!allowed) {
          expect(result, `${channel} con ${who}`).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } })
          denied.push({ channel, who })
        }
      }
    }

    const events = db.prepare("SELECT actor_user_id, actor_name, result, detail FROM audit_events WHERE action = 'access.denied' ORDER BY id").all() as {
      actor_user_id: string | null
      actor_name: string
      result: string
      detail: string
    }[]
    expect(events).toHaveLength(denied.length)
    events.forEach((event, i) => {
      const { channel, who } = denied[i]!
      expect(event.result).toBe('rechazado')
      expect(JSON.parse(event.detail)).toMatchObject({ channel })
      expect(event.actor_name).toBe(who === 'ninguna' ? 'sin sesión' : who === 'empleado' ? 'Luis' : 'Rosa')
    })
    expect(logs.filter((l) => l.message === 'access.denied')).toHaveLength(denied.length)
  })

  it('si la base no migró, solo existen los canales app:* (como en la 001)', () => {
    const setup = buildChannels({ status: { version: '0.2.0', schemaVersion: 1, state: 'migration-failed' }, logger, quit: () => undefined })
    expect(setup.definitions.map((d) => d.name).sort()).toEqual(['app:get-status', 'app:quit'])
    expect(setup.getSession()).toBeNull()
  })
})
