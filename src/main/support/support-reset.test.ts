import { execFileSync } from 'node:child_process'
import { generateKeyPairSync } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { verifyPassword } from '../auth/passwords'
import { bundledMigrations, migrate } from '../db/migrator'
import type { LogFields, Logger } from '../logging/logger'
import { applySupportReset, ensureInstallId, INSTALL_ID_FILE, RESET_FILE, SUPPORT_DIR, type SupportDeps } from './support-reset'

interface SignOptions {
  privateKey: string
  installId: string
  adminName: string
  temporaryPassword: string
  now?: number
  nonce?: string
  scrypt?: { N?: number }
}
interface SignedReset {
  payload: string
  signature: string
}
// Import dinámico: la herramienta es JavaScript plano para correr con `node` en la PC de soporte.
const toolPath = resolve('scripts/support/sign-reset.mjs')
const signReset = async (options: SignOptions): Promise<SignedReset> =>
  ((await import(/* @vite-ignore */ toolPath)) as { signReset: (o: SignOptions) => Promise<SignedReset> }).signReset(options)

const TEMP = 'Soporte-2026!'
const FAST = { N: 1024 }
const now = Date.UTC(2026, 11, 14, 9, 0)
const keys = generateKeyPairSync('ed25519', { publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } })
const otherKeys = generateKeyPairSync('ed25519', { publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } })

interface LogLine {
  level: string
  message: string
  fields?: LogFields
}
let dir: string
let db: DatabaseSync
let logs: LogLine[]
let installId: string

const logger = (): Logger => {
  const at = (level: string) => (message: string, fields?: LogFields) => void logs.push({ level, message, fields })
  return { level: 'debug', debug: at('debug'), info: at('info'), warn: at('warn'), error: at('error') }
}
const deps = (overrides: Partial<SupportDeps> = {}): SupportDeps => ({
  db,
  userDataDir: dir,
  backupsDir: join(dir, 'backups'),
  logger: logger(),
  publicKey: keys.publicKey,
  clock: () => now,
  ...overrides
})
const resetPath = () => join(dir, SUPPORT_DIR, RESET_FILE)
function drop(content: unknown) {
  mkdirSync(join(dir, SUPPORT_DIR), { recursive: true })
  writeFileSync(resetPath(), typeof content === 'string' ? content : JSON.stringify(content))
}
const sign = (overrides: Partial<SignOptions> = {}) =>
  signReset({ privateKey: keys.privateKey, installId, adminName: 'Rosa', temporaryPassword: TEMP, now, scrypt: FAST, ...overrides })

const rosa = () =>
  db.prepare("SELECT password_hash, must_change_password, failed_attempts, locked_until FROM users WHERE id = 'u-rosa'").get() as {
    password_hash: string
    must_change_password: number
    failed_attempts: number
    locked_until: number | null
  }
const audit = () =>
  db.prepare('SELECT actor_user_id, actor_name, action, target_user_id, target_name, result, detail FROM audit_events ORDER BY id').all() as {
    actor_user_id: string | null
    actor_name: string
    action: string
    target_user_id: string | null
    target_name: string | null
    result: string
    detail: string | null
  }[]
const backups = () => (existsSync(join(dir, 'backups')) ? readdirSync(join(dir, 'backups')) : [])

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'refaccionaria-soporte-'))
  db = new DatabaseSync(join(dir, 'base.sqlite'))
  await migrate(db, bundledMigrations(), { backupsDir: join(dir, 'migraciones') })
  db.prepare(
    "INSERT INTO users (id, name, name_key, role, password_hash, failed_attempts, locked_until, created_at, updated_at) VALUES ('u-rosa', 'Rosa', 'rosa', 'admin', 'scrypt$anterior', 4, ?, ?, ?)"
  ).run(now + 60_000, now, now)
  logs = []
  installId = ensureInstallId(db, dir)
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

