import { describe, expect, it } from 'vitest'
import { centsToInput, formatCents, MAX_CENTS, parseCents } from './money'

const cents = (text: string) => {
  const parsed = parseCents(text)
  return parsed.ok ? parsed.cents : parsed.problem
}

describe('dinero en centavos enteros (CA7, P13)', () => {
  it.each([
    ['0', 0],
    ['1', 100],
    ['1.5', 150],
    ['1.05', 105],
    ['.50', 50],
    ['185.00', 18500],
    ['1234.5', 123450],
    ['1,234.50', 123450],
    ['12,345', 1234500],
    ['$1,234.50', 123450],
    ['  $ 185 ', 18500],
    ['999,999.99', 99_999_999],
    ['0.29', 29],
    ['4.35', 435],
    ['1.10', 110]
  ])('lee «%s» como %i centavos', (text, expected) => {
    expect(cents(text)).toBe(expected)
  })

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['$', 'empty'],
    ['12,50', 'decimal-comma'],
    ['0,500', 'decimal-comma'],
    ['0,250', 'decimal-comma'],
    ['00,5000', 'decimal-comma'],
    ['0,500.5', 'format'],
    ['012,345', 'format'],
    ['1,23', 'decimal-comma'],
    ['1.234,50', 'format'],
    ['1,2345', 'format'],
    ['12,34.50', 'format'],
    [',500', 'format'],
    ['1234,567', 'format'],
    ['1.234', 'decimals'],
    ['0.001', 'decimals'],
    ['-5', 'negative'],
    ['-$5.00', 'negative'],
    ['1000000', 'too-large'],
    ['999,999.999', 'decimals'],
    ['99999999999999999999', 'too-large'],
    ['abc', 'format'],
    ['1e3', 'format'],
    ['12 50', 'format'],
    ['1.', 'format'],
    ['.', 'format'],
    ['١٢', 'format']
  ])('rechaza «%s» (%s)', (text, problem) => {
    expect(cents(text)).toBe(problem)
  })

  it.each([
    [123450, '$1,234.50'],
    [0, '$0.00'],
    [5, '$0.05'],
    [100, '$1.00'],
    [18500, '$185.00'],
    [100000, '$1,000.00'],
    [99_999_999, '$999,999.99']
  ])('muestra %i como «%s»', (value, text) => {
    expect(formatCents(value)).toBe(text)
  })

  it('lo que se muestra se vuelve a leer igual, centavo a centavo', () => {
    for (let c = 0; c <= 200_000; c += 1) if (cents(formatCents(c)) !== c) throw new Error(`${c} no vuelve igual`)
    for (const c of [MAX_CENTS, MAX_CENTS - 1, 12_345_678]) {
      expect(cents(formatCents(c))).toBe(c)
      expect(cents(centsToInput(c))).toBe(c)
    }
    expect(centsToInput(123450)).toBe('1,234.50')
  })

  it('no formatea lo que no son centavos enteros', () => {
    for (const bad of [1.5, -1, Number.NaN]) expect(() => formatCents(bad)).toThrow(/centavos/)
  })
})
