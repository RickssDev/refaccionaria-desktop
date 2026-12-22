import { describe, expect, it } from 'vitest'
import { lookupKey, lookupWords } from './lookup-key'

describe('clave normalizada (CA2, CA5)', () => {
  it.each([
    ['BD-FT150', 'bdft150'],
    ['bd ft150', 'bdft150'],
    ['90/90-18', '909018'],
    ['Tornillería', 'tornilleria'],
    ['Piñón', 'pinon'],
    ['20×47×14', '20x47x14'],
    ['20W-50', '20w50'],
    ['Nº 5', 'no5'],
    ['---', ''],
    ['  ', ''],
    ["%_'\"; DROP", 'drop']
  ])('«%s» → «%s»', (text, key) => {
    expect(lookupKey(text)).toBe(key)
  })

  it('parte la búsqueda en palabras y descarta las que no tienen letras ni números', () => {
    expect(lookupWords('bd ft150')).toEqual(['bd', 'ft150'])
    expect(lookupWords('  Balata   —  TRASERA ')).toEqual(['balata', 'trasera'])
    expect(lookupWords('90/90-18')).toEqual(['909018'])
    expect(lookupWords(' % _ ')).toEqual([])
  })
})
