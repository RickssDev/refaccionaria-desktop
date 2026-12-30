import { describe, expect, it } from 'vitest'
import { categoryName, checkEntry, isDay, leftCents, lostCents, periodRange, rangeProblems, removalProblem, type EntryDraft } from './ledger-rules'

const TODAY = '2026-12-30'
const draft = (over: Partial<EntryDraft> = {}): EntryDraft => ({ kind: 'gasto', category: 'renta', date: '2026-12-01', concept: 'Renta de diciembre', amount: '6,500', method: 'transferencia', ...over })
const problems = (over: Partial<EntryDraft>) => {
  const result = checkEntry(draft(over), TODAY)
  return result.ok ? {} : result.fields
}

describe('anotar un gasto o un ingreso (010 CA1, CA9, CA13)', () => {
  it('lee lo escrito', () => {
    expect(checkEntry(draft({ concept: '  Renta  ', amount: '$1,240.50', date: TODAY }), TODAY)).toEqual({
      ok: true,
      values: { category: 'renta', date: TODAY, concept: 'Renta', amountCents: 124_050, method: 'transferencia' }
    })
    expect(checkEntry(draft({ kind: 'ingreso', category: 'mano-de-obra' }), TODAY)).toMatchObject({ ok: true, values: { category: 'mano-de-obra' } })
  })

  it('vacío: dice qué falta en cada campo, a la vez', () => {
    const empty = { category: '', date: '', concept: ' ', amount: '', method: '' }
    expect(problems(empty)).toEqual({ amount: 'Escribe cuánto fue.', date: 'Elige una fecha.', category: 'Elige un tipo.', concept: 'Escribe en qué se gastó.', method: 'Elige cómo se pagó.' })
    expect(problems({ ...empty, kind: 'ingreso' })).toMatchObject({ concept: 'Escribe qué se cobró.', method: 'Elige cómo se cobró.' })
  })

  it.each([
    ['0', 'Debe ser mayor que $0.00.'],
    ['0.00', 'Debe ser mayor que $0.00.'],
    ['-5', 'No puede ser menor que cero.'],
    ['1.005', 'Usa como máximo dos decimales.'],
    ['1000000', 'El máximo es $999,999.99.'],
    ['12,50', 'Usa punto para los centavos: 12.50.'],
    ['doce', 'Escribe un importe como 1,234.50.']
  ])('importe «%s»', (amount, problem) => {
    expect(problems({ amount })).toEqual({ amount: problem })
  })

  it('acepta los importes de los extremos', () => {
    expect(problems({ amount: '0.01' })).toEqual({})
    expect(problems({ amount: '999,999.99' })).toEqual({})
  })

  it.each([
    ['2026-12-31', 'No puede ser después de hoy.'],
    ['2027-01-01', 'No puede ser después de hoy.'],
    ['1999-12-31', 'Elige una fecha del 2000 en adelante.'],
    ['2026-02-30', 'Elige una fecha.'],
    ['30/12/2026', 'Elige una fecha.']
  ])('fecha «%s»', (date, problem) => {
    expect(problems({ date })).toEqual({ date: problem })
  })

  it('el concepto va de 3 a 100 caracteres y no lleva una tarjeta (TM5)', () => {
    expect(problems({ concept: 'ab' })).toEqual({ concept: 'Escribe al menos 3 caracteres.' })
    expect(problems({ concept: 'luz' })).toEqual({})
    expect(problems({ concept: 'x'.repeat(100) })).toEqual({})
    expect(problems({ concept: 'x'.repeat(101) }).concept).toMatch(/100/)
    expect(problems({ concept: '¡¡¡!!!' }).concept).toMatch(/letra/)
    expect(problems({ concept: 'Pago 4152313398765432' })).toEqual({ concept: 'Quita ese número: parece el de una tarjeta.' })
    expect(problems({ concept: 'Pago 4152 3133-9876 5432' }).concept).toMatch(/tarjeta/)
    expect(problems({ concept: 'Recibo 123456789012' })).toEqual({})
  })

  it('el tipo es de su lista y la forma, una de las tres', () => {
    expect(problems({ category: 'mano-de-obra' })).toEqual({ category: 'Elige un tipo.' })
    expect(problems({ kind: 'ingreso', category: 'renta' })).toEqual({ category: 'Elige un tipo.' })
    expect(problems({ category: 'toString' })).toEqual({ category: 'Elige un tipo.' })
    expect(problems({ method: 'cheque' })).toEqual({ method: 'Elige cómo se pagó.' })
    expect([categoryName('gasto', 'luz-agua-telefono'), categoryName('ingreso', 'otro'), categoryName('gasto', 'raro')]).toEqual(['Luz, agua y teléfono', 'Otro', 'raro'])
  })

  it('quitar pide un motivo de 3 a 200 caracteres, sin tarjeta (CA3)', () => {
    expect(removalProblem(' ')).toBe('Escribe por qué se quita.')
    expect(removalProblem('ab')).toBe('Escribe al menos 3 caracteres.')
    expect(removalProblem('x'.repeat(201))).toMatch(/200/)
    expect(removalProblem('4152313398765432')).toMatch(/tarjeta/)
    expect([removalProblem('dos'), removalProblem('x'.repeat(200))]).toEqual([undefined, undefined])
  })
})

describe('periodos (010 CA2)', () => {
  it.each([
    ['hoy', '2026-12-30', '2026-12-30', '2026-12-30'],
    ['semana', '2026-12-30', '2026-12-28', '2027-01-03'],
    ['semana', '2026-12-28', '2026-12-28', '2027-01-03'], // lunes
    ['semana', '2027-01-03', '2026-12-28', '2027-01-03'], // domingo
    ['mes', '2026-12-30', '2026-12-01', '2026-12-31'],
    ['mes', '2028-02-10', '2028-02-01', '2028-02-29'],
    ['mes', '2027-02-28', '2027-02-01', '2027-02-28']
  ] as const)('%s el %s: del %s al %s', (period, today, from, to) => {
    expect(periodRange(period, today)).toEqual({ from, to })
  })

  it('entre dos fechas: existentes y en orden', () => {
    expect(rangeProblems('2026-12-01', '2026-12-01')).toEqual({})
    expect(rangeProblems('', '')).toEqual({ from: 'Elige una fecha.', to: 'Elige una fecha.' })
    expect(rangeProblems('2026-12-02', '2026-12-01')).toEqual({ to: 'No puede ser antes de «Desde».' })
    expect(rangeProblems('1999-01-01', '2026-12-01')).toEqual({ from: 'Elige una fecha del 2000 en adelante.' })
    expect(['2028-02-29', '2027-02-29', '2027-2-1', '2027-02-01x', ''].map(isDay)).toEqual([true, false, false, false, false])
  })
})

it('lo que quedó es lo que entró menos lo que se fue (010 CA4)', () => {
  const totals = { soldCents: 4_823_500, otherCents: 130_000, returnedCents: 48_400, costCents: 2_914_200, damagedCents: 3_900, wasteCents: 12_600, useCents: 9_500, expensesCents: 812_950 }
  expect(lostCents(totals)).toBe(26_000)
  expect(leftCents(totals)).toBe(1_151_950)
  expect(leftCents({ ...totals, soldCents: 0 })).toBe(1_151_950 - 4_823_500)
})
