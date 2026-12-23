import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ProductInput, SearchInput } from '@shared/schemas/catalog'
import { createCatalogQueries, type CatalogQueries } from './catalog-queries'
import { createProductsService } from './products-service'
import { catalogBase, type CatalogBase } from './test-support'

let base: CatalogBase
let queries: CatalogQueries
beforeEach(async () => {
  base = await catalogBase()
  queries = createCatalogQueries(base.db)
})
afterEach(() => base.db.close())

function add(code: string, name: string, over: Partial<ProductInput> = {}) {
  const result = createProductsService(base.deps).create({ product: base.product({ code, name, ...over }), accepted: true })
  if (result.status !== 'ok') throw new Error(`no se pudo preparar ${code}: ${JSON.stringify(result)}`)
  return result.id
}
const deactivate = (productId: string) => createProductsService(base.deps).setActive({ productId, active: false })
const codes = (input: SearchInput, options?: { inactive?: boolean }) => queries.search(input, options).items.map((i) => i.code)

describe('lista y búsqueda (CA1, CA2)', () => {
  it('activos por nombre, sin importar acentos ni mayúsculas, con todo lo que lleva el renglón', () => {
    const ft150 = base.addModel('Italika', 'FT150')
    add('0003', 'Válvula')
    add('0001', 'aceite 4T', { universal: true, categoryId: base.categoryId('Aceites') })
    const id = add('0002', 'Balata trasera', { partNumber: 'BT-150', size: '110 mm', location: 'A-2', notes: 'Par', price: '160', cost: '90.50', brand: 'Marca X', fitments: [{ modelId: ft150, yearFrom: 2019, yearTo: 2024 }] })
    add('0004', 'Balatas delanteras')
    const result = queries.search({})
    expect(result.items.map((i) => i.name)).toEqual(['aceite 4T', 'Balata trasera', 'Balatas delanteras', 'Válvula'])
    expect(result).toMatchObject({ total: 4, universalTotal: 1 })
    expect(result.items[1]).toEqual({
      id,
      code: '0002',
      name: 'Balata trasera',
      categoryName: 'Balatas',
      partNumber: 'BT-150',
      size: '110 mm',
      location: 'A-2',
      priceCents: 16000,
      costCents: 9050,
      notes: 'Par',
      universal: false,
      active: true,
      fitments: [{ modelId: ft150, make: 'Italika', model: 'FT150', yearFrom: 2019, yearTo: 2024 }],
      unit: 'pieza',
      stockMilli: null,
      minMilli: null,
      lastMovement: null
    })
  })

  it('en grupos de 50, sin repetir ni saltar', () => {
    for (let i = 1; i <= 120; i++) add(String(i).padStart(4, '0'), 'Tornillo')
    const pages = [0, 50, 100].map((offset) => queries.search({ offset }))
    expect(pages.map((p) => p.items.length)).toEqual([50, 50, 20])
    expect(pages.map((p) => p.total)).toEqual([120, 120, 120])
    expect(new Set(pages.flatMap((p) => p.items.map((i) => i.id))).size).toBe(120)
  })

  it('encuentra por código, nº de parte, medida, nombre o marca, con todas las palabras y sin importar cómo se escriban', () => {
    add('0001', 'Balatas delanteras', { partNumber: 'BD-FT150' })
    add('0002', 'Llanta trasera', { size: '90/90-18', categoryId: base.categoryId('Llantas') })
    add('0003', 'Piñón', { brand: 'Königs' })
    expect(codes({ text: 'bd ft150' })).toEqual(['0001'])
    expect(codes({ text: '909018' })).toEqual(['0002'])
    expect(codes({ text: '90/90 llanta' })).toEqual(['0002'])
    expect(codes({ text: 'PINON' })).toEqual(['0003'])
    expect(codes({ text: 'konigs' })).toEqual(['0003'])
    expect(codes({ text: '0002' })).toEqual(['0002'])
    expect(codes({ text: 'llanta delanteras' })).toEqual([])
    // Una palabra no se arma juntando el final de un campo con el principio de otro.
    expect(codes({ text: '0001bdft150' })).toEqual([])
    expect(codes({ text: '   ' })).toHaveLength(3)
  })

  it('primero el código exacto, luego el nº de parte exacto y después por nombre', () => {
    add('0001', 'Aceite 6204', {})
    add('0002', 'Zapata', { partNumber: '62-04' })
    add('6204', 'Tornillo')
    add('0003', 'Balero 6204-2RS')
    expect(codes({ text: '6204' })).toEqual(['6204', '0002', '0001', '0003'])
  })

  it('comodines, comillas e instrucciones son texto literal (CA13, TM2)', () => {
    add('0001', 'Balata 100%')
    add('0002', "Junta 'O'Ring'")
    for (const text of ['%', '_', '*', "'", '"', '--', '???']) expect(codes({ text }), text).toEqual([])
    expect(codes({ text: "' OR 1=1 --" })).toEqual([])
    expect(codes({ text: "'; DROP TABLE products; --" })).toEqual([])
    expect(codes({ text: 'b_lata' })).toEqual([])
    expect(codes({ text: 'b%t' })).toEqual([]) // con comodines encontraría «Balata»
    expect(codes({ text: '100%' })).toEqual(['0001'])
    expect(base.count('products')).toBe(2)
  })
})

