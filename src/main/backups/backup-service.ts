import { existsSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { CLOCK_TOLERANCE_MS, type BackupFailure, type BackupOverview, type CopyResult } from '@shared/schemas/backups'
import { appendAudit } from '../audit/audit-log'
import type { SessionStore } from '../auth/session'
import { backupDatabase, createCopy, listBackups, rotateDaily } from '../db/backup'
import { inTransaction } from '../db/transaction'
import type { Logger } from '../logging/logger'
import { databaseBytes } from './backup-file'
import { failureReason, type Disk, type DiskAnswer } from './disk'

export const COPY_DUE_MS = 7 * 24 * 60 * 60 * 1000
export const PROGRAM_ACTOR = 'programa'
export const USB_COPY_KEY = 'usb_copy_last'

/**
 * Turno único de copiar, abrir y restaurar (005): quien llega mientras otro lo tiene recibe `busy`
 * sin esperar. Solo el respaldo diario, que nadie está mirando, espera su turno.
 */
export interface Turn {
  tryRun<T>(fn: () => Promise<T>): Promise<T | { status: 'busy' }>
  run<T>(fn: () => Promise<T>): Promise<T>
  /** `null` si no hay nada en curso; si no, se cumple cuando termina. */
  idle(): Promise<unknown> | null
}

export function createTurn(): Turn {
  let active = 0
  let last: Promise<unknown> = Promise.resolve()
  const take = <T>(fn: () => Promise<T>): Promise<T> => {
    active++
    const result = last.then(fn).finally(() => void active--)
    last = result.catch(() => undefined)
    return result
  }
  return { tryRun: (fn) => (active > 0 ? Promise.resolve({ status: 'busy' as const }) : take(fn)), run: take, idle: () => (active > 0 ? last : null) }
}

export interface OperationContext {
  operationId?: string
}

export interface BackupServiceDeps {
  db: DatabaseSync
  sessions: SessionStore
  logger: Logger
  clock?: () => number
  dataDir: string
  backupsDir: string
  disk: Disk
  turn: Turn
  /** Inyectable para simular fallas en los tests. */
  copy?: typeof createCopy
}

export interface BackupService {
  /** Hace el respaldo de hoy si falta (CA1). Se llama al abrir y cada minuto. */
  runDaily(): Promise<'done' | 'not-needed' | 'failed'>
  overview(): BackupOverview
  copyToUsb(pickFolder: () => Promise<string | null>, ctx: OperationContext): Promise<CopyResult>
}

type Counts = Extract<CopyResult, { status: 'ok' }>['counts']
const COUNTS: Record<DiskAnswer, Counts> = { other: 'yes', same: 'same-disk', unknown: 'unknown-disk' }
const pad = (n: number) => String(n).padStart(2, '0')
const localDay = (ms: number) => new Date(ms).toDateString()

export function schemaVersionOf(db: DatabaseSync): number {
  return (db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get() as { v: number | null }).v ?? 0
}

export function readUsbCopy(db: DatabaseSync): { at: number; by: string } | null {
  const row = db.prepare('SELECT value FROM app_meta WHERE key = ?').get(USB_COPY_KEY) as { value: string } | undefined
  try {
    const { at, by } = JSON.parse(row?.value ?? 'null') as { at: unknown; by: unknown }
    return typeof at === 'number' && typeof by === 'string' ? { at, by } : null
  } catch {
    return null
  }
}

export function createBackupService(deps: BackupServiceDeps): BackupService {
  const { db, logger, disk, turn, backupsDir, dataDir } = deps
  const clock = deps.clock ?? Date.now
  const copy = deps.copy ?? createCopy
  let dailyFailure: { day: string; reason: BackupFailure } | null = null

  /** Una carpeta de respaldos ilegible no impide ver el estado ni avisar que el diario falla. */
  const saved = () => {
    try {
      return listBackups(backupsDir)
    } catch {
      return []
    }
  }
  const hasProfiles = () => db.prepare('SELECT 1 FROM users LIMIT 1').get() !== undefined
  const todays = (now: number) => saved().find((b) => b.kind === 'daily' && localDay(b.at) === localDay(now))
  const needsDaily = () => {
    const now = clock()
    return hasProfiles() && dailyFailure?.day !== localDay(now) && !todays(now)
  }
  const assertSpace = (folder: string) => {
    if (disk.freeBytes(folder) < 1.1 * databaseBytes(db)) throw Object.assign(new Error('Sin espacio'), { code: 'ENOSPC' })
  }

  /** `Refaccionaria AAAA-MM-DD HHmmss.sqlite`, o « (2)», « (3)»… si ya existe: nunca reemplaza. */
  function freeName(folder: string, now: number): string {
    const d = new Date(now)
    const base = `Refaccionaria ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
    for (let n = 1; ; n++) {
      const name = n === 1 ? `${base}.sqlite` : `${base} (${n}).sqlite`
      if (!existsSync(join(folder, name))) return name
    }
  }

  async function daily(): Promise<'done' | 'not-needed' | 'failed'> {
    if (!needsDaily()) return 'not-needed'
    const now = clock()
    let made: string
    try {
      assertSpace(dataDir)
      const schemaVersion = schemaVersionOf(db)
      made = basename(await backupDatabase(db, backupsDir, schemaVersion, new Date(now), 'daily', copy))
      dailyFailure = null
      logger.info('backup.created', { context: { kind: 'daily', schemaVersion } })
    } catch (error) {
      const reason = failureReason(error, true)
      dailyFailure = { day: localDay(now), reason }
      logger.error('backup.failed', { context: { kind: 'daily', reason } })
      try {
        inTransaction(db, () => appendAudit(db, { actorUserId: null, actorName: PROGRAM_ACTOR, action: 'backup.daily', result: 'rechazado', detail: { reason } }, now))
      } catch {
        // Con el disco lleno tampoco hay dónde escribir el evento: queda en el log.
        logger.error('backup.audit-failed', { context: { kind: 'daily' } })
      }
      return 'failed'
    }
    try {
      const removed = rotateDaily(backupsDir, made).length
      if (removed > 0) logger.info('backup.rotated', { context: { removed } })
    } catch {
      logger.warn('backup.rotate-failed')
    }
    return 'done'
  }

  return {
    runDaily: async () => (needsDaily() ? turn.run(daily) : 'not-needed'),

    overview() {
      const now = clock()
      const usb = readUsbCopy(db)
      const oldestAdmin = (db.prepare("SELECT MIN(created_at) AS at FROM users WHERE role = 'admin'").get() as { at: number | null }).at
      const today = todays(now)
      return {
        usb,
        // Una copia de una fecha que no ha llegado se hizo con el reloj mal: no puede callar el aviso.
        due: now - (usb?.at ?? oldestAdmin ?? now) > COPY_DUE_MS || (usb !== null && usb.at - now > CLOCK_TOLERANCE_MS),
        today: today ? { at: today.at } : null,
        dailyFailure: today ? null : (dailyFailure?.reason ?? null),
        items: saved()
      }
    },

    copyToUsb: (pickFolder, ctx) =>
      turn.tryRun(async (): Promise<CopyResult> => {
        const session = deps.sessions.get()
        const actor = session ? (db.prepare('SELECT id, name FROM users WHERE id = ?').get(session.userId) as { id: string; name: string } | undefined) : undefined
        if (!actor) throw new Error('Sin sesión')
        const folder = await pickFolder()
        if (folder === null) return { status: 'cancelled' }

        const at = clock()
        const record = (result: 'ok' | 'rechazado', detail: Record<string, unknown>) =>
          appendAudit(db, { operationId: ctx.operationId, actorUserId: actor.id, actorName: actor.name, action: 'backup.usb-copied', result, detail }, clock())
        /** Con el disco de la PC lleno no hay dónde anotar: el resultado de la copia no se pierde por eso. */
        const note = (write: () => void): boolean => {
          try {
            inTransaction(db, write)
            return true
          } catch {
            logger.error('backup.audit-failed', { operationId: ctx.operationId, actorId: actor.id, context: { kind: 'usb' } })
            return false
          }
        }
        const failed = (reason: BackupFailure): CopyResult => {
          logger.warn('backup.usb.failed', { operationId: ctx.operationId, actorId: actor.id, context: { reason } })
          note(() => record('rechazado', { reason, backupAt: at }))
          return { status: 'failed', reason }
        }
        if (disk.isNetwork(folder)) return failed('network')

        let name: string
        let counts: Counts
        try {
          if (!existsSync(folder)) return failed('disconnected')
          assertSpace(folder)
          name = freeName(folder, at)
          await copy(db, join(folder, name), { at, kind: 'usb', by: actor.name })
          counts = COUNTS[await disk.compare(dataDir, folder)]
        } catch (error) {
          return failed(failureReason(error, existsSync(folder)))
        }
        const noted = note(() => {
          if (counts === 'yes') db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(USB_COPY_KEY, JSON.stringify({ at, by: actor.name }))
          record('ok', { backupAt: at, counts })
        })
        logger.info('backup.usb.created', { operationId: ctx.operationId, actorId: actor.id, context: { counts, schemaVersion: schemaVersionOf(db) } })
        return { status: 'ok', name, folder, counts: counts === 'yes' && !noted ? 'not-noted' : counts }
      })
  }
}
