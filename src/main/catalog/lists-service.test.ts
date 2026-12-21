import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createCatalogQueries } from './catalog-queries'
import { createListsService, type ListsService } from './lists-service'
import { createProductsService } from './products-service'
import { catalogBase, type CatalogBase } from './test-support'

let base: CatalogBase
let service: ListsService
beforeEach(async () => {
  base = await catalogBase()
  service = createListsService(base.deps)
})
afterEach(() => base.db.close())

const op = { operationId: 'op-1' }
function model(make: string, name: string, kind: 'moto' | 'cuatrimoto' = 'moto') {
  const result = service.saveModel({ kind, make, name }, op)
  if (result.status !== 'ok') throw new Error(JSON.stringify(result))
  return result.id
}
const models = () => createCatalogQueries(base.db).options().models.map((m) => `${m.make} ${m.name}`)
function useIn(code: string, over: { modelId?: string; categoryId?: string }) {
  const result = createProductsService(base.deps).create({
    product: base.product({ code, ...(over.categoryId ? { categoryId: over.categoryId } : {}), fitments: over.modelId ? [{ modelId: over.modelId, yearFrom: null, yearTo: null }] : [] }),
    accepted: true
  })
  if (result.status !== 'ok') throw new Error(JSON.stringify(result))
}

describe('modelos (CA9, CA14)', () => {
  it('agrega un modelo y deja su evento', () => {
    const id = model(' Honda ', ' TRX 250 ', 'cuatrimoto')
    expect(createCatalogQueries(base.db).options().models).toEqual([{ id, kind: 'cuatrimoto', make: 'Honda', name: 'TRX 250', products: 0 }])
    expect(base.events()).toEqual([
      { operation_id: 'op-1', actor_user_id: base.adminId, actor_name: 'Rosa', action: 'model.created', target_kind: 'modelo', target_id: id, target_name: 'Honda TRX 250', result: 'ok', detail: null }
    ])
    expect(base.logs.at(-1)).toMatchObject({ message: 'model.created', fields: { context: { targetId: id } } })
  })

  it('repetido en la misma marca, con otra escritura, se rechaza con evento; en otra marca, no', () => {
    model('Italika', 'FT-150')
    expect(service.saveModel({ kind: 'moto', make: 'ITÁLIKA', name: 'ft 150' }, op)).toEqual({ status: 'duplicate' })
    expect(base.events().at(-1)).toMatchObject({ action: 'model.created', result: 'rechazado', target_id: null, target_name: 'Italika ft 150', detail: { reason: 'duplicate' } })
    expect(base.logs.at(-1)).toMatchObject({ level: 'warn', message: 'model.created.rejected' })
    model('Vento', 'FT-150')
    expect(base.count('vehicle_models')).toBe(2)
  })

  it('al agregar se usa la escritura registrada de la marca', () => {
    model('Italika', 'FT150')
    model('italika', 'DM200')
    expect(models()).toEqual(['Italika DM200', 'Italika FT150'])
  })

  it('corregir la marca la cambia en todos sus modelos, también con un nombre nuevo', () => {
    const id = model('italika', 'FT150')
    model('italika', 'DM200')
    model('Vento', 'Z')
    expect(service.saveModel({ modelId: id, kind: 'moto', make: 'Italika', name: 'FT150' }, op)).toEqual({ status: 'ok', id })
    expect(models()).toEqual(['Italika DM200', 'Italika FT150', 'Vento Z'])
    expect(base.events().at(-1)).toMatchObject({ action: 'model.updated', target_id: id, target_name: 'Italika FT150', detail: { from: 'italika FT150', to: 'Italika FT150', models: 2 } })
    service.saveModel({ modelId: id, kind: 'moto', make: 'Itálica MX', name: 'FT150' }, op)
    expect(models()).toEqual(['Itálica MX DM200', 'Itálica MX FT150', 'Vento Z'])
    expect(base.count('vehicle_models')).toBe(3)
    // La clave también cambia en todos: agregar otro con la marca nueva la reconoce.
    model('italica mx', 'X')
    expect(models()).toContain('Itálica MX X')
  })

  it('escribir otra marca registrada mueve solo ese modelo, con la escritura registrada', () => {
    const id = model('Italika', 'Z1')
    model('Italika', 'FT150')
    model('Vento', 'Z')
    expect(service.saveModel({ modelId: id, kind: 'moto', make: 'VENTO', name: 'Z1' }, op)).toEqual({ status: 'ok', id })
    expect(models()).toEqual(['Italika FT150', 'Vento Z', 'Vento Z1'])
    expect(base.events().at(-1)!.detail).toEqual({ from: 'Italika Z1', to: 'Vento Z1', models: 1 })
  })

  it('no deja pasar a una marca donde ya existe ese modelo, ni chocar al corregir', () => {
    const id = model('Italika', 'Z')
    model('Italika', 'FT150')
    model('Vento', 'Z')
    expect(service.saveModel({ modelId: id, kind: 'moto', make: 'Vento', name: 'Z' }, op)).toEqual({ status: 'duplicate' })
    expect(service.saveModel({ modelId: id, kind: 'moto', make: 'Italica', name: 'ft-150' }, op)).toEqual({ status: 'duplicate' })
    expect(models()).toEqual(['Italika FT150', 'Italika Z', 'Vento Z'])
    expect(base.events().at(-1)).toMatchObject({ action: 'model.updated', result: 'rechazado', target_id: id, detail: { reason: 'duplicate' } })
  })

  it('corregir el nombre se refleja en sus productos; el tipo también se puede corregir', () => {
    const id = model('Italika', 'FT15')
    useIn('0001', { modelId: id })
    service.saveModel({ modelId: id, kind: 'moto', make: 'Italika', name: 'FT150' }, op)
    expect(createCatalogQueries(base.db).search({ modelId: id }).items[0]!.fitments[0]!.model).toBe('FT150')
    service.saveModel({ modelId: id, kind: 'cuatrimoto', make: 'Italika', name: 'FT150' }, op)
    expect(base.events().at(-1)!.detail).toEqual({ from: 'Italika FT150 (moto)', to: 'Italika FT150 (cuatrimoto)', models: 1 })
  })

  it('en uso no se elimina y dice cuántos productos lo usan; libre, sí', () => {
    const id = model('Italika', 'FT150')
    useIn('0001', { modelId: id })
    useIn('0002', { modelId: id })
    expect(service.deleteModel({ modelId: id }, op)).toEqual({ status: 'in-use', products: 2 })
    expect(base.events().at(-1)).toMatchObject({ action: 'model.deleted', result: 'rechazado', target_kind: 'modelo', target_id: id, detail: { reason: 'in-use', products: 2 } })
    const free = model('Vento', 'Z')
    expect(service.deleteModel({ modelId: free }, op)).toEqual({ status: 'ok' })
    expect(base.events().at(-1)).toMatchObject({ action: 'model.deleted', result: 'ok', target_name: 'Vento Z', detail: null })
    expect(models()).toEqual(['Italika FT150'])
  })
})

