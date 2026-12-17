import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { appendAudit } from '../../audit/audit-log'
import { bundledMigrations, migrate } from '../../db/migrator'
import type { Logger } from '../../logging/logger'
import { registerChannels } from '../registry'
import { createAuditChannels } from './audit'

const silent: Logger = { level: 'debug', debug: () => undefined, info: () => undefined, warn: () => undefined, error: () => undefined }

let dir: string
let db: DatabaseSync
let call: (name: string, ...args: unknown[]) => Promise<unknown>

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'refaccionaria-audit-ch-'))
  db = new DatabaseSync(join(dir, 'base.sqlite'))
  await migrate(db, bundledMigrations(), { backupsDir: join(dir, 'backups') })
  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  registerChannels(createAuditChannels({ db }), {
    ipc: { handle: (name, listener) => void handlers.set(name, listener) },
    logger: silent,
    getSession: () => ({ userId: 'u-rosa', role: 'admin', mustChangePassword: false }),
    isTrustedSender: () => true
  })
  call = async (name, ...args) => handlers.get(name)!({}, ...args)
  const base = Date.UTC(2026, 11, 14, 9, 0)
  for (let i = 0; i < 3; i++) {
    appendAudit(db, { actorUserId: 'u-rosa', actorName: 'Rosa', action: 'user.role-changed', targetUserId: 'u-luis', targetName: 'Luis', result: 'ok', detail: { from: 'empleado', to: 'admin' } }, base + i)
  }
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

const INVALID = { ok: false, error: { code: 'INVALID_INPUT', operationId: expect.any(String) } }

describe('canal audit:list', () => {
  it('pagina de lo más reciente a lo más antiguo, solo con los campos públicos', async () => {
    const first = (await call('audit:list', { limit: 2 })) as { ok: true; data: { events: Record<string, unknown>[]; next: string } }
    expect(first.ok).toBe(true)
    expect(first.data.events).toHaveLength(2)
    expect(Object.keys(first.data.events[0]!).sort()).toEqual(['action', 'actorName', 'detail', 'id', 'occurredAt', 'result', 'targetName'])
    expect(first.data.events[0]).toMatchObject({ actorName: 'Rosa', action: 'user.role-changed', targetName: 'Luis', result: 'ok', detail: { from: 'empleado', to: 'admin' } })
    const second = (await call('audit:list', { before: first.data.next, limit: 2 })) as { ok: true; data: { events: unknown[]; next: string | null } }
    expect(second.data.events).toHaveLength(1)
    expect(second.data.next).toBeNull()
    expect(await call('audit:list', {})).toMatchObject({ ok: true, data: { next: null } })
    expect(JSON.stringify([first, second])).not.toMatch(/u-rosa|u-luis|actor_user_id|target_user_id|operation/)
  })

  it('rechaza límites fuera de 1–100, ids sin formato y campos de más (TM9)', async () => {
    const cases: unknown[][] = [
      [{ limit: 0 }],
      [{ limit: 101 }],
      [{ limit: 1.5 }],
      [{ limit: '10' }],
      [{ before: 'no-es-un-id' }],
      [{ before: "x' OR 1=1 --" }],
      [{ limit: 10, actor: 'Rosa' }],
      [{ limit: 10 }, 'extra'],
      ['todo']
    ]
    for (const args of cases) expect(await call('audit:list', ...args), JSON.stringify(args)).toEqual(INVALID)
  })
})