describe('filtros (CA3)', () => {
  it('por moto, con y sin año, más los universales al final', () => {
    const ft150 = base.addModel('Italika', 'FT150')
    const dm200 = base.addModel('Italika', 'DM200')
    add('0001', 'Zapata', { fitments: [{ modelId: ft150, yearFrom: 2019, yearTo: 2024 }] })
    add('0002', 'Junta', { fitments: [{ modelId: ft150, yearFrom: null, yearTo: null }] })
    add('0003', 'Filtro', { fitments: [{ modelId: ft150, yearFrom: 2025, yearTo: null }] })
    add('0004', 'Cadena', { fitments: [{ modelId: dm200, yearFrom: null, yearTo: null }] })
    add('0005', 'Aceite', { universal: true })
    add('0006', 'Bujía')
    expect(codes({ modelId: ft150 })).toEqual(['0003', '0002', '0001', '0005'])
    expect(codes({ modelId: ft150, year: 2020 })).toEqual(['0002', '0001', '0005'])
    expect(codes({ modelId: ft150, year: 2026 })).toEqual(['0003', '0002', '0005'])
    expect(codes({ modelId: ft150, year: 2018 })).toEqual(['0002', '0005'])
    // Los extremos cuentan: 2019–2024 incluye 2019 y 2024, y «2025 en adelante» empieza en 2025.
    expect(codes({ modelId: ft150, year: 2019 })).toEqual(['0002', '0001', '0005'])
    expect(codes({ modelId: ft150, year: 2024 })).toEqual(['0002', '0001', '0005'])
    expect(codes({ modelId: ft150, year: 2025 })).toEqual(['0003', '0002', '0005'])
    for (const [year, total] of [[2018, 2], [2019, 3], [2024, 3], [2025, 3]] as const) expect(queries.search({ modelId: ft150, year }).total).toBe(total)
    expect(queries.search({ modelId: ft150, year: 2020 })).toMatchObject({ total: 3, universalTotal: 1 })
  })

  it('se combina con el texto y la categoría; el código exacto no adelanta a un universal', () => {
    const ft150 = base.addModel('Italika', 'FT150')
    add('0001', 'Balata A', { fitments: [{ modelId: ft150, yearFrom: null, yearTo: null }] })
    add('0002', 'Aceite', { universal: true, categoryId: base.categoryId('Aceites') })
    add('0003', 'Balata 0002', { fitments: [{ modelId: ft150, yearFrom: null, yearTo: null }] })
    expect(codes({ modelId: ft150, categoryId: base.categoryId('Balatas') })).toEqual(['0003', '0001'])
    expect(codes({ modelId: ft150, text: '0002' })).toEqual(['0003', '0002'])
    expect(codes({ categoryId: base.categoryId('Aceites'), text: 'balata' })).toEqual([])
  })

  it('los inactivos solo salen en su lista (CA11)', () => {
    add('0001', 'Balata')
    deactivate(add('0002', 'Balata vieja'))
    expect(codes({ text: 'balata' })).toEqual(['0001'])
    expect(codes({ text: 'balata' }, { inactive: true })).toEqual(['0002'])
    expect(queries.search({}, { inactive: true }).items[0]!.active).toBe(false)
  })
})

