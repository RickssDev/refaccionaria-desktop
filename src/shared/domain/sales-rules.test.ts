import { describe, expect, it } from 'vitest'
import {
  addPiece,
  changedText,
  checkCash,
  formatFolio,
  lineCents,
  lineProblem,
  MAX_LINES,
  noteProblem,
  noteTotal,
  operationProblem,
  ownPriceProblem,
  parseSaleSearch,
  refreshNote,
  unavailable,
  type NoteLine,
  type NotePiece
} from './sales-rules'

const piece = (over: Partial<NotePiece> = {}): NotePiece => ({ productId: 'p1', code: '0103', name: 'Balatas delanteras', unit: 'pieza', priceCents: 18900, costCents: null, stockMilli: 12_000, active: true, ...over })
const line = (over: Partial<NoteLine> = {}): NoteLine => ({ ...piece(), quantity: '1', ownPriceCents: null, ...over })

describe('agregar a la nota (008 CA1, CA3)', () => {
  it('la primera vez entra con cantidad 1; otra vez suma a su renglón', () => {
    const once = addPiece([], piece())
    expect(once).toEqual({ ok: true, lines: [line()] })
    const twice = addPiece([line({ quantity: '2' }), line({ productId: 'p2' })], piece())
    expect(twice.ok && twice.lines.map((l) => [l.productId, l.quantity])).toEqual([['p1', '3'], ['p2', '1']])
  })

  it('por litro suma un entero a lo escrito; una cantidad que no se entiende no se pisa', () => {
    const oil = { unit: 'litro' as const }
    const more = addPiece([line({ ...oil, quantity: '1.5' })], piece(oil))
    expect(more.ok && more.lines[0]!.quantity).toBe('2.5')
    expect(addPiece([line({ quantity: 'x' })], piece())).toEqual({ ok: false, reason: 'Corrige primero la cantidad de Balatas delanteras.' })
  })

  it('agrega lo que quede aunque sea menos de un litro', () => {
    const oil = piece({ unit: 'litro', stockMilli: 400 })
    const added = addPiece([], oil)
    expect(added.ok && added.lines[0]!.quantity).toBe('0.4')
  })

  it.each([
    [{ stockMilli: 0 }, 'No hay para vender'],
    [{ stockMilli: null }, 'Falta contarla'],
    [{ active: false }, 'Ya no está a la venta']
  ])('no entra lo que no se puede vender: %o', (over, reason) => {
    expect(unavailable(piece(over))).toBe(reason)
    expect(addPiece([], piece(over))).toMatchObject({ ok: false })
  })

  it('no pasa de lo que hay ni de 100 piezas distintas', () => {
    expect(addPiece([line({ quantity: '12' })], piece())).toEqual({ ok: false, reason: 'Solo hay 12 piezas de Balatas delanteras.' })
    const full = Array.from({ length: MAX_LINES }, (_, i) => line({ productId: `x${i}` }))
    expect(addPiece(full, piece())).toEqual({ ok: false, reason: 'Una nota lleva como máximo 100 piezas distintas.' })
  })
})

describe('cantidades, importes y total (008 CA2, CA3, CA13)', () => {
  it.each([
    [{ quantity: '' }, 'Escribe la cantidad.'],
    [{ quantity: '0' }, 'Debe ser mayor que cero.'],
    [{ quantity: '-1' }, 'No puede ser menor que cero.'],
    [{ quantity: '1.5' }, 'Se cuenta por pieza: escribe un número entero.'],
    [{ quantity: '14' }, 'Solo hay 12 piezas.'],
    [{ stockMilli: 0 }, 'No hay para vender. Quítala de la nota.'],
    [{ stockMilli: null }, 'Falta contarla: el administrador debe registrar antes un conteo.'],
    [{ active: false }, 'Ya no está a la venta. Quítala de la nota.'],
    [{ quantity: '12' }, undefined],
    [{ unit: 'litro' as const, quantity: '1.505' }, undefined]
  ])('%o → %s', (over, problem) => {
    expect(lineProblem(line(over))).toBe(problem)
  })

  it('suma importes ya redondeados y usa el precio propio si lo hay', () => {
    const lines = [line({ quantity: '2' }), line({ unit: 'litro', quantity: '1.5', priceCents: 9500 }), line({ priceCents: 14500, ownPriceCents: 12000 })]
    expect(lines.map(lineCents)).toEqual([37800, 14250, 12000])
    expect(noteTotal(lines)).toBe(64050)
    expect(lineCents(line({ quantity: 'x' }))).toBeNull()
    expect(noteTotal([line(), line({ quantity: 'x' })])).toBe(18900)
  })

  it('una nota vacía, con un problema o de más de $999,999.99 no se cobra', () => {
    expect(noteProblem([])).toBe('La nota está vacía.')
    expect(noteProblem([line({ quantity: '14' })])).toBe('Corrige lo marcado antes de cobrar.')
    expect(noteProblem([line({ priceCents: 99_999_999, quantity: '2' })])).toBe('El total no puede pasar de $999,999.99.')
    expect(noteProblem([line()])).toBeUndefined()
  })
})