describe('código de equipo', () => {
  it('se crea una vez, se guarda en la base y se escribe en codigo-equipo.txt', () => {
    expect(installId).toMatch(/^[0-9a-f-]{36}$/)
    expect(ensureInstallId(db, dir)).toBe(installId)
    expect(readFileSync(join(dir, INSTALL_ID_FILE), 'utf8').trim()).toBe(installId)
    rmSync(join(dir, INSTALL_ID_FILE))
    expect(ensureInstallId(db, dir)).toBe(installId)
    expect(existsSync(join(dir, INSTALL_ID_FILE))).toBe(true)
  })
})

describe('sin archivo', () => {
  it('no hace nada', async () => {
    expect(await applySupportReset(deps())).toEqual({ status: 'none' })
    expect(audit()).toEqual([])
  })
})

describe('archivo válido (CA11)', () => {
  it('respalda, pone la temporal con cambio obligatorio, audita, registra y borra el archivo', async () => {
    drop(await sign())
    expect(await applySupportReset(deps())).toEqual({ status: 'applied', userId: 'u-rosa' })

    // Respaldo antes de tocar la base: guarda la huella anterior (P7).
    expect(backups()).toEqual([expect.stringMatching(/^refaccionaria-\d{8}-\d{6}-esquema-4-antes-de-soporte\.sqlite$/)])
    const copy = new DatabaseSync(join(dir, 'backups', backups()[0]!), { readOnly: true })
    expect((copy.prepare("SELECT password_hash FROM users WHERE id = 'u-rosa'").get() as { password_hash: string }).password_hash).toBe('scrypt$anterior')
    copy.close()

    expect(rosa()).toMatchObject({ must_change_password: 1, failed_attempts: 0, locked_until: null })
    expect(await verifyPassword(TEMP, rosa().password_hash)).toBe(true)
    expect(audit()).toEqual([
      { actor_user_id: null, actor_name: 'soporte', action: 'support.admin-reset', target_user_id: 'u-rosa', target_name: 'Rosa', result: 'ok', detail: null }
    ])
    // A23: log sin nombre ni contraseña.
    expect(logs).toContainEqual({ level: 'warn', message: 'support.reset.applied', fields: { context: { targetId: 'u-rosa' } } })
    expect(JSON.stringify(logs)).not.toMatch(/Rosa|Soporte-2026/)
    expect(existsSync(resetPath())).toBe(false)
  })

  it('el nombre del administrador se compara sin mayúsculas ni acentos', async () => {
    drop(await sign({ adminName: ' ROSA ' }))
    expect(await applySupportReset(deps())).toEqual({ status: 'applied', userId: 'u-rosa' })
  })

  it('ni el archivo generado ni la base contienen la contraseña temporal en claro (TM12)', async () => {
    const signed = await sign()
    const text = JSON.stringify(signed)
    expect(text).not.toContain(TEMP)
    expect(Buffer.from(signed.payload, 'base64').toString('utf8')).not.toContain(TEMP)
    drop(signed)
    await applySupportReset(deps())
    db.close()
    expect(readFileSync(join(dir, 'base.sqlite')).includes(Buffer.from(TEMP))).toBe(false)
    db = new DatabaseSync(join(dir, 'base.sqlite'))
  })
})

