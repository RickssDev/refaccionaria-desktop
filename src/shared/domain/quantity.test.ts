import { describe, expect, it } from 'vitest'
import { formatChange, formatQuantity, MAX_MILLI, parseQuantity, pricePer, quantityProblem, quantityToInput, UNITS, type Unit } from './quantity'

const milli = (text: string, unit: Unit = 'litro') => {
  const parsed = parseQuantity(text, unit)
  return parsed.ok ? parsed.milli : parsed.problem
}

describe('cantidades en milésimas enteras (CA6)', () => {
  it.each([
    ['0', 0],
    ['1', 1000],
    ['  12 ', 12_000],
    ['2.5', 2500],
    ['.25', 250],
    ['0.001', 1],
    ['18.500', 18_500],
    ['007', 7000],
    ['1,234.5', 1_234_500],
    ['12,345', 12_345_000],
    ['2,500', 2_500_000],
    ['99,999', MAX_MILLI],
    ['99999.000', MAX_MILLI]
  ])('lee «%s» como %i milésimas', (text, expected) => {
    expect(milli(text)).toBe(expected)
  })

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['2,5', 'decimal-comma'],
    ['12,50', 'decimal-comma'],
    ['0,500', 'decimal-comma'],
    ['0,250', 'decimal-comma'],
    ['00,5000', 'decimal-comma'],
    ['0,500.5', 'format'],
    ['012,345', 'format'],
    ['1,2345', 'format'],
    ['1234,567', 'format'],
    ['1.234,5', 'format'],
    ['2.', 'format'],
    ['.', 'format'],
    ['1e3', 'format'],
    ['+5', 'format'],
    ['dos', 'format'],
    ['1 2', 'format'],
    ['١٢', 'format'],
    ['-1', 'negative'],
    ['-0.5', 'negative'],
    ['1.2345', 'decimals'],
    ['1.0000', 'decimals'],
    ['100000', 'too-large'],
    ['99,999.001', 'too-large'],
    ['9'.repeat(400), 'too-large']
  ])('rechaza «%s» (%s)', (text, problem) => {
    expect(milli(text)).toBe(problem)
  })

  it('por pieza solo enteros: «2.0» vale 2 y «2.5» se rechaza', () => {
    expect(milli('2.0', 'pieza')).toBe(2000)
    expect(milli('2.000', 'pieza')).toBe(2000)
    expect(milli('2.5', 'pieza')).toBe('whole')
    expect(milli('0.001', 'pieza')).toBe('whole')
    expect(milli('2.5', 'metro')).toBe(2500)
  })

  it('cada problema se dice con palabras', () => {
    expect(quantityProblem('', 'pieza')).toBe('Escribe la cantidad.')
    expect(quantityProblem('2,5', 'litro')).toBe('Usa punto para los decimales: 2.5.')
    expect(quantityProblem('2.5', 'pieza')).toBe('Se cuenta por pieza: escribe un número entero.')
    expect(quantityProblem('-1', 'pieza')).toBe('No puede ser menor que cero.')
    expect(quantityProblem('1.2345', 'litro')).toBe('Usa como máximo tres decimales.')
    expect(quantityProblem('100000', 'pieza')).toBe('El máximo es 99,999.')
    expect(quantityProblem('x', 'pieza')).toBe('Escribe un número, como 12.')
    expect(quantityProblem('x', 'litro')).toBe('Escribe un número, como 12 o 2.5.')
    expect(quantityProblem('12', 'pieza')).toBeUndefined()
  })
})

describe('cantidades que se muestran (CA1)', () => {
  it.each([
    [1000, 'pieza', '1 pieza'],
    [12_000, 'pieza', '12 piezas'],
    [0, 'pieza', '0 piezas'],
    [1000, 'litro', '1 litro'],
    [3500, 'litro', '3.5 litros'],
    [250, 'metro', '0.25 metros'],
    [1001, 'metro', '1.001 metros'],
    [1_234_500, 'litro', '1,234.5 litros'],
    [MAX_MILLI, 'pieza', '99,999 piezas']
  ] as const)('%i por %s se lee «%s»', (value, unit, text) => {
    expect(formatQuantity(value, unit)).toBe(text)
  })

  it('el cambio lleva su signo', () => {
    expect([6000, -1000, 0, -250].map(formatChange)).toEqual(['+6', '−1', '0', '−0.25'])
  })

  it('el precio dice por qué unidad es, salvo por pieza', () => {
    expect(UNITS.map(pricePer)).toEqual([null, 'por litro', 'por metro'])
  })

  it('lo que se muestra se vuelve a leer igual, milésima a milésima', () => {
    for (let m = 0; m <= 200_000; m++) if (milli(quantityToInput(m)) !== m) throw new Error(`${m} no vuelve igual`)
    for (const m of [MAX_MILLI, MAX_MILLI - 1, 12_345_678]) expect(milli(quantityToInput(m))).toBe(m)
  })

  it('no muestra lo que no son milésimas enteras', () => {
    for (const bad of [1.5, Number.NaN]) expect(() => quantityToInput(bad)).toThrow(/milésimas/)
    expect(() => quantityToInput(-1)).toThrow(/milésimas/)
  })
})
