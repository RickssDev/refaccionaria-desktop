// Herramienta de soporte (no se empaqueta): firma un restablecimiento de administrador (ADR 0007 §4).
//
// Uso, en la PC de soporte:
//   node scripts/support/sign-reset.mjs --clave <privada.pem> --equipo <codigo-equipo> --admin "<nombre>" [--salida <carpeta>]
// Pide la contraseña temporal por teclado (nunca como argumento: quedaría en el historial). El
// archivo lleva solo su huella scrypt; soporte se la dice al dueño de palabra. Se copia por USB a
// %APPDATA%/Refaccionaria/soporte/ y la app lo aplica al arrancar.
import { randomBytes, randomUUID, scrypt, sign } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'

export const RESET_FILE = 'restablecer-soporte.json'
const VALIDITY_MS = 24 * 60 * 60 * 1000
// Mismos parámetros y formato que src/main/auth/passwords.ts.
const PARAMS = { N: 131072, r: 8, p: 1, saltBytes: 16, keyBytes: 32 }
// Mismas reglas que src/shared/domain/password-rules.ts (CA8, /analyze A21).
const PASSWORD_MIN = 8
const PASSWORD_MAX = 128

const comparableKey = (text) => text.trim().normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase()

/** @param {string} password @param {{ N?: number }} [options] */
function hashPassword(password, options = {}) {
  const N = options.N ?? PARAMS.N
  const salt = randomBytes(PARAMS.saltBytes)
  return new Promise((done, fail) => {
    scrypt(password.normalize('NFC'), salt, PARAMS.keyBytes, { N, r: PARAMS.r, p: PARAMS.p, maxmem: 256 * N * PARAMS.r }, (error, key) =>
      error ? fail(error) : done(['scrypt', N, PARAMS.r, PARAMS.p, salt.toString('base64'), key.toString('base64')].join('$'))
    )
  })
}

/**
 * Firma el restablecimiento. El archivo es `{ payload, signature }`: `payload` es el JSON en base64
 * (se firma tal cual, sin canonicalizar) y `signature` la firma Ed25519 en base64.
 *
 * @param {{ privateKey: string, installId: string, adminName: string, temporaryPassword: string,
 *   now?: number, nonce?: string, scrypt?: { N?: number } }} options
 * @returns {Promise<{ payload: string, signature: string }>}
 */
export async function signReset(options) {
  const adminName = options.adminName.trim()
  const password = options.temporaryPassword
  if (!adminName) throw new Error('Falta el nombre del administrador.')
  if (!options.installId.trim()) throw new Error('Falta el código de equipo.')
  if ([...password].length < PASSWORD_MIN) throw new Error(`La contraseña temporal debe tener al menos ${PASSWORD_MIN} caracteres.`)
  if ([...password].length > PASSWORD_MAX) throw new Error(`La contraseña temporal debe tener como máximo ${PASSWORD_MAX} caracteres.`)
  if (comparableKey(password) === comparableKey(adminName)) throw new Error('La contraseña temporal no puede ser igual al nombre del administrador.')

  const issuedAt = options.now ?? Date.now()
  const body = {
    v: 1,
    installId: options.installId.trim(),
    adminName,
    passwordHash: await hashPassword(password, options.scrypt),
    nonce: options.nonce ?? randomUUID(),
    issuedAt,
    expiresAt: issuedAt + VALIDITY_MS
  }
  const payload = Buffer.from(JSON.stringify(body), 'utf8')
  const signature = sign(null, payload, options.privateKey)
  return { payload: payload.toString('base64'), signature: signature.toString('base64') }
}

function argument(args, name) {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}

async function main(args) {
  const keyFile = argument(args, '--clave')
  const installId = argument(args, '--equipo')
  const adminName = argument(args, '--admin')
  const outDir = argument(args, '--salida') ?? '.'
  if (!keyFile || !installId || !adminName) {
    console.error('Uso: node scripts/support/sign-reset.mjs --clave <privada.pem> --equipo <codigo-equipo> --admin "<nombre>" [--salida <carpeta>]')
    process.exit(2)
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const temporaryPassword = await rl.question('Contraseña temporal: ')
  const confirmation = await rl.question('Repítela: ')
  rl.close()
  if (temporaryPassword !== confirmation) {
    console.error('Las contraseñas no coinciden.')
    process.exit(1)
  }
  const signed = await signReset({ privateKey: readFileSync(keyFile, 'utf8'), installId, adminName, temporaryPassword })
  const file = resolve(join(outDir, RESET_FILE))
  writeFileSync(file, JSON.stringify(signed, null, 2) + '\n', { flag: 'wx' })
  console.log(`Listo: ${file}. Vale 24 horas y una sola vez en el equipo ${installId}.`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  })
}
