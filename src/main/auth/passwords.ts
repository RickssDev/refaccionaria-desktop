import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto'

/** Parámetros vigentes (ADR 0007, OWASP). Se guardan en cada huella para poder subir el coste. */
export const PASSWORD_HASH_PARAMS = { N: 131072, r: 8, p: 1, saltBytes: 16, keyBytes: 32 } as const

/** Coste máximo que se acepta al verificar: evita que una huella manipulada agote la memoria. */
const MAX_N = 1 << 20

function derive(password: string, salt: Buffer, keyBytes: number, options: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize('NFC'), salt, keyBytes, options, (error, key) => (error ? reject(error) : resolve(key)))
  })
}

const maxmem = (N: number, r: number) => 128 * N * r * 2

/** Huella `scrypt$N$r$p$<sal b64>$<huella b64>`. La contraseña nunca se guarda (CA10). */
export async function hashPassword(password: string, params: { N?: number; r?: number; p?: number } = {}): Promise<string> {
  const N = params.N ?? PASSWORD_HASH_PARAMS.N
  const r = params.r ?? PASSWORD_HASH_PARAMS.r
  const p = params.p ?? PASSWORD_HASH_PARAMS.p
  const salt = randomBytes(PASSWORD_HASH_PARAMS.saltBytes)
  const key = await derive(password, salt, PASSWORD_HASH_PARAMS.keyBytes, { N, r, p, maxmem: maxmem(N, r) })
  return ['scrypt', N, r, p, salt.toString('base64'), key.toString('base64')].join('$')
}

/** Compara en tiempo constante; ante una huella con formato desconocido devuelve `false`. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$')
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false
  const [N, r, p] = parts.slice(1, 4).map((v) => (/^\d+$/.test(v) ? Number(v) : NaN)) as [number, number, number]
  if (!Number.isSafeInteger(N) || !Number.isSafeInteger(r) || !Number.isSafeInteger(p)) return false
  if (N < 2 || N > MAX_N || (N & (N - 1)) !== 0 || r < 1 || r > 32 || p < 1 || p > 16) return false
  const salt = Buffer.from(parts[4]!, 'base64')
  const expected = Buffer.from(parts[5]!, 'base64')
  if (salt.length === 0 || expected.length < 16) return false
  try {
    const key = await derive(password, salt, expected.length, { N, r, p, maxmem: maxmem(N, r) })
    return timingSafeEqual(key, expected)
  } catch {
    return false
  }
}
