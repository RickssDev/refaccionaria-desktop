import { describe, expect, it } from 'vitest'
import { checkMovement, countMovement, movementWarnings, NOTE_LIMIT, type MovementDraft, type StockState, isLowStock } from './stock-rules'

const piece = (stock: number | null): StockState => ({ unit: 'pieza', stockMilli: stock === null ? null : stock * 1000 })
const litre = (stockMilli: number | null): StockState => ({ unit: 'litro', stockMilli })
const draft = (over: Partial<MovementDraft>): MovementDraft => ({ kind: 'entrada', quantity: '1', cost: '', note: '', ...over })
const check = (over: Partial<MovementDraft>, product: StockState = piece(2)) => checkMovement(draft(over), product)
const values = (over: Partial<MovementDraft>, product?: StockState) => {
  const result = check(over, product)
  if (!result.ok) throw new Error(JSON.stringify(result.fields))
  return result.values
}
const problems = (over: Partial<MovementDraft>, product?: StockState) => {
  const result = check(over, product)
  return result.ok ? 'ok' : result.fields
}

describe('la cuenta de cada movimiento (CA3, CA5)', () => {
  it('una entrada suma exactamente, con su costo y su nota', () => {
    expect(values({ quantity: '6', cost: '640', note: ' nota 1204 ' })).toEqual({ changeMilli: 6000, afterMilli: 8000, costCents: 64000, note: 'nota 1204' })
    expect(values({ quantity: '0.7' }, litre(100))).toEqual({ changeMilli: 700, afterMilli: 800, costCents: null, note: null })
    expect(values({ quantity: '5' }, piece(null))).toMatchObject({ changeMilli: 5000, afterMilli: 5000 })
  })

  it('un conteo calcula la diferencia; igual, en cero o desde «Sin contar» también vale', () => {
    expect(values({ kind: 'conteo', quantity: '5' })).toMatchObject({ changeMilli: 3000, afterMilli: 5000 })
    expect(values({ kind: 'conteo', quantity: '0' })).toMatchObject({ changeMilli: -2000, afterMilli: 0 })
    expect(values({ kind: 'conteo', quantity: '2' })).toMatchObject({ changeMilli: 0, afterMilli: 2000 })
    expect(values({ kind: 'conteo', quantity: '12' }, piece(null))).toMatchObject({ changeMilli: 12_000, afterMilli: 12_000 })
    expect(values({ kind: 'conteo', quantity: '0' }, piece(null))).toMatchObject({ changeMilli: 0, afterMilli: 0 })
  })

  it.each(['merma', 'uso'] as const)('%s resta, hasta dejarla en cero', (kind) => {
    expect(values({ kind, quantity: '1' })).toMatchObject({ changeMilli: -1000, afterMilli: 1000, note: null })
    expect(values({ kind, quantity: '2' })).toMatchObject({ changeMilli: -2000, afterMilli: 0 })
  })

  it('«Otro» exige una nota', () => {
    expect(problems({ kind: 'otro', note: '  ' })).toEqual({ note: 'Escribe qué pasó.' })
    expect(values({ kind: 'otro', note: 'se prestó' })).toMatchObject({ changeMilli: -1000, note: 'se prestó' })
  })

  it('la cuenta previa sale aunque falte la nota o el costo esté mal, y es nula si la cantidad no vale', () => {
    expect(countMovement({ kind: 'otro', quantity: '1' }, piece(2))).toEqual({ changeMilli: -1000, afterMilli: 1000 })
    expect(countMovement({ kind: 'conteo', quantity: '0' }, piece(2))).toEqual({ changeMilli: -2000, afterMilli: 0 })
    for (const quantity of ['', 'x', '0', '3', '1.5']) expect(countMovement({ kind: 'merma', quantity }, piece(2)), quantity).toBeNull()
    expect(countMovement({ kind: 'merma', quantity: '1' }, piece(null))).toBeNull()
  })
})

describe('lo que no se guarda (CA6, CA12)', () => {
  it('cero solo vale en un conteo', () => {
    for (const kind of ['entrada', 'merma', 'uso'] as const) expect(problems({ kind, quantity: '0' }), kind).toEqual({ quantity: 'Debe ser mayor que cero.' })
  })

  it('una salida no pasa de lo que hay', () => {
    expect(problems({ kind: 'merma', quantity: '3' })).toEqual({ quantity: 'Solo hay 2 piezas.' })
    expect(problems({ kind: 'uso', quantity: '1' }, piece(0))).toEqual({ quantity: 'No hay existencia: está agotada.' })
    expect(problems({ kind: 'uso', quantity: '1.001' }, litre(1000))).toEqual({ quantity: 'Solo hay 1 litro.' })
    expect(problems({ kind: 'merma', quantity: '1' }, piece(null))).toEqual({ quantity: 'Esta pieza no se ha contado. Haz primero un conteo.' })
  })

  it('la existencia no pasa de 99,999', () => {
    expect(problems({ quantity: '99998' })).toEqual({ quantity: 'La existencia no puede pasar de 99,999.' })
    expect(values({ quantity: '99997' })).toMatchObject({ afterMilli: 99_999_000 })
  })

  it('cada error va en su campo, todos a la vez', () => {
    expect(problems({ kind: 'entrada', quantity: '2.5', cost: '12,50', note: 'ñ'.repeat(NOTE_LIMIT + 1) })).toEqual({
      quantity: 'Se cuenta por pieza: escribe un número entero.',
      cost: 'Usa punto para los centavos: 12.50.',
      note: 'Usa como máximo 200 caracteres.'
    })
    expect(problems({ note: 'ñ'.repeat(NOTE_LIMIT) })).toBe('ok')
    expect(problems({ cost: '-1' })).toEqual({ cost: 'No puede ser menor que cero.' })
  })

  it('el costo solo cuenta en una entrada', () => {
    expect(values({ kind: 'conteo', cost: 'no se mira' })).toMatchObject({ costCents: null })
  })
})

describe('avisos que no impiden guardar (CA4)', () => {
  const product = (stockMilli: number | null) => ({ unit: 'pieza' as const, stockMilli, priceCents: 89_000 })
  it('costo mayor que el precio y entrada de una pieza sin contar', () => {
    expect(movementWarnings(draft({ cost: '890.01' }), product(2000))).toEqual(['cost-above-price'])
    expect(movementWarnings(draft({ cost: '890' }), product(2000))).toEqual([])
    expect(movementWarnings(draft({}), product(null))).toEqual(['not-counted'])
    expect(movementWarnings(draft({ cost: '900' }), product(null))).toEqual(['not-counted', 'cost-above-price'])
    expect(movementWarnings(draft({ kind: 'conteo', cost: '900' }), product(null))).toEqual([])
  })
})

describe('por surtir (CA9)', () => {
  it.each([
    [0, null, true],
    [0, 4000, true],
    [4000, 4000, true],
    [3999, 4000, true],
    [4001, 4000, false],
    [1000, null, false],
    [null, 4000, false]
  ])('existencia %s con mínimo %s: %s', (stockMilli, minMilli, expected) => {
    expect(isLowStock({ stockMilli, minMilli })).toBe(expected)
  })
})
