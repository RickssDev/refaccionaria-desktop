import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LIMITS } from '@shared/domain/catalog-rules'
import type { AuditedField, ProductInput } from '@shared/schemas/catalog'
import { createCatalogQueries } from './catalog-queries'
import { createProductsService, type ProductsService } from './products-service'
import { catalogBase, type CatalogBase } from './test-support'

let base: CatalogBase
let service: ProductsService
beforeEach(async () => {
  base = await catalogBase()
  service = createProductsService(base.deps)
})
afterEach(() => base.db.close())

const create = (over: Partial<ProductInput> = {}, accepted = false) => service.create({ product: base.product(over), accepted }, { operationId: 'op-1' })
const update = (productId: string, over: Partial<ProductInput> = {}, accepted = false) => service.update({ productId, product: base.product(over), accepted }, { operationId: 'op-2' })
function created(over: Partial<ProductInput> = {}) {
  const result = create(over, true)
  if (result.status !== 'ok') throw new Error(JSON.stringify(result))
  return result.id
}
const get = (id: string) => createCatalogQueries(base.db).get(id)!
/** Hace fallar el siguiente evento de la bitácora. */
const breakAudit = () => base.db.exec("CREATE TRIGGER sin_bitacora BEFORE INSERT ON audit_events BEGIN SELECT RAISE(ABORT, 'sin bitácora'); END")

describe('alta (CA5, CA14)', () => {
  it('guarda el producto y un evento con quién, qué y sobre qué, sin espacios a los lados', () => {
    const ft150 = base.addModel('Italika', 'FT150')
    const id = created({ code: ' 0001 ', name: ' Balatas delanteras ', partNumber: 'BD-FT150', price: '$1,234.50', cost: '90', fitments: [{ modelId: ft150, yearFrom: 2019, yearTo: 2024 }] })
    expect(get(id)).toMatchObject({ code: '0001', name: 'Balatas delanteras', partNumber: 'BD-FT150', size: null, priceCents: 123450, costCents: 9000, active: true, universal: false })
    expect(base.events()).toEqual([
      {
        operation_id: 'op-1',
        actor_user_id: base.adminId,
        actor_name: 'Rosa',
        action: 'product.created',
        target_kind: 'producto',
        target_id: id,
        target_name: '0001 · Balatas delanteras',
        result: 'ok',
        detail: { priceCents: 123450, costCents: 9000, universal: false, fitments: ['Italika FT150 2019–2024'], unit: 'pieza', minMilli: null }
      }
    ])
    expect(base.logs).toEqual([{ level: 'info', message: 'product.created', fields: { operationId: 'op-1', actorId: base.adminId, context: { targetId: id } } }])
  })

  it('un código ya usado se rechaza y dice quién lo tiene: con otra escritura o inactivo', () => {
    const id = created({ code: 'BD-FT150', name: 'Balata' })
    service.setActive({ productId: id, active: false })
    expect(create({ code: 'bd ft150', name: 'Otra' })).toEqual({ status: 'duplicate-code', code: 'BD-FT150', name: 'Balata', active: false })
    expect(base.count('products')).toBe(1)
    expect(base.events().at(-1)).toMatchObject({ action: 'product.created', result: 'rechazado', target_id: null, target_name: 'bd ft150 · Otra', detail: { reason: 'duplicate' } })
    expect(base.logs.at(-1)).toMatchObject({ level: 'warn', message: 'product.created.rejected', fields: { context: { reason: 'duplicate' } } })
  })

  it('el nº de parte repetido y el precio menor al costo solo avisan; aceptados, se guarda', () => {
    created({ code: '0001', name: 'Balata', partNumber: 'BD-150' })
    const input = { code: '0002', name: 'Otra', partNumber: 'bd150', price: '80', cost: '90' }
    expect(create(input)).toEqual({ status: 'confirm', warnings: [{ kind: 'duplicate-part', code: '0001', name: 'Balata' }, { kind: 'price-below-cost' }] })
    expect(base.count('products')).toBe(1)
    expect(base.events()).toHaveLength(1)
    expect(create(input, true)).toMatchObject({ status: 'ok' })
    expect(create({ code: '0003', price: '90', cost: '90' })).toMatchObject({ status: 'ok' })
  })
})

