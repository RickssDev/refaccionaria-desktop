import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { BackupFailure, OpenBackupInput, OpenBackupResult, RejectReason, RestoreResult, SetupOpenResult, SetupRestoreResult } from '@shared/schemas/backups'
import { comparableKey } from '@shared/domain/password-rules'
import { appendAudit } from '../audit/audit-log'
import { LOCK_MS, MAX_FAILED_ATTEMPTS, NO_SESSION_NAME } from '../auth/auth-service'
import { verifyPassword } from '../auth/passwords'
import type { SessionStore } from '../auth/session'
import { backupDatabase, createCopy, listBackups } from '../db/backup'
import { bundledMigrations, type Migration } from '../db/migrator'
import { FOLIO_FLOOR_KEY, lastFolio } from '../sales/sales-service'
import { inTransaction } from '../db/transaction'
import type { ExclusiveGate } from '../ipc/registry'
import type { Logger } from '../logging/logger'
import { cleanPrepared, contents, databaseBytes, prepareBackup, PREPARED_FILE, type PreparedBackup } from './backup-file'
import { readUsbCopy, schemaVersionOf, USB_COPY_KEY, type OperationContext, type Turn } from './backup-service'
import { failureReason, type Disk } from './disk'
import { publishDatabase } from './publish'

const ATTEMPTS_KEY = 'restore_attempts'
const NONCES_KEY = 'support_nonces_used'
/** Lo que se escribe dentro de cada copia y no pertenece a la base en uso. */
const COPY_MARKS = ['backup_created_at', 'backup_kind', 'backup_by', ATTEMPTS_KEY]

export interface RestoreServiceDeps {
  db: DatabaseSync
  sessions: SessionStore
  logger: Logger
  clock?: () => number
  dataDir: string
  /** Archivo de la base viva, donde se publica. */
  dbFile: string
  backupsDir: string
  disk: Disk
  turn: Turn
  gate: ExclusiveGate
  migrations?: Migration[]
  /** Inyectables para los tests. */
  verify?: typeof verifyPassword
  copy?: typeof createCopy
  publish?: typeof publishDatabase
}

type PickFile = () => Promise<string | null>

export interface RestoreService {
  open(input: OpenBackupInput, pickFile: PickFile, ctx: OperationContext): Promise<OpenBackupResult>
  restore(input: { token: string; password: string }, ctx: OperationContext): Promise<RestoreResult>
  discard(input: { token: string }): void
  openOnSetup(pickFile: PickFile, ctx: OperationContext): Promise<SetupOpenResult>
  restoreOnSetup(input: { token: string; name: string; password: string }, ctx: OperationContext): Promise<SetupRestoreResult>
}

interface Opened {
  token: string
  backup: PreparedBackup
  from: 'pc' | 'archivo'
  /** Sesión que lo abrió: si termina, deja de valer. */
  generation: number
}
interface Person {
  id: string
  name: string
  password_hash: string
}

const getMeta = (db: DatabaseSync, key: string) => (db.prepare('SELECT value FROM app_meta WHERE key = ?').get(key) as { value: string } | undefined)?.value
const putMeta = (db: DatabaseSync, key: string, value: string | undefined) => {
  if (value === undefined) db.prepare('DELETE FROM app_meta WHERE key = ?').run(key)
  else db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value)
}
const parse = (text: string | undefined): unknown => {
  try {
    return JSON.parse(text ?? 'null') as unknown
  } catch {
    return null
  }
}
const nonces = (db: DatabaseSync): string[] => {
  const list = parse(getMeta(db, NONCES_KEY))
  return Array.isArray(list) ? list.filter((n): n is string => typeof n === 'string') : []
}