describe('archivos rechazados (CA11, TM8)', () => {
  async function expectRejected(reason: string) {
    const before = rosa()
    expect(await applySupportReset(deps())).toEqual({ status: 'rejected', reason })
    expect(rosa()).toEqual(before)
    expect(backups()).toEqual([])
    expect(audit()).toEqual([expect.objectContaining({ actor_name: 'soporte', action: 'support.admin-reset', result: 'rechazado' })])
    expect(JSON.parse(audit()[0]!.detail!)).toEqual({ reason })
    expect(logs).toContainEqual({ level: 'warn', message: 'support.reset.rejected', fields: { context: { reason } } })
    expect(existsSync(resetPath())).toBe(false)
  }

  it('firmado con otra clave', async () => {
    drop(await sign({ privateKey: otherKeys.privateKey }))
    await expectRejected('bad-signature')
  })

  it('con el contenido alterado después de firmar', async () => {
    const signed = await sign()
    const payload = JSON.parse(Buffer.from(signed.payload, 'base64').toString('utf8')) as Record<string, unknown>
    payload.expiresAt = now + 365 * 24 * 3600_000
    drop({ ...signed, payload: Buffer.from(JSON.stringify(payload)).toString('base64') })
    await expectRejected('bad-signature')
  })

  it('de otro equipo', async () => {
    drop(await sign({ installId: '00000000-0000-4000-8000-000000000000' }))
    await expectRejected('other-equipment')
  })

  it('caducado (más de 24 h)', async () => {
    drop(await sign({ now: now - 24 * 3600_000 - 1 }))
    await expectRejected('expired')
  })

  it('con un nonce ya usado', async () => {
    drop(await sign({ nonce: 'n-1' }))
    expect(await applySupportReset(deps())).toMatchObject({ status: 'applied' })
    drop(await sign({ nonce: 'n-1' }))
    const before = rosa()
    expect(await applySupportReset(deps())).toEqual({ status: 'rejected', reason: 'nonce-used' })
    expect(rosa()).toEqual(before)
    expect(audit().at(-1)).toMatchObject({ result: 'rechazado', detail: JSON.stringify({ reason: 'nonce-used' }) })
    expect(existsSync(resetPath())).toBe(false)
  })

  it('a nombre de un perfil que no es administrador', async () => {
    db.prepare("INSERT INTO users (id, name, name_key, role, password_hash, created_at, updated_at) VALUES ('u-luis', 'Luis', 'luis', 'empleado', 'x', 1, 1)").run()
    drop(await sign({ adminName: 'Luis' }))
    await expectRejected('unknown-admin')
  })

  it('JSON malformado o con campos de más', async () => {
    drop('{ esto no es json')
    await expectRejected('malformed')
  })

  it('con campos de más fuera de la firma', async () => {
    drop({ ...(await sign()), passwordHash: 'scrypt$1024$8$1$x$y' })
    await expectRejected('malformed')
  })
})

describe('herramienta sign-reset.mjs (A21)', () => {
  it('no genera el archivo con una temporal corta o igual al nombre del administrador', async () => {
    await expect(sign({ temporaryPassword: 'corta' })).rejects.toThrow(/8 caracteres/)
    await expect(sign({ adminName: 'Rosa Elena', temporaryPassword: 'rosa elena' })).rejects.toThrow(/nombre/)
  })

  it('el archivo generado verifica con la clave pública y caduca a las 24 h (A22)', async () => {
    const signed = await sign({ nonce: 'n-2' })
    const payload = JSON.parse(Buffer.from(signed.payload, 'base64').toString('utf8')) as Record<string, unknown>
    expect(payload).toEqual({ v: 1, installId, adminName: 'Rosa', passwordHash: expect.stringMatching(/^scrypt\$/), nonce: 'n-2', issuedAt: now, expiresAt: now + 24 * 3600_000 })
  })
})

describe('repositorio', () => {
  it('no contiene ninguna clave privada (P4, TM8)', () => {
    // Las marcas se arman por partes para que este archivo no coincida consigo mismo.
    const markers = ['-----BEGIN ' + 'PRIVATE KEY-----', '-----BEGIN ' + 'ENCRYPTED PRIVATE KEY-----', 'MC4CAQAwBQYDK2Vw' + 'BCIEI']
    const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean)
    const offenders = files.filter((file) => {
      if (!existsSync(file) || statSync(file).size > 2_000_000) return false
      const text = readFileSync(file, 'latin1')
      return markers.some((m) => text.includes(m))
    })
    expect(offenders).toEqual([])
  }, 20_000)
})
