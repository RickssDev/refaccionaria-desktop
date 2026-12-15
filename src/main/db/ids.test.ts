import { describe, expect, it } from 'vitest'
import { newId } from './ids'

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('identificadores UUID v7 (architecture.md → Identificadores)', () => {
  it('genera un UUID v7 válido', () => {
    expect(newId()).toMatch(UUID_V7)
  })

  it('lleva el instante en los primeros 48 bits', () => {
    const at = Date.UTC(2026, 11, 14, 12, 0, 0)
    const id = newId(at)
    expect(Number.parseInt(id.replace(/-/g, '').slice(0, 12), 16)).toBe(at)
  })

  it('se ordena por tiempo como texto, también dentro del mismo milisegundo', () => {
    const at = Date.UTC(2026, 11, 14)
    const ids = [newId(at - 1), ...Array.from({ length: 50 }, () => newId(at)), newId(at + 1)]
    expect([...ids].sort()).toEqual(ids)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
