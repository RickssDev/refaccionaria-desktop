import { describe, expect, it } from 'vitest'
import {
  compatibilitySummary,
  coversYear,
  fitmentTexts,
  maxYear,
  overlaps,
  rangeProblem,
  rangeText,
  vehicleOptions,
  type FitmentLabel,
  type YearRange
} from './fitment'

const r = (yearFrom: number | null, yearTo: number | null): YearRange => ({ yearFrom, yearTo })
const f = (model: string, yearFrom: number | null = null, yearTo: number | null = null, make = 'Italika'): FitmentLabel => ({
  modelId: `m-${model}`,
  make,
  model,
  yearFrom,
  yearTo
})
const MAX = 2027

describe('rangos de años (CA3, CA8)', () => {
  it('el tope es el año siguiente al del reloj', () => {
    expect(maxYear(new Date(2026, 11, 31))).toBe(2027)
    expect(maxYear(new Date(2027, 0, 1))).toBe(2028)
  })

  it('acepta todos los años, uno, un rango y en adelante', () => {
    for (const range of [r(null, null), r(2020, 2020), r(2019, 2024), r(2015, null), r(1950, 2027)]) expect(rangeProblem(range, MAX)).toBeUndefined()
  })

  it('rechaza invertidos, fuera de 1950 al año siguiente y «hasta» sin «desde»', () => {
    expect(rangeProblem(r(2024, 2019), MAX)).toBe('inverted')
    expect(rangeProblem(r(1949, 1960), MAX)).toBe('out-of-range')
    expect(rangeProblem(r(2020, 2028), MAX)).toBe('out-of-range')
    expect(rangeProblem(r(2028, null), MAX)).toBe('out-of-range')
    expect(rangeProblem(r(2019.5, null), MAX)).toBe('out-of-range')
    expect(rangeProblem(r(null, 2020), MAX)).toBe('to-without-from')
  })

  it('detecta rangos encimados, también en un solo año y con extremos abiertos', () => {
    expect(overlaps(r(2008, 2012), r(2013, 2020))).toBe(false)
    expect(overlaps(r(2008, 2012), r(2012, 2020))).toBe(true)
    expect(overlaps(r(2015, null), r(2008, 2014))).toBe(false)
    expect(overlaps(r(2015, null), r(2020, 2020))).toBe(true)
    expect(overlaps(r(null, null), r(2020, 2020))).toBe(true)
  })

  it('comprueba si un año queda dentro', () => {
    expect(coversYear(r(2019, 2024), 2019)).toBe(true)
    expect(coversYear(r(2019, 2024), 2024)).toBe(true)
    expect(coversYear(r(2019, 2024), 2025)).toBe(false)
    expect(coversYear(r(2015, null), 2026)).toBe(true)
    expect(coversYear(r(2015, null), 2014)).toBe(false)
    expect(coversYear(r(null, null), 1960)).toBe(true)
  })

  it('escribe los años', () => {
    expect(rangeText(r(null, null))).toBe('todos los años')
    expect(rangeText(r(2020, 2020))).toBe('2020')
    expect(rangeText(r(2019, 2024))).toBe('2019–2024')
    expect(rangeText(r(2015, null))).toBe('2015 en adelante')
  })
})

describe('textos de compatibilidad (CA1, CA3)', () => {
  it('junta los rangos del mismo modelo, en orden de años, y ordena los modelos', () => {
    expect(fitmentTexts([f('FT150', 2015, 2020), f('DM200'), f('FT150', 2008, 2012)])).toEqual([
      'Italika DM200 todos los años',
      'Italika FT150 2008–2012, 2015–2020'
    ])
  })

  it('sin moto elegida: el primer modelo y cuántos más', () => {
    const fitments = [f('FT150', 2015, 2020), f('FT150', 2008, 2012), f('Z', 2020, null, 'Yamaha'), f('W', null, null, 'Vento')]
    expect(compatibilitySummary({ universal: false, fitments })).toBe('Italika FT150 2008–2012, 2015–2020 y 2 más')
    expect(compatibilitySummary({ universal: false, fitments: [f('DM200')] })).toBe('Italika DM200 todos los años')
  })

  it('con moto elegida: solo los años de ese modelo', () => {
    expect(compatibilitySummary({ universal: false, fitments: [f('FT150', 2015, null), f('DM200')] }, 'm-FT150')).toBe('2015 en adelante')
  })

  it('universal y sin registrar se escriben', () => {
    expect(compatibilitySummary({ universal: true, fitments: [] })).toBe('Universal')
    expect(compatibilitySummary({ universal: true, fitments: [] }, 'm-FT150')).toBe('Universal')
    expect(compatibilitySummary({ universal: false, fitments: [] })).toBe('Sin registrar')
  })
})

describe('moto y año en un solo campo (CA3)', () => {
  const models = [
    { id: 'ft150', make: 'Italika', name: 'FT150' },
    { id: 'ft125', make: 'Italika', name: 'FT125' },
    { id: 'z2020', make: 'Vento', name: 'Z 2020' },
    { id: 'trx', make: 'Honda', name: 'TRX 250' }
  ]
  const labels = (text: string) => vehicleOptions(text, models, MAX).map((o) => o.label)

  it('la última palabra es el año si es válido y ningún modelo contiene todas las palabras', () => {
    expect(vehicleOptions('ft150 2020', models, MAX)).toEqual([{ modelId: 'ft150', year: 2020, label: 'Italika FT150 2020' }])
    expect(labels('italika 2019')).toEqual(['Italika FT125 2019', 'Italika FT150 2019'])
  })

  it('un modelo que contiene ese número gana al año', () => {
    expect(vehicleOptions('vento 2020', models, MAX)).toEqual([{ modelId: 'z2020', year: null, label: 'Vento Z 2020' }])
  })

  it('sin año, cualquier año; sin importar mayúsculas, guiones ni espacios', () => {
    expect(vehicleOptions('FT-150', models, MAX)).toEqual([{ modelId: 'ft150', year: null, label: 'Italika FT150' }])
    expect(labels('trx250')).toEqual(['Honda TRX 250'])
  })

  it('un año fuera de rango o una moto que no existe no encuentra nada', () => {
    expect(labels('ft150 1949')).toEqual([])
    expect(labels('ft150 2028')).toEqual([])
    expect(labels('ducati')).toEqual([])
    expect(labels('2020')).toEqual(['Vento Z 2020'])
    expect(labels('2019')).toEqual([])
    expect(labels('  ')).toEqual([])
  })

  it('muestra como mucho 8 opciones, en orden', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ id: `m${i}`, make: 'Italika', name: `X${String(i).padStart(2, '0')}` }))
    const found = vehicleOptions('italika', many.toReversed(), MAX)
    expect(found).toHaveLength(8)
    expect(found[0]!.label).toBe('Italika X00')
  })
})
