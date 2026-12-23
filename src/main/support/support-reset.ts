import { randomUUID, verify } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { z } from 'zod'
import { comparableKey } from '@shared/domain/password-rules'
import { appendAudit } from '../audit/audit-log'
import { inTransaction } from '../db/transaction'
import { backupDatabase } from '../db/backup'
import type { Logger } from '../logging/logger'

/** Carpeta (dentro de los datos de la app) donde soporte copia el archivo firmado. */
export const SUPPORT_DIR = 'soporte'
export const RESET_FILE = 'restablecer-soporte.json'
export const INSTALL_ID_FILE = 'codigo-equipo.txt'
/** Vigencia máxima de un archivo de soporte (ADR 0007 §4). */
export const RESET_VALIDITY_MS = 24 * 60 * 60 * 1000
export const SUPPORT_ACTOR = 'soporte'
const MAX_FILE_BYTES = 16 * 1024

export type RejectReason = 'malformed' | 'bad-signature' | 'other-equipment' | 'expired' | 'nonce-used' | 'unknown-admin'

export type SupportResetOutcome =
  | { status: 'none' }
  | { status: 'applied'; userId: string }
  | { status: 'rejected'; reason: RejectReason }

export interface SupportDeps {
  db: DatabaseSync
  /** Carpeta de datos de la app (`%APPDATA%/Refaccionaria`). */
  userDataDir: string
  backupsDir: string
  logger: Logger
  /** Clave pública Ed25519 de soporte en PEM (SPKI). */
  publicKey: string
  clock?: () => number
}

const envelopeSchema = z.object({ payload: z.string().max(MAX_FILE_BYTES), signature: z.string().max(200) }).strict()
const payloadSchema = z
  .object({
    v: z.literal(1),
    installId: z.string().min(1).max(100),
    adminName: z.string().min(1).max(100),
    passwordHash: z.string().regex(/^scrypt\$\d+\$\d+\$\d+\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/).max(300),
    nonce: z.string().min(1).max(100),
    issuedAt: z.number().int(),
    expiresAt: z.number().int()
  })
  .strict()
type ResetPayload = z.infer<typeof payloadSchema>

const meta = (db: DatabaseSync, key: string) => (db.prepare('SELECT value FROM app_meta WHERE key = ?').get(key) as { value: string } | undefined)?.value
const setMeta = (db: DatabaseSync, key: string, value: string) =>
  db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value)
const usedNonces = (db: DatabaseSync): string[] => {
  try {
    const parsed: unknown = JSON.parse(meta(db, 'support_nonces_used') ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((n): n is string => typeof n === 'string') : []
  } catch {
    return []
  }
}

/** Código de equipo: se crea una vez en `app_meta` y se escribe en `codigo-equipo.txt`. */
export function ensureInstallId(db: DatabaseSync, userDataDir: string): string {
  let id = meta(db, 'install_id')
  if (!id) {
    id = randomUUID()
    setMeta(db, 'install_id', id)
  }
  const file = join(userDataDir, INSTALL_ID_FILE)
  if (!existsSync(file) || readFileSync(file, 'utf8').trim() !== id) {
    mkdirSync(userDataDir, { recursive: true })
    writeFileSync(file, id + '\n')
  }
  return id
}

/** Lee y verifica el archivo: estructura → firma → contenido → equipo → caducidad → `nonce` → admin. */
function check(deps: SupportDeps, text: string, now: number): { reason: RejectReason } | { payload: ResetPayload; user: { id: string; name: string } } {
  const { db } = deps
  let envelope: z.infer<typeof envelopeSchema>
  try {
    envelope = envelopeSchema.parse(JSON.parse(text))
  } catch {
    return { reason: 'malformed' }
  }
  const body = Buffer.from(envelope.payload, 'base64')
  let signed = false
  try {
    signed = verify(null, body, deps.publicKey, Buffer.from(envelope.signature, 'base64'))
  } catch {
    signed = false
  }
  if (!signed) return { reason: 'bad-signature' }

  let payload: ResetPayload
  try {
    payload = payloadSchema.parse(JSON.parse(body.toString('utf8')))
  } catch {
    return { reason: 'malformed' }
  }
  if (payload.installId !== ensureInstallId(db, deps.userDataDir)) return { reason: 'other-equipment' }
  if (now >= payload.expiresAt || payload.expiresAt - payload.issuedAt > RESET_VALIDITY_MS || payload.issuedAt > now + RESET_VALIDITY_MS) {
    return { reason: 'expired' }
  }
  if (usedNonces(db).includes(payload.nonce)) return { reason: 'nonce-used' }
  const user = db.prepare("SELECT id, name FROM users WHERE name_key = ? AND role = 'admin'").get(comparableKey(payload.adminName)) as
    | { id: string; name: string }
    | undefined
  if (!user) return { reason: 'unknown-admin' }
  return { payload, user }
}

/**
 * Verifica y aplica el archivo de soporte si existe (al arrancar, tras las migraciones; CA11,
 * TM8, TM12). Válido → respaldo, huella temporal con cambio obligatorio, bitácora, log y archivo
 * borrado. Inválido → bitácora, log y archivo borrado, sin tocar el perfil.
 */
export async function applySupportReset(deps: SupportDeps): Promise<SupportResetOutcome> {
  const { db, logger } = deps
  const now = (deps.clock ?? Date.now)()
  const file = join(deps.userDataDir, SUPPORT_DIR, RESET_FILE)
  if (!existsSync(file)) return { status: 'none' }

  const text = statSync(file).size > MAX_FILE_BYTES ? '' : readFileSync(file, 'utf8')
  const result = check(deps, text, now)

  if ('reason' in result) {
    const { reason } = result
    inTransaction(db, () =>
      appendAudit(db, { actorUserId: null, actorName: SUPPORT_ACTOR, action: 'support.admin-reset', result: 'rechazado', detail: { reason } }, now)
    )
    rmSync(file, { force: true })
    logger.warn('support.reset.rejected', { context: { reason } })
    return { status: 'rejected', reason }
  }

  const { payload, user } = result
  // Respaldo antes de tocar la base (P7). Si falla, el archivo se queda para reintentar.
  const version = (db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get() as { v: number | null }).v ?? 0
  await backupDatabase(db, deps.backupsDir, version, new Date(now), 'support')

  inTransaction(db, () => {
    db.prepare('UPDATE users SET password_hash = ?, must_change_password = 1, failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?').run(
      payload.passwordHash,
      now,
      user.id
    )
    setMeta(db, 'support_nonces_used', JSON.stringify([...usedNonces(db), payload.nonce]))
    appendAudit(
      db,
      { actorUserId: null, actorName: SUPPORT_ACTOR, action: 'support.admin-reset', targetUserId: user.id, targetName: user.name, result: 'ok' },
      now
    )
  })
  rmSync(file, { force: true })
  logger.warn('support.reset.applied', { context: { targetId: user.id } })
  return { status: 'applied', userId: user.id }
}
