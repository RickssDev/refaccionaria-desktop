import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { lineAmount } from '@shared/domain/money'
import type { Ledger, LedgerGetInput, LedgerSaveInput } from '@shared/schemas/ledger'
import { catalogBase, type CatalogBase } from '../catalog/test-support'
import { newId } from '../db/ids'
import { createReturnsService } from '../sales/returns-service'
import { createSalesQueries } from '../sales/sales-queries'
import { createSalesService } from '../sales/sales-service'
import { createStockService } from '../stock/stock-service'
import { createLedgerQueries, type LedgerQueries } from './ledger-queries'
import { createLedgerService, type LedgerService } from './ledger-service'

// Hora local, como el reloj de la PC. El 30 de diciembre de 2026 es miércoles.
const at = (day: number, hour = 12, minute = 0) => new Date(2026, 11, day, hour, minute).getTime()
let base: CatalogBase
let queries: LedgerQueries
let ledger: LedgerService
let now: number
let balatas: string
let aceite: string
let foco: string
beforeEach(async () => {
  base = await catalogBase()
  now = at(30)
  const deps = { ...base.deps, clock: () => now }
  queries = createLedgerQueries(base.db, () => now)
  ledger = createLedgerService(deps)
  balatas = base.piece('0103', { name: 'Balatas', priceCents: 18_900, costCents: 9_000, stockMilli: 900_000 })
  aceite = base.piece('0055', { name: 'Aceite', unit: 'litro', priceCents: 9_500, costCents: 3_333, stockMilli: 900_000 })
  foco = base.piece('0200', { name: 'Foco', priceCents: 5_000, stockMilli: 900_000 })
})
afterEach(() => base.db.close())

/** Hace algo con el reloj en otro momento. */
function when<T>(moment: number, run: () => T): T {
  const today = now
  now = moment
  try {
    return run()
  } finally {
    now = today
  }
}
const PRICE: Record<string, number> = {}
const deps = () => ({ ...base.deps, clock: () => now })
function sell(moment: number, ...lines: [productId: string, quantity: string][]): number {
  return when(moment, () => {
    const seen = base.db.prepare('SELECT price_cents AS c FROM products WHERE id = ?')
    const result = createSalesService(deps()).complete({
      id: newId(),
      lines: lines.map(([productId, quantity]) => ({ productId, quantity, seenPriceCents: (PRICE[productId] = (seen.get(productId) as { c: number }).c) })),
      payment: { method: 'efectivo', received: '900000' }
    })
    if (result.status !== 'ok') throw new Error(JSON.stringify(result))
    return result.folio
  })
}
function giveBack(moment: number, folio: number, quantity: string, condition: 'buena' | 'danada' = 'buena', position = 1) {
  const result = when(moment, () => createReturnsService(deps()).save({ kind: 'devolucion', id: newId(), folio, reason: 'No le quedó', lines: [{ position, quantity, condition }] }))
  if (result.status !== 'ok') throw new Error(JSON.stringify(result))
}
function take(moment: number, productId: string, kind: 'merma' | 'uso' | 'otro', quantity: string) {
  const result = when(moment, () => createStockService(deps()).save({ id: newId(), productId, accepted: true, movement: { kind, quantity, note: 'nota' } }))
  if (result.status !== 'ok') throw new Error(JSON.stringify(result))
}
function note(over: Partial<LedgerSaveInput['entry']> = {}) {
  const id = newId()
  const result = ledger.save({ id, entry: { kind: 'gasto', category: 'renta', date: '2026-12-30', concept: 'Renta', amount: '100', method: 'efectivo', ...over } })
  if (result.status !== 'ok') throw new Error(JSON.stringify(result))
  return id
}
function get(input: LedgerGetInput = { period: 'mes' }): Ledger {
  const result = queries.get(input)
  if (result.status !== 'ok') throw new Error(JSON.stringify(result))
  return result
}
const day = (d: number) => `2026-12-${String(d).padStart(2, '0')}`
const only = (from: number, to = from) => get({ from: day(from), to: day(to) })
const concepts = (page: { entries: { concept: string }[] }) => page.entries.map((e) => e.concept)
const ZERO = { soldCents: 0, otherCents: 0, returnedCents: 0, costCents: 0, damagedCents: 0, wasteCents: 0, useCents: 0, expensesCents: 0 }