/** Restaurar un respaldo con sesión de administrador o en una PC nueva (005 CA7–CA10, CA12, CA14). */
export function createRestoreService(deps: RestoreServiceDeps): RestoreService {
  const { db, sessions, logger, disk, turn, gate, dataDir, dbFile, backupsDir } = deps
  const clock = deps.clock ?? Date.now
  const migrations = deps.migrations ?? bundledMigrations()
  const verify = deps.verify ?? verifyPassword
  const publish = deps.publish ?? publishDatabase
  const preparedFile = join(dataDir, PREPARED_FILE)
  let opened: Opened | null = null

  /** Nunca falla: con el archivo ocupado, cerrar sesión o una restauración ya hecha no se pierden por eso. */
  const forget = () => {
    opened = null
    try {
      cleanPrepared(dataDir)
    } catch (error) {
      // Se vuelve a intentar al abrir otro respaldo, al salir y al abrir el programa.
      logger.warn('backup.clean-failed', { context: { error: error instanceof Error ? error.name : 'desconocido' } })
    }
  }
  // Es una copia completa y sin cifrar: no se queda al cerrar la sesión ni al crear el primer perfil.
  sessions.onChange(() => {
    if (opened) forget()
  })
  const hasProfiles = () => db.prepare('SELECT 1 FROM users LIMIT 1').get() !== undefined
  const currentPerson = (): Person | undefined => {
    const session = sessions.get()
    return session ? (db.prepare('SELECT id, name, password_hash FROM users WHERE id = ?').get(session.userId) as Person | undefined) : undefined
  }

  /** Rechazos y fallas, en la base actual, con la fecha del respaldo si se conoce (CA14). */
  function reject(ctx: OperationContext, reason: string, backupAt?: number): void {
    const person = currentPerson()
    const write = () =>
      appendAudit(
        db,
        {
          operationId: ctx.operationId,
          actorUserId: person?.id ?? null,
          actorName: person?.name ?? NO_SESSION_NAME,
          action: 'backup.restored',
          result: 'rechazado',
          detail: { reason, ...(backupAt === undefined ? {} : { backupAt }) }
        },
        clock()
      )
    try {
      inTransaction(db, write)
    } catch {
      // Con el disco lleno no hay dónde anotarlo: queda en el log y el motivo llega a la pantalla.
      logger.error('restore.audit-failed', { operationId: ctx.operationId, actorId: person?.id, context: { reason } })
    }
  }

  /** `generation`: la sesión que lo pidió; puede terminar mientras se elige o se comprueba el archivo. */
  async function prepare(source: string | null, from: Opened['from'], generation: number, ctx: OperationContext) {
    forget()
    const result = source === null ? ({ status: 'rejected', reason: 'unreadable' } as const) : from === 'archivo' && disk.isNetwork(source) ? ({ status: 'rejected', reason: 'network' } as const) : await prepareBackup({ source, dataDir, db, migrations, freeBytes: disk.freeBytes })
    if (result.status === 'rejected') {
      const { reason, backupAt } = result as { reason: RejectReason; backupAt?: number }
      logger.warn('restore.rejected', { operationId: ctx.operationId, actorId: sessions.get()?.userId, context: { reason } })
      reject(ctx, reason, backupAt)
      return { status: 'rejected' as const, reason }
    }
    if (sessions.generation() !== generation) {
      forget()
      return { status: 'cancelled' as const }
    }
    const backup: PreparedBackup = result
    opened = { token: randomUUID(), backup, from, generation }
    return { status: 'ready' as const, token: opened.token, at: backup.at, kind: backup.kind, brings: backup.brings }
  }

  /** Segundos de espera que quedan tras 5 fallos; se guardan en la base (CA10, TM3). */
  function attempts(): { count: number; until: number } {
    const saved = parse(getMeta(db, ATTEMPTS_KEY)) as { count?: unknown; until?: unknown } | null
    return { count: typeof saved?.count === 'number' ? saved.count : 0, until: typeof saved?.until === 'number' ? saved.until : 0 }
  }

  async function checkPassword(password: string, stored: string | undefined, ctx: OperationContext, backupAt: number): Promise<RestoreResult | null> {
    const now = clock()
    const before = attempts()
    if (before.until > now) {
      logger.warn('restore.locked', { operationId: ctx.operationId, actorId: sessions.get()?.userId })
      reject(ctx, 'locked', backupAt)
      return { status: 'locked', waitSeconds: Math.ceil((before.until - now) / 1000) }
    }
    // Un nombre que no existe cuesta lo mismo que uno que sí: la respuesta no dice cuál falló.
    const ok = await verify(password, stored ?? 'scrypt$131072$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=')
    if (ok && stored !== undefined) {
      putMeta(db, ATTEMPTS_KEY, undefined)
      return null
    }
    const count = before.count + 1
    const locks = count >= MAX_FAILED_ATTEMPTS
    putMeta(db, ATTEMPTS_KEY, JSON.stringify(locks ? { count: 0, until: now + LOCK_MS } : { count, until: 0 }))
    logger.warn('restore.rejected', { operationId: ctx.operationId, actorId: sessions.get()?.userId, context: { reason: 'wrong-password' } })
    reject(ctx, 'wrong-password', backupAt)
    return locks ? { status: 'locked', waitSeconds: LOCK_MS / 1000 } : { status: 'wrong-password' }
  }

  /**
   * Deja la copia preparada como quedará la base: lo que es de esta PC, la bitácora actual unida a
   * la del respaldo (P15, TM8) y el evento de la restauración, todo en una transacción.
   */
  function finish(target: Opened, actor: Person, newEquipment: boolean, ctx: OperationContext): void {
    const prepared = new DatabaseSync(preparedFile, { allowExtension: false })
    try {
      inTransaction(prepared, () => {
        const { backup } = target
        for (const key of COPY_MARKS) putMeta(prepared, key, undefined)
        const used = [...new Set([...nonces(prepared), ...nonces(db)])]
        putMeta(prepared, NONCES_KEY, used.length > 0 ? JSON.stringify(used) : undefined)
        putMeta(prepared, 'install_id', getMeta(db, 'install_id'))
        // Las ventas que el respaldo no trae conservan su folio en la bitácora: no se repite (008 CA15).
        if (!newEquipment) putMeta(prepared, FOLIO_FLOOR_KEY, String(Math.max(lastFolio(db), lastFolio(prepared)) || '') || undefined)
        if (!newEquipment) putMeta(prepared, USB_COPY_KEY, getMeta(db, USB_COPY_KEY))
        else {
          const last = backup.kind === 'usb' ? { at: backup.at, by: backup.by ?? actor.name } : readUsbCopy(prepared)
          // Una fecha en el futuro apagaría el recordatorio (CA6).
          putMeta(prepared, USB_COPY_KEY, last ? JSON.stringify({ at: Math.min(last.at, clock()), by: last.by }) : undefined)
        }

        const known = prepared.prepare('SELECT 1 FROM audit_events WHERE id = ?')
        const add = prepared.prepare(
          `INSERT INTO audit_events (id, occurred_at, operation_id, actor_user_id, actor_name, action, target_user_id, target_name, result, detail, target_kind, target_id)
           VALUES ($id, $occurred_at, $operation_id, $actor_user_id, $actor_name, $action, $target_user_id, $target_name, $result, $detail, $target_kind, $target_id)`
        )
        const mine = db.prepare('SELECT id, occurred_at, operation_id, actor_user_id, actor_name, action, target_user_id, target_name, result, detail, target_kind, target_id FROM audit_events ORDER BY rowid')
        for (const event of mine.iterate()) if (!known.get(event.id as string)) add.run(Object.fromEntries(Object.entries(event).map(([k, v]) => [`$${k}`, v])))

        appendAudit(
          prepared,
          {
            operationId: ctx.operationId,
            actorUserId: actor.id,
            actorName: actor.name,
            action: 'backup.restored',
            result: 'ok',
            detail: { backupAt: backup.at, kind: backup.kind, from: target.from, ...(newEquipment ? { newEquipment } : {}) }
          },
          clock()
        )
      })
    } finally {
      prepared.close()
    }
  }

  async function apply(target: Opened, actor: Person, newEquipment: boolean, ctx: OperationContext): Promise<SetupRestoreResult> {
    const outcome = await gate.run(ctx.operationId ?? '', async (): Promise<SetupRestoreResult> => {
      if (newEquipment && hasProfiles()) {
        forget()
        return { status: 'not-allowed' }
      }
      if (sessions.generation() !== target.generation) {
        forget()
        return { status: 'expired' }
      }
      try {
        // Su respaldo previo y lo que crecen la copia preparada y la publicada al unir la bitácora.
        const needed = 1.1 * databaseBytes(db) * 3
        if (disk.freeBytes(dataDir) < needed) throw Object.assign(new Error('Sin espacio'), { code: 'ENOSPC' })
        const schemaVersion = schemaVersionOf(db)
        if (!newEquipment) {
          await backupDatabase(db, backupsDir, schemaVersion, new Date(clock()), 'before-restore', deps.copy ?? createCopy)
          logger.info('backup.created', { operationId: ctx.operationId, context: { kind: 'before-restore', schemaVersion } })
        }
        finish(target, actor, newEquipment, ctx)
        await publish(preparedFile, dbFile)
      } catch (error) {
        const reason: BackupFailure = failureReason(error, true)
        logger.error('restore.failed', { operationId: ctx.operationId, actorId: sessions.get()?.userId, context: { reason, error: error instanceof Error ? error.name : 'desconocido' } })
        forget()
        reject(ctx, reason, target.backup.at)
        return { status: 'failed', reason }
      }
      sessions.end()
      forget()
      logger.warn('restore.done', { operationId: ctx.operationId, actorId: actor.id, context: { kind: target.backup.kind, newEquipment } })
      return { status: 'ok' }
    })
    return outcome.status === 'busy' ? { status: 'busy' } : outcome.value
  }

  const valid = (token: string): Opened | null => (opened && opened.token === token && opened.generation === sessions.generation() ? opened : null)

  return {
    open(input, pickFile, ctx) {
      const generation = sessions.generation()
      return turn.tryRun(async (): Promise<OpenBackupResult> => {
        let source: string | null
        if (input.from === 'list') {
          // Solo un nombre que el main ve en su carpeta: nunca una ruta del renderer (TM5).
          source = listBackups(backupsDir).some((b) => b.file === input.file) ? join(backupsDir, input.file) : null
        } else {
          source = await pickFile()
          if (source === null) return { status: 'cancelled' }
        }
        const result = await prepare(source, input.from === 'list' ? 'pc' : 'archivo', generation, ctx)
        return result.status === 'ready' ? { ...result, now: contents(db) } : result
      })
    },

    restore: (input, ctx) =>
      turn.tryRun(async (): Promise<RestoreResult> => {
        const target = valid(input.token)
        const person = currentPerson()
        if (!target || !person) return { status: 'expired' }
        const problem = await checkPassword(input.password, person.password_hash, ctx, target.backup.at)
        if (problem) return problem
        const result = await apply(target, person, false, ctx)
        return result.status === 'not-allowed' ? { status: 'expired' } : result
      }),

    discard({ token }) {
      if (opened?.token === token) forget()
    },

    openOnSetup(pickFile, ctx) {
      const generation = sessions.generation()
      return turn.tryRun(async (): Promise<SetupOpenResult> => {
        if (hasProfiles()) return { status: 'not-allowed' }
        const source = await pickFile()
        return source === null ? { status: 'cancelled' } : prepare(source, 'archivo', generation, ctx)
      })
    },

    restoreOnSetup: (input, ctx) =>
      turn.tryRun(async (): Promise<SetupRestoreResult> => {
        if (hasProfiles()) {
          forget()
          return { status: 'not-allowed' }
        }
        const target = valid(input.token)
        if (!target) return { status: 'expired' }
        const prepared = new DatabaseSync(preparedFile, { readOnly: true, allowExtension: false })
        let person: Person | undefined
        try {
          person = prepared.prepare("SELECT id, name, password_hash FROM users WHERE name_key = ? AND role = 'admin' AND active = 1").get(comparableKey(input.name)) as Person | undefined
        } finally {
          prepared.close()
        }
        const problem = await checkPassword(input.password, person?.password_hash, ctx, target.backup.at)
        if (problem || !person) return problem ?? { status: 'wrong-password' }
        return apply(target, person, true, ctx)
      })
  }
}