describe('cobro (008 CA4, CA5, CA13)', () => {
  it('da el cambio o dice cuánto falta', () => {
    expect(checkCash('1,500', 133300)).toEqual({ ok: true, receivedCents: 150000, changeCents: 16700 })
    expect(checkCash('1333', 133300)).toEqual({ ok: true, receivedCents: 133300, changeCents: 0 })
    expect(checkCash('1000', 133300)).toEqual({ ok: false, problem: 'No alcanza para el total.', missingCents: 33300 })
    expect(checkCash('', 133300)).toEqual({ ok: false, problem: 'Escribe con cuánto paga.' })
    expect(checkCash('mil', 133300)).toEqual({ ok: false, problem: 'Escribe un importe como 1,234.50.' })
  })

  it('el número de operación lleva de 6 a 12 cifras; el largo de una tarjeta no pasa (TM7)', () => {
    for (const good of ['123456', '84512067331', '123456789012', ' 123456 ']) expect(operationProblem(good), good).toBeUndefined()
    expect(operationProblem('')).toBe('Escribe el número de operación.')
    for (const bad of ['12345', '1234567890123', '4152313312345678', '12 34 56', '12345a', '-123456', '１２３４５６']) expect(operationProblem(bad), bad).toBe('Escribe de 6 a 12 cifras, sin espacios.')
  })

  it('el precio propio es un importe mayor que cero', () => {
    expect(ownPriceProblem('90')).toBeUndefined()
    expect(ownPriceProblem('0')).toBe('Debe ser mayor que $0.00.')
    expect(ownPriceProblem('')).toBe('Escribe el precio.')
    expect(ownPriceProblem('12,50')).toBe('Usa punto para los centavos: 12.50.')
  })
})

describe('folio y búsqueda (008 CA6, CA9)', () => {
  it('escribe el folio con seis cifras y crece si hace falta', () => {
    expect([1, 124, 1_234_567].map(formatFolio)).toEqual(['F-000001', 'F-000124', 'F-1234567'])
  })
  it('lee un folio o un número de operación', () => {
    expect(parseSaleSearch(' f-000124 ')).toEqual({ folio: 124 })
    expect(parseSaleSearch('124')).toEqual({ folio: 124 })
    expect(parseSaleSearch('000124')).toEqual({ folio: 124, operation: '000124' })
    expect(parseSaleSearch('84512067331')).toEqual({ folio: 84512067331, operation: '84512067331' })
    for (const bad of ['', 'F-', 'hola', "1' OR 1=1", '1234567890123', 'F-0']) expect(parseSaleSearch(bad), bad).toBeNull()
  })
})

describe('datos que cambiaron desde que se agregó (008 CA3, CA8)', () => {
  it('trae lo nuevo, conserva la cantidad y el precio que fijó el administrador, y dice qué cambió', () => {
    const note = [line(), line({ productId: 'p2', name: 'Filtro', ownPriceCents: 9000 }), line({ productId: 'p3', name: 'Bujía' })]
    const fresh = [piece({ priceCents: 19900 }), piece({ productId: 'p2', name: 'Filtro', priceCents: 15000 }), piece({ productId: 'p3', name: 'Bujía' })]
    const { lines, priceChanges } = refreshNote(note, fresh)
    expect(lines.map((l) => [l.quantity, l.priceCents, l.ownPriceCents])).toEqual([['1', 19900, null], ['1', 15000, 9000], ['1', 18900, null]])
    expect(priceChanges).toEqual([{ name: 'Balatas delanteras', from: 18900, to: 19900 }])
    expect(changedText(priceChanges)).toBe('Cambió el precio de Balatas delanteras: de $189.00 a $199.00. Revisa el total antes de cobrar.')
  })
  it('una pieza que ya no existe queda como no disponible', () => {
    expect(refreshNote([line()], []).lines[0]!.active).toBe(false)
  })
})