describe('periodo y lista (010 CA2, CA13)', () => {
  it('sin nada: ceros y listas vacías, con las fechas del periodo', () => {
    expect(get()).toEqual({ status: 'ok', from: '2026-12-01', to: '2026-12-31', totals: ZERO, categories: [], missing: { count: 0, pieces: [] }, entries: [], next: null })
    expect(get({ period: 'hoy' })).toMatchObject({ from: '2026-12-30', to: '2026-12-30' })
    expect(get({ period: 'semana' })).toMatchObject({ from: '2026-12-28', to: '2027-01-03' })
  })

  it('un periodo mal escrito o al revés vuelve con su mensaje (CA9)', () => {
    expect(queries.get({ from: '2026-12-02', to: '2026-12-01' })).toEqual({ status: 'invalid', fields: { to: 'No puede ser antes de «Desde».' } })
    expect(queries.get({ from: '', to: 'x' })).toMatchObject({ status: 'invalid', fields: { from: 'Elige una fecha.', to: 'Elige una fecha.' } })
  })

  it('solo lo del periodo, del más reciente al más antiguo, con el total de cada tipo', () => {
    note({ concept: 'Noviembre', date: '2026-11-30' })
    note({ concept: 'Primero', date: day(1), amount: '6500' })
    note({ concept: 'Luz', date: day(30), category: 'luz-agua-telefono', amount: '1,240.50', method: 'tarjeta' })
    note({ concept: 'Clutch', date: day(29), kind: 'ingreso', category: 'mano-de-obra', amount: '450' })
    note({ concept: 'Agua', date: day(30), category: 'luz-agua-telefono', amount: '0.50' })
    const month = get()
    expect(concepts(month)).toEqual(['Agua', 'Luz', 'Clutch', 'Primero'])
    expect(month.entries[2]).toEqual({ entryId: expect.any(String) as string, version: 1, kind: 'ingreso', category: 'mano-de-obra', date: day(29), concept: 'Clutch', amountCents: 45_000, method: 'efectivo', removed: null })
    expect(month.categories).toEqual([{ category: 'renta', cents: 650_000 }, { category: 'luz-agua-telefono', cents: 124_100 }])
    expect(month.totals).toEqual({ ...ZERO, expensesCents: 774_100, otherCents: 45_000 })
    expect(concepts(only(29))).toEqual(['Clutch'])
    expect(concepts(get({ period: 'semana' }))).toEqual(['Agua', 'Luz', 'Clutch'])
    expect(concepts(get({ from: '2026-11-30', to: day(1) }))).toEqual(['Primero', 'Noviembre'])
  })

  it('lo corregido usa lo nuevo, también en su nueva fecha; lo quitado se ve y no suma (CA3)', () => {
    const wrong = note({ concept: 'Luz', amount: '900' })
    const twice = note({ concept: 'Repetido', amount: '70' })
    expect(ledger.save({ id: newId(), replaces: { entryId: wrong, version: 1 }, entry: { kind: 'gasto', category: 'otro', date: day(5), concept: 'Luz de verdad', amount: '90', method: 'efectivo' } }).status).toBe('ok')
    expect(ledger.remove({ id: newId(), entryId: twice, version: 1, reason: 'Se anotó dos veces' }).status).toBe('ok')
    expect(get()).toMatchObject({
      totals: { expensesCents: 9_000 },
      categories: [{ category: 'otro', cents: 9_000 }],
      entries: [{ entryId: twice, version: 2, concept: 'Repetido', amountCents: 7_000, removed: { reason: 'Se anotó dos veces', actorName: 'Rosa' } }, { entryId: wrong, version: 2, concept: 'Luz de verdad', removed: null }]
    })
    expect(only(30)).toMatchObject({ totals: ZERO, categories: [] })
    expect(concepts(only(30))).toEqual(['Repetido'])
  })

  it('páginas de 50 sin repetir ni saltar, aunque sean del mismo día', () => {
    for (let i = 1; i <= 120; i++) note({ concept: `Gasto ${i}`, date: day(i <= 60 ? 30 : 29), amount: '1' })
    const first = get()
    expect(first.entries).toHaveLength(50)
    expect(first.totals.expensesCents).toBe(12_000)
    const second = queries.list({ from: first.from, to: first.to, before: first.next! })
    const third = queries.list({ from: first.from, to: first.to, before: second.next! })
    expect(third).toMatchObject({ next: null })
    const all = [first, second, third].flatMap(concepts)
    expect(all).toHaveLength(120)
    expect(new Set(all).size).toBe(120)
    expect([all[0], all[59], all[60], all[119]]).toEqual(['Gasto 60', 'Gasto 1', 'Gasto 120', 'Gasto 61'])
  })
})

