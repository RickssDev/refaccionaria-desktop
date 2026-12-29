import { z } from 'zod'
import { Password, ProfileName } from './users'

/** Contrato de respaldos (005). Ninguna entrada acepta rutas: solo nombres de la lista (TM5). */
export const BackupFailure = z.enum(['no-space', 'read-only', 'disconnected', 'network', 'unknown'])
export type BackupFailure = z.infer<typeof BackupFailure>
export const BackupKind = z.enum(['daily', 'update', 'before-restore', 'support'])
export type BackupKind = z.infer<typeof BackupKind>
export const AnyBackupKind = z.enum([...BackupKind.options, 'usb', 'other'])
export type AnyBackupKind = z.infer<typeof AnyBackupKind>
export const RejectReason = z.enum(['too-big', 'not-backup', 'damaged', 'altered', 'newer', 'no-admin', 'no-space', 'unreadable', 'network'])
export type RejectReason = z.infer<typeof RejectReason>

/** Una fecha más adelantada que esto no es un ajuste de hora: el reloj estaba mal. */
export const CLOCK_TOLERANCE_MS = 24 * 60 * 60 * 1000
export const BackupOverview = z.object({
  usb: z.object({ at: z.number(), by: z.string() }).nullable(),
  due: z.boolean(),
  today: z.object({ at: z.number() }).nullable(),
  dailyFailure: BackupFailure.nullable(),
  items: z.array(z.object({ file: z.string(), at: z.number(), kind: BackupKind, bytes: z.number() }))
})
export type BackupOverview = z.infer<typeof BackupOverview>

const busy = z.object({ status: z.literal('busy') })
const cancelled = z.object({ status: z.literal('cancelled') })
const notAllowed = z.object({ status: z.literal('not-allowed') })

export const CopyResult = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), name: z.string(), folder: z.string(), counts: z.enum(['yes', 'not-noted', 'same-disk', 'unknown-disk']) }),
  cancelled,
  busy,
  z.object({ status: z.literal('failed'), reason: BackupFailure })
])
export type CopyResult = z.infer<typeof CopyResult>

export const OpenBackupInput = z.discriminatedUnion('from', [z.object({ from: z.literal('list'), file: z.string().min(1).max(120) }).strict(), z.object({ from: z.literal('file') }).strict()])
export type OpenBackupInput = z.infer<typeof OpenBackupInput>
const Contents = z.object({ products: z.number().int(), users: z.number().int(), sales: z.number().int() })
const ready = z.object({ status: z.literal('ready'), token: z.string(), at: z.number(), kind: AnyBackupKind, brings: Contents })
const rejected = z.object({ status: z.literal('rejected'), reason: RejectReason })
export const OpenBackupResult = z.discriminatedUnion('status', [ready.extend({ now: Contents }), cancelled, busy, rejected])
export type OpenBackupResult = z.infer<typeof OpenBackupResult>
export const SetupOpenResult = z.discriminatedUnion('status', [ready, cancelled, busy, rejected, notAllowed])
export type SetupOpenResult = z.infer<typeof SetupOpenResult>

const Token = z.string().uuid()
export const DiscardInput = z.object({ token: Token }).strict()
export const RestoreInput = z.object({ token: Token, password: Password }).strict()
export const SetupRestoreInput = z.object({ token: Token, name: ProfileName, password: Password }).strict()
const restoreOutcomes = [
  z.object({ status: z.literal('ok') }),
  z.object({ status: z.literal('wrong-password') }),
  z.object({ status: z.literal('locked'), waitSeconds: z.number().int() }),
  z.object({ status: z.literal('expired') }),
  busy,
  z.object({ status: z.literal('failed'), reason: BackupFailure })
] as const
export const RestoreResult = z.discriminatedUnion('status', [...restoreOutcomes])
export type RestoreResult = z.infer<typeof RestoreResult>
export const SetupRestoreResult = z.discriminatedUnion('status', [...restoreOutcomes, notAllowed])
export type SetupRestoreResult = z.infer<typeof SetupRestoreResult>
