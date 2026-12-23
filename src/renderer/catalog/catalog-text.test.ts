import { describe, expect, it } from 'vitest'
import { emptyText, summaryText, type ShownList } from './catalog-text'

const ft150 = { modelId: 'm1', year: null, label: 'Italika FT150' }
const list = (query: Partial<ShownList['query']> = {}, totals: Partial<Omit<ShownList, 'query'>> = {}): ShownList => ({
  query: { text: '', vehicle: null, inactive: false, low: false, ...query },
  total: 0,
  universalTotal: 0,
  lowTotal: 0,
  ...totals
})

describe('lista vacía: nombra todos los filtros puestos (CA1, CA3, CA11)', () => {
  it.each([
    [{}, undefined, 'Aún no hay productos'],
    [{ vehicle: ft150 }, undefined, 'No hay piezas registradas para Italika FT150'],
    [{}, 'Baleros', 'No hay piezas registradas en Baleros'],
    [{ vehicle: ft150 }, 'Baleros', 'No hay piezas registradas en Baleros para Italika FT150'],
    [{ low: true }, undefined, 'No hay nada por surtir'],
    [{ low: true, vehicle: ft150 }, 'Baleros', 'No hay nada por surtir en Baleros para Italika FT150'],
    [{ inactive: true }, undefined, 'No hay productos inactivos'],
    [{ inactive: true, vehicle: ft150 }, 'Baleros', 'No hay productos inactivos en Baleros para Italika FT150'],
    [{ text: ' zapata ' }, undefined, 'No encontramos «zapata»'],
    [{ text: 'zapata', vehicle: ft150 }, 'Baleros', 'No encontramos «zapata» en Baleros para Italika FT150'],
    [{ text: 'zapata', low: true }, undefined, 'No encontramos «zapata» por surtir'],
    [{ text: 'zapata', inactive: true }, undefined, 'No encontramos «zapata» entre los inactivos']
  ] as [Partial<ShownList['query']>, string | undefined, string][])('%j en %s → «%s»', (query, category, text) => {
    expect(emptyText(list(query), category)).toBe(text)
    expect(summaryText(list(query), category)).toBe('')
  })

  it('con piezas no dice nada', () => {
    expect(emptyText(list({ vehicle: ft150 }, { total: 1 }), 'Baleros')).toBe('')
  })
})

describe('resumen de la lista', () => {
  it.each([
    [{}, { total: 5000 }, undefined, '5,000 productos'],
    [{ text: 'bd' }, { total: 1, lowTotal: 1 }, 'Balatas', '1 producto con «bd» en Balatas · 1 por surtir'],
    [{ vehicle: ft150 }, { total: 3, universalTotal: 1 }, undefined, 'Le quedan 3 piezas: 2 de su modelo y 1 para cualquier moto'],
    [{ vehicle: ft150 }, { total: 1 }, 'Balatas', 'Le queda 1 pieza en Balatas: 1 de su modelo y 0 para cualquier moto'],
    [{ low: true, vehicle: ft150 }, { total: 2, lowTotal: 2 }, 'Balatas', '2 productos por surtir para Italika FT150 en Balatas'],
    [{ inactive: true }, { total: 2, lowTotal: 1 }, undefined, '2 productos']
  ] as [Partial<ShownList['query']>, Partial<Omit<ShownList, 'query'>>, string | undefined, string][])('%j %j', (query, totals, category, text) => {
    expect(summaryText(list(query, totals), category)).toBe(text)
  })
})