describe('datos inválidos (CA7, CA8, CA13, TM5)', () => {
  it('indica cada campo y no guarda nada ni deja evento', () => {
    expect(create({ code: '', name: '  ', categoryId: '', price: '', cost: '-1' })).toEqual({
      status: 'invalid',
      fields: { code: 'Escribe el código.', name: 'Escribe el nombre.', categoryId: 'Elige una categoría.', price: 'Escribe el precio.', cost: 'No puede ser menor que cero.' }
    })
    expect(base.count('products')).toBe(0)
    expect(base.events()).toEqual([])
  })

  it.each([
    ['0', 'Debe ser mayor que $0.00.'],
    ['-5', 'No puede ser menor que cero.'],
    ['12,50', 'Usa punto para los centavos: 12.50.'],
    ['1.234', 'Usa como máximo dos decimales.'],
    ['1000000', 'El máximo es $999,999.99.'],
    ['abc', 'Escribe un importe como 1,234.50.']
  ])('precio «%s»: %s', (price, message) => {
    expect(create({ price })).toEqual({ status: 'invalid', fields: { price: message } })
  })

  it.each(['code', 'name', 'partNumber', 'brand', 'size', 'location', 'notes'] as const)('%s: justo en su límite se guarda, uno más da error en su campo', (field) => {
    expect(create({ [field]: 'ñ'.repeat(LIMITS[field] + 1) })).toEqual({ status: 'invalid', fields: { [field]: `Usa como máximo ${LIMITS[field]} caracteres.` } })
    expect(create({ [field]: 'ñ'.repeat(LIMITS[field]) })).toMatchObject({ status: 'ok' })
  })

  it('código y nombre necesitan al menos una letra o un número', () => {
    expect(create({ code: '---', name: '***' })).toEqual({ status: 'invalid', fields: { code: 'Escribe al menos una letra o un número.', name: 'Escribe al menos una letra o un número.' } })
  })

  it('años invertidos, fuera de rango o encimados, y universal con modelos', () => {
    const ft150 = base.addModel('Italika', 'FT150')
    const problem = (fitments: ProductInput['fitments'], universal = false) => {
      const result = create({ fitments, universal })
      return result.status === 'invalid' ? result.fields.fitments : result.status
    }
    const f = (yearFrom: number | null, yearTo: number | null) => ({ modelId: ft150, yearFrom, yearTo })
    expect(problem([f(2024, 2019)])).toBe('El año final no puede ser menor que el inicial.')
    expect(problem([f(1949, 1960)])).toBe('Escribe un año entre 1950 y 2027.')
    expect(problem([f(2028, null)])).toBe('Escribe un año entre 1950 y 2027.')
    expect(problem([f(null, 2020)])).toBe('Escribe también desde qué año.')
    expect(problem([f(2008, 2012), f(2012, 2020)])).toBe('Esos años se enciman con otros del mismo modelo.')
    expect(problem([f(null, null)], true)).toBe('Un producto universal no lleva modelos: quítalos.')
    expect(problem(Array.from({ length: LIMITS.fitments + 1 }, () => f(null, null)))).toBe('Agrega como máximo 200 compatibilidades.')
    expect(base.count('products')).toBe(0)
    expect(problem([f(2008, 2012), f(2013, null)])).toBe('ok')
  })

  it('una categoría o un modelo que ya no existen dan error en su campo', () => {
    const gone = '019b4000-0000-7000-8000-0000000000ff'
    expect(create({ categoryId: gone, fitments: [{ modelId: gone, yearFrom: null, yearTo: null }] })).toEqual({
      status: 'invalid',
      fields: { categoryId: 'Esa categoría ya no existe. Elige otra.', fitments: 'Una de las motos ya no existe. Quítala y vuelve a agregarla.' }
    })
  })

  it('comillas, marcado e instrucciones se guardan tal cual', () => {
    const name = `<img src=x onerror=alert(1)> '); DROP TABLE products; --`
    expect(get(created({ name })).name).toBe(name)
    expect(base.count('products')).toBe(1)
  })
})