describe('categorías (CA10, CA14)', () => {
  it('agrega, renombra y elimina, con su evento', () => {
    const result = service.saveCategory({ name: ' Frenos ' }, op)
    if (result.status !== 'ok') throw new Error('no se guardó')
    expect(service.saveCategory({ categoryId: result.id, name: 'Frenos y discos' }, op)).toEqual({ status: 'ok', id: result.id })
    expect(service.deleteCategory({ categoryId: result.id }, op)).toEqual({ status: 'ok' })
    expect(base.events().map((e) => [e.action, e.target_kind, e.target_id, e.target_name, e.detail])).toEqual([
      ['category.created', 'categoria', result.id, 'Frenos', null],
      ['category.updated', 'categoria', result.id, 'Frenos y discos', { from: 'Frenos', to: 'Frenos y discos' }],
      ['category.deleted', 'categoria', result.id, 'Frenos y discos', null]
    ])
    expect(base.count('categories')).toBe(6)
  })

  it('repetida se rechaza; cambiar solo la escritura de la propia, no', () => {
    expect(service.saveCategory({ name: 'TORNILLERIA' }, op)).toEqual({ status: 'duplicate' })
    const balatas = base.categoryId('Balatas')
    expect(service.saveCategory({ categoryId: balatas, name: 'Llantas' }, op)).toEqual({ status: 'duplicate' })
    expect(base.events().map((e) => [e.action, e.result, e.detail])).toEqual([
      ['category.created', 'rechazado', { reason: 'duplicate' }],
      ['category.updated', 'rechazado', { reason: 'duplicate' }]
    ])
    expect(service.saveCategory({ categoryId: balatas, name: 'BALATAS' }, op)).toEqual({ status: 'ok', id: balatas })
  })

  it('en uso no se elimina', () => {
    useIn('0001', { categoryId: base.categoryId('Balatas') })
    expect(service.deleteCategory({ categoryId: base.categoryId('Balatas') }, op)).toEqual({ status: 'in-use', products: 1 })
    expect(base.events().at(-1)).toMatchObject({ action: 'category.deleted', result: 'rechazado', detail: { reason: 'in-use', products: 1 } })
    expect(base.count('categories')).toBe(6)
  })
})

