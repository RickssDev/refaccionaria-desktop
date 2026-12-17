import { describe, expect, it } from 'vitest'
import { comparableKey, PASSWORD_MAX, PASSWORD_MIN, passwordProblems } from './password-rules'

// CA8: ≥ 8 caracteres, distinta del nombre del perfil, igual a su confirmación; cada regla junto a su campo.
describe('reglas de contraseña (CA8)', () => {
  const ok = { password: 'Mostrador-2026', confirmation: 'Mostrador-2026', name: 'Luis Ortega' }

  it('una contraseña válida no tiene problemas', () => {
    expect(PASSWORD_MIN).toBe(8)
    expect(PASSWORD_MAX).toBe(128)
    expect(passwordProblems(ok)).toEqual({})
  })

  it('exige al menos 8 caracteres y como máximo 128', () => {
    expect(passwordProblems({ ...ok, password: '1234567', confirmation: '1234567' })).toEqual({ password: 'Escribe al menos 8 caracteres.' })
    expect(passwordProblems({ ...ok, password: '12345678', confirmation: '12345678' })).toEqual({})
    const long = 'x'.repeat(129)
    expect(passwordProblems({ ...ok, password: long, confirmation: long })).toEqual({ password: 'Usa como máximo 128 caracteres.' })
  })

  it('no puede ser el nombre del perfil, sin importar mayúsculas, acentos ni espacios a los lados', () => {
    const p = { name: 'José Pérez', password: ' jose perez ', confirmation: ' jose perez ' }
    expect(passwordProblems(p)).toEqual({ password: 'No puede ser igual al nombre del perfil.' })
  })

  it('la confirmación debe coincidir', () => {
    expect(passwordProblems({ ...ok, confirmation: 'Mostrador-2025' })).toEqual({ confirmation: 'No coincide con la contraseña nueva.' })
  })

  it('reporta cada regla incumplida en su campo', () => {
    expect(passwordProblems({ name: 'Ana', password: 'ana', confirmation: 'otra' })).toEqual({
      password: 'Escribe al menos 8 caracteres.',
      confirmation: 'No coincide con la contraseña nueva.'
    })
  })

  it('comparableKey quita mayúsculas, acentos y espacios a los lados', () => {
    expect(comparableKey('  Ñandú Ávila ')).toBe('nandu avila')
    expect(comparableKey('JOSÉ')).toBe(comparableKey('jose'))
  })
})