describe('edición (CA7, CA8, CA14, TM4)', () => {
  it('un cambio de precio y costo deja antes → después', () => {
    const id = created({ price: '185', cost: '' })
    expect(update(id, { price: '199.90', cost: '120' })).toEqual({ status: 'ok' })
    expect(get(id)).toMatchObject({ priceCents: 19990, costCents: 12000 })
    expect(base.events().slice(1)).toMatchObject([
      { operation_id: 'op-2', actor_user_id: base.adminId, actor_name: 'Rosa', action: 'product.price-changed', target_id: id, result: 'ok', detail: { price: { from: 18500, to: 19990 }, cost: { from: null, to: 12000 } } }
    ])
    expect(base.logs.at(-1)).toMatchObject({ message: 'product.price-changed', fields: { context: { targetId: id, fields: 'price,cost' } } })
    update(id, { price: '200', cost: '120' })
    expect(base.events().at(-1)!.detail).toEqual({ price: { from: 19990, to: 20000 } })
  })

  it('otros campos y compatibilidades: qué cambió y las motos antes → después', () => {
    const ft150 = base.addModel('Italika', 'FT150')
    const id = created({ fitments: [{ modelId: ft150, yearFrom: 2019, yearTo: 2024 }] })
    expect(update(id, { name: 'Balatas del.', location: 'B-1', universal: true })).toEqual({ status: 'ok' })
    expect(base.events().slice(1)).toMatchObject([
      { action: 'product.updated', target_name: '0001 · Balatas del.', detail: { fields: ['name', 'location'], changes: { name: { from: 'Balatas delanteras', to: 'Balatas del.' }, location: { from: null, to: 'B-1' } }, fitments: { from: ['Italika FT150 2019–2024'], to: ['Universal'] } } }
    ])
    expect(base.count('product_fitments')).toBe(0)
  })

  it.each([
    ['code', { code: 'Z-77' }, '0001', 'Z-77'],
    ['name', { name: 'Zapata' }, 'Balatas delanteras', 'Zapata'],
    ['category', {}, 'Balatas', 'Llantas'],
    ['partNumber', { partNumber: 'BD-1' }, null, 'BD-1'],
    ['brand', { brand: 'Brembo' }, null, 'Brembo'],
    ['size', { size: '110 mm' }, null, '110 mm'],
    ['location', { location: 'B-1' }, null, 'B-1'],
    ['notes', { notes: 'Lleva seguro.' }, null, 'Lleva seguro.'],
    ['unit', { unit: 'litro' }, 'pieza', 'litro'],
    ['minimum', { minimum: '4' }, null, '4 piezas']
  ] as [AuditedField, Partial<ProductInput>, string | null, string][])('editar solo %s lo guarda y deja su valor antes → después (P15)', (field, over, from, to) => {
    const id = created()
    const before = get(id)
    expect(update(id, field === 'category' ? { categoryId: base.categoryId('Llantas') } : over)).toEqual({ status: 'ok' })
    expect(get(id)).not.toEqual(before)
    expect(base.events().slice(1).map((e) => [e.action, e.detail])).toEqual([['product.updated', { fields: [field], changes: { [field]: { from, to } } }]])
    // Y de vuelta: un valor que se borra también dice cuál era.
    expect(update(id)).toEqual({ status: 'ok' })
    expect(base.events().at(-1)!.detail).toEqual({ fields: [field], changes: { [field]: { from: to, to: from } } })
  })

  it('tras editar se encuentra por lo nuevo y ya no por lo viejo (CA2)', () => {
    const old = { code: 'AA1', name: 'Zapata', partNumber: 'PP-1', size: '62 mm', brand: 'Brembo' }
    const now = { code: 'BB2', name: 'Cadena', partNumber: 'QQ-2', size: '45 cm', brand: 'Regina' }
    const id = created(old)
    const total = (text: string) => createCatalogQueries(base.db).search({ text }).total
    for (const text of Object.values(old)) expect([text, total(text)]).toEqual([text, 1])
    expect(update(id, now)).toEqual({ status: 'ok' })
    for (const text of Object.values(now)) expect([text, total(text)]).toEqual([text, 1])
    for (const text of Object.values(old)) expect([text, total(text)]).toEqual([text, 0])
  })

  it('precio y otros campos a la vez: dos eventos de la misma operación', () => {
    const id = created()
    update(id, { price: '200', size: '110 mm' })
    expect(base.events().slice(1).map((e) => [e.operation_id, e.action, e.detail])).toEqual([
      ['op-2', 'product.price-changed', { price: { from: 18500, to: 20000 } }],
      ['op-2', 'product.updated', { fields: ['size'], changes: { size: { from: null, to: '110 mm' } } }]
    ])
  })

  it('guardar sin cambios no deja evento, aunque las compatibilidades lleguen en otro orden', () => {
    const a = base.addModel('Italika', 'FT150')
    const b = base.addModel('Vento', 'Z')
    const fitments = [
      { modelId: a, yearFrom: null, yearTo: null },
      { modelId: b, yearFrom: 2020, yearTo: null }
    ]
    const id = created({ fitments })
    expect(update(id, { fitments: fitments.toReversed(), price: '$185.00' })).toEqual({ status: 'ok' })
    expect(base.events()).toHaveLength(1)
    expect(base.logs).toHaveLength(1)
  })

  it('conserva su propio código y nº de parte, pero no toma los de otro', () => {
    const id = created({ code: '0001', partNumber: 'BD-1' })
    created({ code: '0002', name: 'Otra' })
    expect(update(id, { code: '00-01', partNumber: 'BD1' })).toEqual({ status: 'ok' })
    expect(update(id, { code: '0002' })).toEqual({ status: 'duplicate-code', code: '0002', name: 'Otra', active: true })
    expect(base.events().at(-1)).toMatchObject({ action: 'product.updated', result: 'rechazado', target_id: id, detail: { reason: 'duplicate' } })
    expect(get(id).code).toBe('00-01')
  })
})

