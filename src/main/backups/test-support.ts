import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createSessionStore } from '../auth/session'
import { openDatabase } from '../db/connection'
import type { LogFields, Logger } from '../logging/logger'
import type { Disk } from './disk'

/** Solo para tests de respaldos: una PC de mentira con la base de referencia de la 0.4.1. */
export const ADMIN_ID = '00000000-0000-7000-8000-000000000001'
export const EMPLOYEE_ID = '00000000-0000-7000-8000-000000000002'
export const DAY = 24 * 60 * 60 * 1000
export const fixture = (n: number) => resolve(import.meta.dirname, `../../../test/fixtures/schema-${n}.sqlite`)

export function recordingLogger() {
  const logs: { level: string; message: string; fields?: LogFields }[] = []
  const at = (level: string) => (message: string, fields?: LogFields) => void logs.push({ level, message, fields })
  const logger: Logger = { level: 'debug', debug: at('debug'), info: at('info'), warn: at('warn'), error: at('error') }
  return { logger, logs }
}

export interface FakeDisk extends Disk {
  answer: Awaited<ReturnType<Disk['compare']>>
  network: boolean
  free: number
}

export function testPc(options: { schema?: number | null } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'refaccionaria-pc-'))
  const dataDir = join(dir, 'data')
  const backupsDir = join(dir, 'backups')
  const usb = join(dir, 'usb')
  for (const d of [dataDir, backupsDir, usb]) mkdirSync(d)
  const dbFile = join(dataDir, 'refaccionaria.sqlite')
  if (options.schema !== null) copyFileSync(fixture(options.schema ?? 4), dbFile)
  const db = openDatabase(dbFile)
  const { logger, logs } = recordingLogger()
  const sessions = createSessionStore()
  const time = { now: new Date(2026, 11, 23, 8, 52).getTime() }
  const disk: FakeDisk = {
    answer: 'other',
    network: false,
    free: 1e12,
    compare: async () => disk.answer,
    isNetwork: () => disk.network,
    freeBytes: () => disk.free
  }
  const events = (action?: string) =>
    (db.prepare('SELECT actor_user_id, actor_name, action, result, detail FROM audit_events ORDER BY rowid').all() as unknown as { actor_user_id: string | null; actor_name: string; action: string; result: string; detail: string | null }[])
      .map((e) => ({ ...e, detail: e.detail === null ? null : (JSON.parse(e.detail) as Record<string, unknown>) }))
      .filter((e) => !action || e.action === action)
  const meta = (key: string) => (db.prepare('SELECT value FROM app_meta WHERE key = ?').get(key) as { value: string } | undefined)?.value
  const setMeta = (key: string, value: string) => void db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value)
  const login = () => sessions.start({ userId: ADMIN_ID, role: 'admin', mustChangePassword: false })
  const close = () => {
    try {
      db.close()
    } catch {
      // ya estaba cerrada
    }
    rmSync(dir, { recursive: true, force: true })
  }
  return { dir, dataDir, backupsDir, usb, dbFile, db, logger, logs, sessions, time, disk, events, meta, setMeta, login, close }
}
export type TestPc = ReturnType<typeof testPc>
