import { describe, expect, it } from 'vitest'
import { lineAmount } from './money'
import { checkReturn, draftRefund, reasonProblem, refundOf, saleState, type ReturnDraftLine, type ReturnedLine, type SoldLine } from './returns-rules'

const line = (position: number, unit: SoldLine['unit'], quantityMilli: number, priceCents: number): SoldLine => ({ position, unit, quantityMilli, priceCents, amountCents: lineAmount(quantityMilli, priceCents) })
const plugs = line(1, 'pieza', 2000, 6_500)
const oil = line(2, 'litro', 1500, 9_500)
const sold = [plugs, oil]
const back = (position: number, quantityMilli: number, amountCents: number): ReturnedLine => ({ position, quantityMilli, amountCents })
const draft = (over: Partial<ReturnDraftLine> = {}): ReturnDraftLine => ({ position: 1, quantity: '1', condition: 'buena', ...over })
const check = (lines: ReturnDraftLine[], returned: ReturnedLine[] = [], reason = 'No le quedó') => checkReturn({ lines, reason }, sold, returned)

describe('dinero de una devolución (009 CA2, CA3)', () => {
  it('usa el precio cobrado y suma los renglones', () => {
    expect(check([draft(), draft({ position: 2, quantity: ' 0.5 ', condition: 'danada' })], [], '  No le quedó ')).toEqual({
      ok: true,
      reason: 'No le quedó',
      refundCents: 11_250,
      lines: [
        { position: 1, quantityMilli: 1000, amountCents: 6_500, condition: 'buena' },
        { position: 2, quantityMilli: 500, amountCents: 4_750, condition: 'danada' }
      ]
    })
    expect(draftRefund(oil, [], '0.5')).toBe(4_750)
    for (const bad of ['', '0', '2', 'x']) expect(draftRefund(oil, [], bad), bad).toBeNull()
  })

  it.each([
    ['tercios de 1 litro a $1.00', line(1, 'litro', 1000, 100), 333],
    ['milésimas de 0.007 l a $99.99', line(1, 'litro', 7, 9_999), 1],
    ['partes de 1.005 m a $10.01', line(1, 'metro', 1005, 1_001), 17],
    ['partes con importe cero', line(1, 'litro', 9, 1), 2]
  ])('%s: las partes suman exactamente lo cobrado y ninguna es negativa', (_name, piece, step) => {
    const returned: ReturnedLine[] = []
    for (let left = piece.quantityMilli; left > 0; left -= step) {
      const milli = Math.min(step, left)
      const cents = refundOf(piece, returned, milli)
      expect(cents).toBeGreaterThanOrEqual(0)
      returned.push(back(1, milli, cents))
    }
    expect(returned.length).toBeGreaterThan(2)
    expect(returned.reduce((sum, r) => sum + r.amountCents, 0)).toBe(piece.amountCents)
  })

  it('no depende de lo devuelto de otra pieza', () => {
    expect(refundOf(plugs, [back(2, 1500, 14_250)], 1000)).toBe(6_500)
  })
})

describe('lo que no se devuelve (009 CA3, CA4, CA11)', () => {
  it.each([
    ['3', 'Solo quedan 2 piezas por devolver.'],
    ['0', 'Debe ser mayor que cero.'],
    ['-1', 'No puede ser menor que cero.'],
    ['1.5', 'Se cuenta por pieza: escribe un número entero.'],
    ['dos', 'Escribe un número, como 12.'],
    ['', 'Escribe cuánto regresa.']
  ])('cantidad «%s»', (quantity, problem) => {
    expect(check([draft({ quantity })])).toEqual({ ok: false, fields: {}, lines: [{ position: 1, problem }] })
  })

  it('dice cuánto queda después de otras devoluciones', () => {
    expect(check([draft({ quantity: '2' })], [back(1, 1000, 6_500)])).toMatchObject({ lines: [{ problem: 'Solo queda 1 pieza por devolver.' }] })
    expect(check([draft({ position: 2, quantity: '1' })], [back(2, 600, 5_700)])).toMatchObject({ lines: [{ problem: 'Solo quedan 0.9 litros por devolver.' }] })
    expect(check([draft()], [back(1, 2000, 13_000)])).toMatchObject({ lines: [{ problem: 'Ya se devolvió completa.' }] })
  })

  it('sin elegir buena o dañada, sin piezas o con una de otra venta', () => {
    expect(check([draft({ condition: null })])).toMatchObject({ lines: [{ position: 1, problem: 'Elige si está buena o dañada.' }] })
    expect(check([draft({ quantity: ' ', condition: null })])).toEqual({ ok: false, fields: { lines: 'Escribe cuánto regresa de al menos una pieza.' }, lines: [] })
    expect(check([draft({ position: 9 })])).toMatchObject({ lines: [{ position: 9, problem: 'Esa pieza no es de esta venta.' }] })
  })

  it('un renglón sin tocar no cuenta, y se dicen todos los problemas juntos', () => {
    expect(check([draft(), draft({ position: 2, quantity: '', condition: null })])).toMatchObject({ ok: true, lines: [{ position: 1 }] })
    expect(check([draft({ quantity: '9' }), draft({ position: 2, condition: null })], [], '')).toEqual({
      ok: false,
      fields: { reason: 'Escribe por qué se regresa.' },
      lines: [
        { position: 1, problem: 'Solo quedan 2 piezas por devolver.' },
        { position: 2, problem: 'Elige si está buena o dañada.' }
      ]
    })
  })
})

describe('motivo (009 CA6, CA11, TM6)', () => {
  it('de 3 a 200 caracteres, sin contar los espacios de los lados', () => {
    for (const good of ['abc', 'x'.repeat(200), ` ${'ñ'.repeat(200)} `, '🏍️ no']) expect(reasonProblem(good), good).toBeUndefined()
    expect(reasonProblem('   ')).toBe('Escribe por qué se regresa.')
    expect(reasonProblem(' ab ')).toBe('Escribe al menos 3 caracteres.')
    expect(reasonProblem('...')).toBe('Escribe al menos una letra o un número.')
    expect(reasonProblem('x'.repeat(201))).toBe('Usa como máximo 200 caracteres.')
  })

  it('no admite trece cifras seguidas, aunque vengan separadas', () => {
    const card = 'Quita ese número: parece el de una tarjeta.'
    for (const bad of ['1234567890123', 'tarjeta 4111 1111 1111 1111', '4111-1111-1111-1111 dijo', '4111/1111.1111_1111', '٤١١١١١١١١١١١١١١١']) expect(reasonProblem(bad), bad).toBe(card)
    for (const good of ['Operación 123456789012', 'Lo trajo el 29/12/2026, folio 124', '6 de 65 y 12 de 95: 123456 x 1234567']) expect(reasonProblem(good), good).toBeUndefined()
  })
})

describe('estado de la venta (009 CA1, CA2)', () => {
  it('se deduce de lo devuelto', () => {
    const all = [back(1, 2000, 13_000), back(2, 1500, 14_250)]
    expect(saleState(sold, [])).toBeNull()
    expect(saleState(sold, [{ kind: 'cancelacion', lines: all }])).toBe('Cancelada')
    expect(saleState(sold, [{ kind: 'devolucion', lines: [all[0]!] }])).toBe('Con devolución')
    expect(saleState(sold, [{ kind: 'devolucion', lines: [all[0]!] }, { kind: 'devolucion', lines: [all[1]!] }])).toBe('Devuelta')
  })
})