describe('desactivar y reactivar (CA11, CA14)', () => {
  it('conserva los datos y deja un evento por cambio; repetirlo no deja otro', () => {
    const id = created()
    expect(service.setActive({ productId: id, active: false }, { operationId: 'op-3' })).toEqual({ status: 'ok' })
    service.setActive({ productId: id, active: false })
    expect(get(id)).toMatchObject({ active: false, code: '0001' })
    service.setActive({ productId: id, active: true })
    expect(base.events().slice(1).map((e) => [e.action, e.target_id, e.detail])).toEqual([
      ['product.deactivated', id, null],
      ['product.reactivated', id, null]
    ])
  })
})

describe('bitácora obligatoria (CA14, TM4)', () => {
  it('si el evento no se puede registrar, el cambio tampoco se guarda', () => {
    const ft150 = base.addModel('Italika', 'FT150')
    const id = created({ fitments: [{ modelId: ft150, yearFrom: null, yearTo: null }] })
    const before = get(id)
    breakAudit()
    expect(() => create({ code: '0002' })).toThrow(/sin bitácora/)
    expect(() => update(id, { price: '1', universal: true })).toThrow(/sin bitácora/)
    expect(() => service.setActive({ productId: id, active: false })).toThrow(/sin bitácora/)
    expect(get(id)).toEqual(before)
    expect(base.count('products')).toBe(1)
  })

  it('sin sesión de administrador falla cerrado', () => {
    base.sessions.start({ userId: base.adminId, role: 'empleado', mustChangePassword: false })
    expect(() => create()).toThrow(/administrador/)
    base.sessions.end()
    expect(() => create()).toThrow(/administrador/)
    expect(base.count('products')).toBe(0)
  })
})

describe('unidad y mínimo (004 CA2, CA13, TM5)', () => {
  it('se guardan al dar de alta y al editar, con su evento', () => {
    const id = created({ unit: 'litro', minimum: '2.5' })
    expect(get(id)).toMatchObject({ unit: 'litro', minMilli: 2500, stockMilli: null })
    expect(base.events()[0]!.detail).toMatchObject({ unit: 'litro', minMilli: 2500 })
    expect(update(id, { unit: 'metro', minimum: '' })).toEqual({ status: 'ok' })
    expect(get(id)).toMatchObject({ unit: 'metro', minMilli: null })
    expect(base.events().slice(1)).toMatchObject([{ action: 'product.updated', detail: { fields: ['unit', 'minimum'], changes: { unit: { from: 'litro', to: 'metro' }, minimum: { from: '2.5 litros', to: null } } } }])
    expect(update(id, { unit: 'metro' })).toEqual({ status: 'ok' })
    expect(base.events()).toHaveLength(2)
  })

  it.each([
    ['pieza', '2.5', 'Se cuenta por pieza: escribe un número entero.'],
    ['pieza', '0', 'Debe ser mayor que cero. Déjalo vacío si no lleva mínimo.'],
    ['litro', '-1', 'No puede ser menor que cero.'],
    ['litro', '2,5', 'Usa punto para los decimales: 2.5.'],
    ['metro', '100000', 'El máximo es 99,999.']
  ] as const)('mínimo por %s de «%s»: %s', (unit, minimum, message) => {
    expect(create({ unit, minimum })).toEqual({ status: 'invalid', fields: { minimum: message } })
  })

  it('con movimientos la unidad ya no cambia, aunque no se pase por la pantalla; lo demás sí', () => {
    const id = created({ minimum: '4' })
    base.stock(id, { stockMilli: 0 })
    expect(update(id, { unit: 'litro', minimum: '4' })).toEqual({ status: 'invalid', fields: { unit: 'Ya tiene movimientos: la unidad no se puede cambiar.' } })
    expect(get(id).unit).toBe('pieza')
    expect(update(id, { minimum: '6', price: '200' })).toEqual({ status: 'ok' })
    expect(get(id)).toMatchObject({ minMilli: 6000, priceCents: 20000, stockMilli: 0 })
  })

  it('editar, desactivar y reactivar no tocan la existencia', () => {
    const id = created()
    base.stock(id, { stockMilli: 7000 })
    update(id, { name: 'Otra', cost: '50' })
    service.setActive({ productId: id, active: false })
    service.setActive({ productId: id, active: true })
    expect(get(id)).toMatchObject({ stockMilli: 7000, costCents: 5000 })
    expect(base.count('stock_movements')).toBe(1)
  })
})
