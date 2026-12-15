import { describe, expect, it } from 'vitest'
import { hashPassword, PASSWORD_HASH_PARAMS, verifyPassword } from './passwords'

// CA10, TM5: solo se guarda una huella scrypt con sal (ADR 0007).
describe('huellas de contraseña', () => {
  it('usa scrypt N = 2^17, r = 8, p = 1 con sal de 16 bytes y huella de 32 bytes', async () => {
    expect(PASSWORD_HASH_PARAMS).toEqual({ N: 131072, r: 8, p: 1, saltBytes: 16, keyBytes: 32 })
    const stored = await hashPassword('Secreta-123')
    const parts = stored.split('$')
    expect(parts.slice(0, 4)).toEqual(['scrypt', '131072', '8', '1'])
    expect(Buffer.from(parts[4]!, 'base64')).toHaveLength(16)
    expect(Buffer.from(parts[5]!, 'base64')).toHaveLength(32)
    expect(stored).not.toContain('Secreta-123')
  }, 20_000)

  it('dos huellas de la misma contraseña son distintas (sal aleatoria)', async () => {
    const params = { N: 1024 }
    const [a, b] = await Promise.all([hashPassword('Secreta-123', params), hashPassword('Secreta-123', params)])
    expect(a).not.toBe(b)
  })

  it('verifica la contraseña correcta y rechaza otra', async () => {
    const stored = await hashPassword('Secreta-123', { N: 1024 })
    expect(await verifyPassword('Secreta-123', stored)).toBe(true)
    expect(await verifyPassword('secreta-123', stored)).toBe(false)
    expect(await verifyPassword('', stored)).toBe(false)
  })

  it('verifica con los parámetros guardados en la huella, no con los vigentes', async () => {
    const old = await hashPassword('Secreta-123', { N: 2048, r: 8, p: 1 })
    expect(old.startsWith('scrypt$2048$8$1$')).toBe(true)
    expect(await verifyPassword('Secreta-123', old)).toBe(true)
  })

  it('una huella con formato desconocido o manipulado no verifica', async () => {
    expect(await verifyPassword('Secreta-123', 'texto-plano')).toBe(false)
    expect(await verifyPassword('Secreta-123', 'scrypt$abc$8$1$AAAA$AAAA')).toBe(false)
    expect(await verifyPassword('Secreta-123', 'scrypt$1024$8$1$AAAA')).toBe(false)
    // Un coste exagerado no se ejecuta (agotaría la memoria): se rechaza.
    expect(await verifyPassword('Secreta-123', 'scrypt$1073741824$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAA')).toBe(false)
  })
})