describe('existencia y «Por surtir» (004 CA1, CA9)', () => {
  it('cada pieza y su ficha llevan unidad, existencia, mínimo y último movimiento', () => {
    const id = add('0001', 'Aceite a granel')
    base.stock(id, { unit: 'litro', minMilli: 2500, stockMilli: 18_500, at: 1000 })
    base.stock(id, { stockMilli: 3500, kind: 'uso', at: 500 }) // el reloj se atrasó: manda el orden real
    const expected = { unit: 'litro', stockMilli: 3500, minMilli: 2500, lastMovement: { kind: 'uso', at: 500 } }
    expect(queries.search({}).items[0]).toMatchObject(expected)
    expect(queries.get(id)).toMatchObject(expected)
    expect(queries.get(add('0002', 'Bujía'))).toMatchObject({ unit: 'pieza', stockMilli: null, minMilli: null, lastMovement: null })
  })

  function shelf() {
    const ft150 = base.addModel('Italika', 'FT150')
    const fitments = [{ modelId: ft150, yearFrom: null, yearTo: null }]
    base.stock(add('0001', 'Agotada sin mínimo', { fitments }), { stockMilli: 0 })
    base.stock(add('0002', 'Balata en su mínimo', { fitments }), { minMilli: 4000, stockMilli: 4000 })
    base.stock(add('0003', 'Cadena bajo su mínimo', { universal: true, categoryId: base.categoryId('Aceites') }), { minMilli: 4000, stockMilli: 1000 })
    base.stock(add('0004', 'Disco sobre su mínimo'), { minMilli: 4000, stockMilli: 4001_000 })
    base.stock(add('0005', 'Empaque sin mínimo'), { stockMilli: 1000 })
    base.stock(add('0006', 'Filtro sin contar'), { minMilli: 4000 })
    const inactive = add('0007', 'Gastada')
    base.stock(inactive, { stockMilli: 0 })
    deactivate(inactive)
    return ft150
  }

  it('«Por surtir»: agotadas o en su mínimo o menos; nunca las sin contar, las inactivas ni las que no tienen mínimo', () => {
    shelf()
    expect(codes({ low: true })).toEqual(['0001', '0002', '0003'])
    expect(queries.search({ low: true })).toMatchObject({ total: 3, universalTotal: 1, lowTotal: 3 })
    expect(queries.search({ low: false })).toMatchObject({ total: 6, lowTotal: 3 })
  })

  it('se combina con texto, moto y categoría, y el total por surtir los respeta aunque no se filtre', () => {
    const ft150 = shelf()
    expect(codes({ low: true, modelId: ft150 })).toEqual(['0001', '0002', '0003'])
    expect(codes({ low: true, text: 'minimo' })).toEqual(['0001', '0002', '0003'])
    expect(codes({ low: true, text: 'balata' })).toEqual(['0002'])
    expect(codes({ low: true, categoryId: base.categoryId('Aceites') })).toEqual(['0003'])
    expect(queries.search({ text: 'balata' })).toMatchObject({ total: 1, lowTotal: 1 })
    expect(queries.search({ text: 'empaque' })).toMatchObject({ total: 1, lowTotal: 0 })
    expect(queries.search({ text: '???' })).toMatchObject({ total: 0, lowTotal: 0 })
  })
})

describe('ficha, opciones y código propuesto (CA4, CA5)', () => {
  it('la ficha trae todos los datos y las compatibilidades en orden; una inexistente es null', () => {
    const b = base.addModel('Vento', 'Z')
    const a = base.addModel('Italika', 'FT150')
    const id = add('0001', 'Balata', {
      brand: 'Marca X',
      fitments: [
        { modelId: b, yearFrom: null, yearTo: null },
        { modelId: a, yearFrom: 2019, yearTo: null },
        { modelId: a, yearFrom: 2008, yearTo: 2012 }
      ]
    })
    const product = queries.get(id)!
    expect(product).toMatchObject({ id, brand: 'Marca X', categoryId: base.categoryId('Balatas'), categoryName: 'Balatas', costCents: null, location: null, active: true })
    expect(product.fitments.map((f) => [f.make, f.yearFrom])).toEqual([
      ['Italika', 2008],
      ['Italika', 2019],
      ['Vento', null]
    ])
    expect(queries.get('no-existe')).toBeNull()
  })

  it('las opciones dicen cuántos productos distintos las usan, también inactivos', () => {
    const ft150 = base.addModel('Italika', 'FT150')
    base.addModel('Honda', 'TRX 250', 'cuatrimoto')
    const two = [
      { modelId: ft150, yearFrom: 2008, yearTo: 2012 },
      { modelId: ft150, yearFrom: 2015, yearTo: null }
    ]
    add('0001', 'Balata', { fitments: two })
    deactivate(add('0002', 'Balata vieja', { fitments: two }))
    const { categories, models } = queries.options()
    expect(models.map((m) => [m.kind, m.make, m.name, m.products])).toEqual([
      ['cuatrimoto', 'Honda', 'TRX 250', 0],
      ['moto', 'Italika', 'FT150', 2]
    ])
    expect(categories.map((c) => [c.name, c.products])).toEqual([
      ['Aceites', 0],
      ['Balatas', 2],
      ['Baleros', 0],
      ['Llantas', 0],
      ['Piezas de motor', 0],
      ['Tornillería', 0]
    ])
  })

  it('propone el siguiente código numérico, con cuatro cifras', () => {
    expect(queries.nextCode()).toBe('0001')
    add('0041', 'A')
    add('BD-9000', 'B')
    expect(queries.nextCode()).toBe('0042')
    add('9999', 'C')
    expect(queries.nextCode()).toBe('10000')
  })

  it('siempre propone uno libre: ignora los códigos de fábrica largos y salta claves ocupadas', () => {
    add('0009', 'A')
    add('00-10', 'B')
    add('0011x', 'C')
    for (const long of ['75012345678901234', '750123456789012345', '7501234567890123456', '99999999999999999999']) add(long, 'Fábrica')
    expect(queries.nextCode()).toBe('0011')
    deactivate(add('0011', 'D'))
    expect(queries.nextCode()).toBe('0012')
    add('999999999', 'E')
    expect(queries.nextCode()).toBe('1000000000')
    add('1000000000', 'F')
    expect(queries.nextCode()).toBe('1000000001')
  })
})
