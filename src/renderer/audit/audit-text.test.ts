import { describe, expect, it } from 'vitest'
import type { AuditEvent } from '@shared/schemas/audit'
import type { CatalogAction, CatalogAuditDetail, CatalogRejection } from '@shared/schemas/catalog'
import { eventExtra, eventLabel } from './audit-text'

const event = (action: string, detail: object | null = null, result: AuditEvent['result'] = 'ok'): AuditEvent => ({
  id: 'e1',
  occurredAt: 1,
  actorName: 'Rosa',
  action,
  targetName: 'x',
  result,
  detail: detail as Record<string, unknown> | null
})
const text = (e: AuditEvent) => [eventLabel(e), eventExtra(e)]
const ok = <A extends CatalogAction>(action: A, detail: CatalogAuditDetail[A]) => text(event(action, detail ?? null))
const rejected = (action: CatalogAction, detail: CatalogRejection) => text(event(action, detail, 'rechazado'))

describe('textos de la bitácora · catálogo (CA14)', () => {
  it('productos', () => {
    expect(ok('product.created', { priceCents: 123450, costCents: 9000, universal: false, fitments: ['Italika FT150 2019–2024', 'Vento Z todos los años'] })).toEqual([
      'Producto agregado',
      'precio $1,234.50 · costo $90.00 · le queda a: Italika FT150 2019–2024; Vento Z todos los años'
    ])
    expect(ok('product.created', { priceCents: 100, costCents: null, universal: true, fitments: ['Universal'] })).toEqual(['Producto agregado', 'precio $1.00 · sin costo · le queda a: Universal'])
    expect(ok('product.created', { priceCents: 100, costCents: null, universal: false, fitments: [] })[1]).toBe('precio $1.00 · sin costo · le queda a: sin registrar')
    expect(ok('product.deactivated', undefined)).toEqual(['Producto desactivado', null])
    expect(ok('product.reactivated', undefined)).toEqual(['Producto reactivado', null])
  })

  it('precio y costo, antes → después en pesos', () => {
    expect(ok('product.price-changed', { price: { from: 18500, to: 19990 }, cost: { from: null, to: 12000 } })).toEqual(['Precio cambiado', 'precio $185.00 → $199.90 · costo sin costo → $120.00'])
    expect(ok('product.price-changed', { cost: { from: 12000, to: 13000 } })).toEqual(['Costo cambiado', 'costo $120.00 → $130.00'])
  })

  it('campos editados y compatibilidades, antes → después', () => {
    expect(ok('product.updated', { fields: ['name', 'partNumber', 'location'] })).toEqual(['Producto editado', 'cambió: nombre, nº de parte, ubicación'])
    expect(ok('product.updated', { fields: [], fitments: { from: [], to: ['Universal'] } })).toEqual(['Producto editado', 'le queda a: sin registrar → Universal'])
    expect(ok('product.updated', { fields: ['category', 'code', 'brand', 'size', 'notes'], fitments: { from: ['A 2020', 'B 2021'], to: ['A 2020'] } })[1]).toBe(
      'cambió: categoría, código, marca, medida, notas · le queda a: A 2020; B 2021 → A 2020'
    )
  })

  it('motos y categorías; corregir una marca dice cuántos modelos cambiaron', () => {
    expect(ok('model.created', undefined)).toEqual(['Moto o cuatrimoto agregada', null])
    expect(ok('model.updated', { from: 'italika FT150', to: 'Italika FT150', models: 8 })).toEqual(['Moto o cuatrimoto corregida', 'italika FT150 → Italika FT150 · la marca cambió en 8 modelos'])
    expect(ok('model.updated', { from: 'Italika FT15', to: 'Italika FT150', models: 1 })[1]).toBe('Italika FT15 → Italika FT150')
    expect(ok('model.deleted', undefined)).toEqual(['Moto o cuatrimoto eliminada', null])
    expect(ok('category.created', undefined)).toEqual(['Categoría agregada', null])
    expect(ok('category.updated', { from: 'Frenos', to: 'Frenos y discos' })).toEqual(['Categoría renombrada', 'Frenos → Frenos y discos'])
    expect(ok('category.deleted', undefined)).toEqual(['Categoría eliminada', null])
  })

  it('rechazos con su motivo', () => {
    expect(rejected('product.created', { reason: 'duplicate' })).toEqual(['Alta de producto rechazada', 'código repetido'])
    expect(rejected('product.updated', { reason: 'duplicate' })).toEqual(['Edición de producto rechazada', 'código repetido'])
    expect(rejected('model.created', { reason: 'duplicate' })).toEqual(['Alta de moto o cuatrimoto rechazada', 'ya existe'])
    expect(rejected('model.updated', { reason: 'duplicate' })).toEqual(['Corrección de moto o cuatrimoto rechazada', 'ya existe'])
    expect(rejected('model.deleted', { reason: 'in-use', products: 1 })).toEqual(['Eliminación de moto o cuatrimoto rechazada', 'en uso por 1 producto'])
    expect(rejected('category.created', { reason: 'duplicate' })).toEqual(['Alta de categoría rechazada', 'ya existe'])
    expect(rejected('category.updated', { reason: 'duplicate' })).toEqual(['Cambio de categoría rechazado', 'ya existe'])
    expect(rejected('category.deleted', { reason: 'in-use', products: 12 })).toEqual(['Eliminación de categoría rechazada', 'en uso por 12 productos'])
  })
})

describe('textos de la bitácora · spec 002 sin cambios', () => {
  it.each([
    ['auth.setup', null, 'ok', 'Administrador creado', null],
    ['auth.login', null, 'ok', 'Entrada', null],
    ['auth.login', { reason: 'locked' }, 'rechazado', 'Entrada rechazada (en espera)', null],
    ['auth.login', { reason: 'wrong-password' }, 'rechazado', 'Entrada rechazada (contraseña incorrecta)', null],
    ['auth.lockout', { attempts: 5 }, 'ok', 'Perfil en espera tras 5 intentos fallidos', null],
    ['auth.logout', null, 'ok', 'Salida', null],
    ['account.password-changed', null, 'ok', 'Contraseña cambiada', null],
    ['account.password-changed', { reason: 'wrong-password' }, 'rechazado', 'Cambio de contraseña rechazado', null],
    ['user.created', { role: 'empleado' }, 'ok', 'Perfil creado', null],
    ['user.created', { reason: 'limit-profiles' }, 'rechazado', 'Alta de perfil rechazada (límite)', null],
    ['user.role-changed', { from: 'empleado', to: 'admin' }, 'ok', 'Rol cambiado', 'empleado → administrador'],
    ['user.deactivated', null, 'ok', 'Perfil desactivado', null],
    ['user.reactivated', null, 'ok', 'Perfil reactivado', null],
    ['user.password-reset', null, 'ok', 'Contraseña restablecida', null],
    ['access.denied', { channel: 'users:list' }, 'rechazado', 'Acceso denegado', 'users:list'],
    ['support.admin-reset', null, 'ok', 'Restablecimiento de soporte', null],
    ['support.admin-reset', { reason: 'expired' }, 'rechazado', 'Restablecimiento de soporte rechazado', 'vencido'],
    ['algo.nuevo', { x: 1 }, 'ok', 'algo.nuevo', null]
  ] as const)('%s %j (%s) → «%s»', (action, detail, result, label, extra) => {
    expect(text(event(action, detail, result))).toEqual([label, extra])
  })
})