describe('cuentas (010 CA4, CA5, CA6)', () => {
  it('lo vendido cuenta de medianoche a medianoche, con el costo que tenía', () => {
    sell(at(27, 23, 59), [balatas, '1'])
    sell(at(28, 0, 0), [balatas, '2'], [aceite, '0.75'])
    sell(at(28, 23, 59), [balatas, '1'])
    sell(at(29, 0, 0), [balatas, '1'])
    base.db.prepare('UPDATE products SET cost_cents = 1').run()
    // 0.75 l × $33.33 = $24.9975 → $25.00
    expect(only(28).totals).toEqual({ ...ZERO, soldCents: 3 * 18_900 + 7_125, costCents: 3 * 9_000 + 2_500 })
  })

  it('lo regresado cuenta el día en que se regresó: buena baja el costo, dañada pasa a perdida', () => {
    const folio = sell(at(20), [balatas, '5'])
    giveBack(at(28), folio, '2')
    giveBack(at(29), folio, '1', 'danada')
    expect(only(20).totals).toEqual({ ...ZERO, soldCents: 94_500, costCents: 45_000 })
    expect(only(28).totals).toEqual({ ...ZERO, returnedCents: 37_800, costCents: -18_000 })
    expect(only(29).totals).toEqual({ ...ZERO, returnedCents: 18_900, costCents: -9_000, damagedCents: 9_000 })
    expect(get().totals).toEqual({ ...ZERO, soldCents: 94_500, returnedCents: 56_700, costCents: 18_000, damagedCents: 9_000 })
  })

  it('devolver por partes suma exactamente el costo vendido, al centavo', () => {
    // Con este costo, redondear cada parte por separado daría un centavo de más.
    base.db.prepare('UPDATE products SET cost_cents = 3350 WHERE id = ?').run(aceite)
    const folio = sell(at(20), [aceite, '1'])
    for (const [i, part] of ['0.333', '0.333', '0.334'].entries()) giveBack(at(21 + i), folio, part)
    const parts = [21, 22, 23].map((d) => -only(d).totals.costCents)
    expect(parts).toEqual([1116, 1115, 1119])
    expect(get().totals.costCents).toBe(0)
  })

  it('merma y uso cuentan aparte con el costo de ese momento; conteos y otros ajustes, no', () => {
    take(at(28), balatas, 'merma', '2')
    take(at(28), aceite, 'uso', '1.5')
    take(at(28), balatas, 'otro', '4')
    base.stock(balatas, { stockMilli: 1000, at: at(28) })
    base.db.prepare('UPDATE products SET cost_cents = 1').run()
    take(at(29), balatas, 'merma', '1')
    expect(only(28).totals).toEqual({ ...ZERO, wasteCents: 18_000, useCents: 5_000 })
    expect(only(29).totals).toEqual({ ...ZERO, wasteCents: 1 })
  })

  it('coincide con «Ventas» y con una cuenta hecha aparte, renglón por renglón', () => {
    // Datos variados pero siempre iguales.
    let seed = 7
    const random = (n: number) => (seed = (seed * 48_271) % 2_147_483_647) % n
    const expected = { ...ZERO }
    for (let i = 0; i < 60; i++) {
      const sold = at(1 + random(28), random(24), random(60))
      const milli = 1 + random(4_000)
      const pieces = 1 + random(5)
      const folio = sell(sold, [aceite, String(milli / 1000)], [balatas, String(pieces)])
      expected.soldCents += lineAmount(milli, 9_500) + pieces * 18_900
      expected.costCents += lineAmount(milli, 3_333) + pieces * 9_000
      if (i % 3 > 0) continue
      const back = 1 + random(milli)
      const damaged = i % 2 === 0
      giveBack(at(29, random(24)), folio, String(back / 1000), damaged ? 'danada' : 'buena')
      expected.returnedCents += lineAmount(back, 9_500)
      expected.costCents -= lineAmount(back, 3_333)
      if (damaged) expected.damagedCents += lineAmount(back, 3_333)
    }
    expect(get().totals).toEqual(expected)
    const sales = createSalesQueries(base.db, () => now)
    for (let d = 1; d <= 30; d++) {
      const { day: shown } = sales.list({ day: day(d) })
      expect(only(d).totals, day(d)).toMatchObject({ soldCents: shown!.cashCents + shown!.cardCents, returnedCents: shown!.returned!.cents })
    }
  })
})

describe('piezas sin costo (010 CA7)', () => {
  it('dice cuántas distintas y cuánto de cada una', () => {
    sell(at(28), [foco, '2'], [balatas, '1'])
    take(at(28), foco, 'uso', '1')
    const sinCosto = base.piece('0010', { name: 'Tornillo', stockMilli: 9_000 })
    take(at(28), sinCosto, 'merma', '4')
    expect(only(28).missing).toEqual({
      count: 2,
      pieces: [{ code: '0010', name: 'Tornillo', unit: 'pieza', quantityMilli: 4_000 }, { code: '0200', name: 'Foco', unit: 'pieza', quantityMilli: 3_000 }]
    })
    expect(only(28).totals).toMatchObject({ costCents: 9_000, wasteCents: 0, useCents: 0 })
    expect(only(29).missing).toEqual({ count: 0, pieces: [] })
  })

  it('ponerle costo después no cambia lo ya vendido', () => {
    sell(at(28), [foco, '2'])
    base.db.prepare('UPDATE products SET cost_cents = 700 WHERE id = ?').run(foco)
    expect(only(28)).toMatchObject({ missing: { count: 1 }, totals: { costCents: 0 } })
    sell(at(29), [foco, '2'])
    expect(only(29)).toMatchObject({ missing: { count: 0 }, totals: { costCents: 1_400 } })
  })

  it('la que volvió buena no falta; la dañada sí', () => {
    const folio = sell(at(28), [foco, '3'])
    giveBack(at(28), folio, '2')
    expect(only(28).missing.pieces).toMatchObject([{ quantityMilli: 1_000 }])
    giveBack(at(28), folio, '1', 'danada')
    expect(only(28).missing.pieces).toMatchObject([{ quantityMilli: 1_000 }])
    giveBack(at(29), sell(at(28), [foco, '1']), '1')
    expect(only(29).missing).toEqual({ count: 0, pieces: [] })
  })
})