describe('datos inválidos y bitácora obligatoria (CA7, CA13, CA14)', () => {
  it('vacío, sin letras ni números o más largo que su límite: error en su campo, sin guardar ni evento', () => {
    expect(service.saveModel({ kind: 'moto', make: ' ', name: '--' })).toEqual({ status: 'invalid', fields: { make: 'Escribe la marca.', name: 'Escribe al menos una letra o un número.' } })
    expect(service.saveModel({ kind: 'moto', make: 'a'.repeat(41), name: 'b'.repeat(41) })).toEqual({
      status: 'invalid',
      fields: { make: 'Usa como máximo 40 caracteres.', name: 'Usa como máximo 40 caracteres.' }
    })
    expect(service.saveCategory({ name: '' })).toEqual({ status: 'invalid', fields: { name: 'Escribe el nombre de la categoría.' } })
    expect(service.saveCategory({ name: 'c'.repeat(41) })).toEqual({ status: 'invalid', fields: { name: 'Usa como máximo 40 caracteres.' } })
    expect(service.saveCategory({ name: 'c'.repeat(40) })).toMatchObject({ status: 'ok' })
    expect(base.count('vehicle_models')).toBe(0)
    expect(base.events()).toHaveLength(1)
  })

  it('guardar sin cambios no deja evento', () => {
    const id = model('Italika', 'FT150')
    const balatas = base.categoryId('Balatas')
    expect(service.saveModel({ modelId: id, kind: 'moto', make: ' Italika', name: 'FT150 ' })).toEqual({ status: 'ok', id })
    expect(service.saveCategory({ categoryId: balatas, name: 'Balatas' })).toEqual({ status: 'ok', id: balatas })
    expect(base.events()).toHaveLength(1)
  })

  it('si el evento no se puede registrar, el cambio tampoco se guarda', () => {
    const id = model('Italika', 'FT150')
    base.db.exec("CREATE TRIGGER sin_bitacora BEFORE INSERT ON audit_events BEGIN SELECT RAISE(ABORT, 'sin bitácora'); END")
    expect(() => service.saveModel({ kind: 'moto', make: 'Vento', name: 'Z' })).toThrow(/sin bitácora/)
    expect(() => service.saveModel({ modelId: id, kind: 'moto', make: 'Vento', name: 'Z' })).toThrow(/sin bitácora/)
    expect(() => service.deleteModel({ modelId: id })).toThrow(/sin bitácora/)
    expect(() => service.saveCategory({ name: 'Frenos' })).toThrow(/sin bitácora/)
    expect(() => service.deleteCategory({ categoryId: base.categoryId('Balatas') })).toThrow(/sin bitácora/)
    expect(models()).toEqual(['Italika FT150'])
    expect(base.count('categories')).toBe(6)
  })

  it('sin sesión de administrador falla cerrado', () => {
    base.sessions.end()
    expect(() => service.saveCategory({ name: 'Frenos' })).toThrow(/administrador/)
  })
})
