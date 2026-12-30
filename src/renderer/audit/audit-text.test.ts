import { describe, expect, it } from 'vitest'
import type { AuditEvent } from '@shared/schemas/audit'
import type { CatalogAction, CatalogAuditDetail, CatalogRejection } from '@shared/schemas/catalog'
import type { StockAction, StockAuditDetail } from '@shared/schemas/stock'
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
const ok = <A extends CatalogAction | StockAction>(action: A, detail: (CatalogAuditDetail & StockAuditDetail)[A]) => text(event(action, detail ?? null))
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

  it('cada campo editado dice qué decía y qué dice (P15)', () => {
    expect(
      ok('product.updated', {
        fields: ['code', 'name', 'partNumber', 'notes', 'unit', 'minimum'],
        changes: {
          code: { from: '0001', to: '0777' },
          name: { from: 'Balatas delanteras', to: 'Otra cosa' },
          partNumber: { from: null, to: 'BD-1' },
          notes: { from: 'Lleva seguro.', to: null },
          unit: { from: 'pieza', to: 'litro' },
          minimum: { from: '4 piezas', to: '2.5 litros' }
        }
      })[1]
    ).toBe(
      'código «0001» → «0777» · nombre «Balatas delanteras» → «Otra cosa» · nº de parte vacío → «BD-1» · notas «Lleva seguro.» → vacío · unidad «pieza» → «litro» · mínimo «4 piezas» → «2.5 litros»'
    )
    expect(ok('product.updated', { fields: ['size'], changes: { size: { from: null, to: '62 mm' } }, fitments: { from: [], to: ['Universal'] } })[1]).toBe('medida vacío → «62 mm» · le queda a: sin registrar → Universal')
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

describe('textos de la bitácora · existencias (004 CA13)', () => {
  it('entrada: cantidad, antes → después, costo y nota', () => {
    expect(ok('stock.entry', { unit: 'pieza', changeMilli: 6000, beforeMilli: 2000, afterMilli: 8000, costCents: 64000, note: 'nota 1204' })).toEqual([
      'Entrada de mercancía',
      '+6 piezas · 2 → 8 · costo $640.00 · «nota 1204»'
    ])
    expect(ok('stock.entry', { unit: 'litro', changeMilli: 1000, beforeMilli: null, afterMilli: 1000 })[1]).toBe('+1 litro · sin contar → 1')
  })

  it('cada motivo de ajuste', () => {
    const base = { unit: 'pieza', changeMilli: -1000, beforeMilli: 3000, afterMilli: 2000 } as const
    expect(ok('stock.adjusted', { ...base, reason: 'merma' })).toEqual(['Ajuste de existencia: merma o daño', '−1 pieza · 3 → 2'])
    expect(ok('stock.adjusted', { ...base, reason: 'uso', note: 'rampa' })).toEqual(['Ajuste de existencia: uso en el taller', '−1 pieza · 3 → 2 · «rampa»'])
    expect(ok('stock.adjusted', { ...base, reason: 'otro', note: 'x' })[0]).toBe('Ajuste de existencia: otro')
    expect(ok('stock.adjusted', { unit: 'metro', reason: 'conteo', changeMilli: 0, beforeMilli: null, afterMilli: 0 })).toEqual(['Conteo de existencia', '0 metros · sin contar → 0'])
  })

  it('unidad y mínimo en alta y edición; los eventos anteriores se leen igual', () => {
    expect(ok('product.created', { priceCents: 9500, costCents: null, universal: true, fitments: ['Universal'], unit: 'litro', minMilli: 2500 })[1]).toBe('precio $95.00 por litro · sin costo · mínimo 2.5 litros · le queda a: Universal')
    expect(ok('product.created', { priceCents: 9500, costCents: null, universal: true, fitments: ['Universal'], unit: 'pieza', minMilli: null })[1]).toBe('precio $95.00 · sin costo · le queda a: Universal')
    expect(ok('product.updated', { fields: ['unit', 'minimum'] })[1]).toBe('cambió: unidad, mínimo')
  })
})

describe('textos de la bitácora · respaldos (005 CA14)', () => {
  const backupAt = new Date(2026, 11, 20, 9, 3).getTime()
  const of = (action: string, detail: object, result: AuditEvent['result'] = 'ok') => text(event(action, detail, result))

  it('copias en USB', () => {
    expect(of('backup.usb-copied', { backupAt, counts: 'yes' })).toEqual(['Copia en USB', '20 de diciembre de 2026, 9:03'])
    expect(of('backup.usb-copied', { backupAt, counts: 'same-disk' })).toEqual(['Copia guardada, no cuenta como USB', '20 de diciembre de 2026, 9:03 · en el mismo disco que el programa'])
    expect(of('backup.usb-copied', { backupAt, counts: 'unknown-disk' })).toEqual(['Copia guardada, no cuenta como USB', '20 de diciembre de 2026, 9:03 · Windows no dijo en qué disco'])
    expect(of('backup.usb-copied', { reason: 'no-space', backupAt }, 'rechazado')).toEqual(['Copia en USB fallida', 'no hay espacio'])
    expect(of('backup.daily', { reason: 'read-only' }, 'rechazado')).toEqual(['Respaldo diario fallido', 'no se puede escribir ahí'])
  })

  it('restauraciones, también rechazadas, sin fecha conocida y en una PC nueva', () => {
    expect(of('backup.restored', { backupAt, kind: 'daily', from: 'pc' })).toEqual(['Respaldo restaurado', 'respaldo del 20 de diciembre de 2026, 9:03 · diario · de esta PC'])
    expect(of('backup.restored', { backupAt, kind: 'usb', from: 'archivo', newEquipment: true })).toEqual(['Respaldo restaurado', 'respaldo del 20 de diciembre de 2026, 9:03 · copia en USB · de un archivo · en una PC nueva'])
    const rejected = (detail: object) => of('backup.restored', detail, 'rechazado')
    expect(rejected({ reason: 'wrong-password', backupAt })).toEqual(['Restauración rechazada', 'contraseña incorrecta · respaldo del 20 de diciembre de 2026, 9:03'])
    expect(rejected({ reason: 'not-backup' })).toEqual(['Restauración rechazada', 'no es un respaldo del programa · respaldo de fecha desconocida'])
  })

  it.each([
    ['no-space', 'no hay espacio'],
    ['read-only', 'no se puede escribir ahí'],
    ['disconnected', 'se desconectó el disco o la USB'],
    ['network', 'está en la red'],
    ['unknown', 'falla desconocida'],
    ['too-big', 'pesa más de 2 GB'],
    ['not-backup', 'no es un respaldo del programa'],
    ['damaged', 'está dañado o incompleto'],
    ['altered', 'fue modificado fuera del programa'],
    ['newer', 'es de una versión más nueva'],
    ['no-admin', 'no tiene un administrador activo'],
    ['unreadable', 'no se pudo leer'],
    ['wrong-password', 'contraseña incorrecta'],
    ['locked', 'en espera tras 5 intentos']
  ])('motivo «%s»: %s', (reason, expected) => {
    expect(of('backup.restored', { reason }, 'rechazado')).toEqual(['Restauración rechazada', `${expected} · respaldo de fecha desconocida`])
  })

  it.each<[string, object, string]>([
    ['product.created', {}, 'Producto agregado'],
    ['product.updated', {}, 'Producto editado'],
    ['product.price-changed', { price: {} }, 'Precio cambiado'],
    ['model.updated', { from: { toString: null }, to: 1 }, 'Moto o cuatrimoto corregida'],
    ['stock.entry', {}, 'Entrada de mercancía'],
    ['stock.adjusted', { reason: 'constructor' }, 'Ajuste de existencia: constructor'],
    ['backup.restored', { backupAt: 1e300 }, 'Respaldo restaurado'],
    ['backup.restored', { backupAt, kind: 'toString', from: 'pc' }, 'Respaldo restaurado']
  ])('un detalle con otra forma no impide ver la bitácora: %s %j (TM8)', (action, detail, label) => {
    expect(of(action, detail)).toEqual([label, null])
  })

  it('una venta dice total, cómo se pagó, cuántas piezas y los precios que cambió el administrador (008 CA14)', () => {
    expect(of('sale.completed', { totalCents: 133_300, method: 'efectivo', lines: 8 })).toEqual(['Venta', '$1,333.00 en efectivo · 8 piezas distintas'])
    expect(
      of('sale.completed', { totalCents: 20_000, method: 'tarjeta', operationNumber: '84512067331', lines: 1, discounts: [{ code: '0067', name: 'Filtro de aire', from: 14_500, to: 12_000 }, { code: '0081', name: 'Bujía', from: 9_000, to: 8_000 }] })
    ).toEqual(['Venta', '$200.00 con tarjeta, operación 84512067331 · 1 pieza · precio cambiado: 0067 Filtro de aire $145.00 → $120.00; 0081 Bujía $90.00 → $80.00'])
    expect(of('sale.completed', {})).toEqual(['Venta', null])
  })

  it('una cancelación o devolución dice cuánto se regresó, qué piezas, cómo venían y por qué (009 CA12)', () => {
    const lines = [{ code: '0021', name: 'Bujía', unit: 'pieza', quantityMilli: 2000, condition: 'danada' }, { code: '0055', name: 'Aceite', unit: 'litro', quantityMilli: 1500, condition: 'buena' }]
    expect(of('sale.cancelled', { refundCents: 27_250, saleMethod: 'efectivo', reason: 'Se cobró a otro cliente', lines })).toEqual([
      'Venta cancelada',
      'se regresó $272.50 en efectivo · 0021 Bujía, 2 piezas, dañada; 0055 Aceite, 1.5 litros, buena · motivo: «Se cobró a otro cliente»'
    ])
    expect(of('sale.returned', { refundCents: 6_500, saleMethod: 'tarjeta', reason: 'Rosca floja', lines: [{ ...lines[0], quantityMilli: 1000 }] })).toEqual([
      'Devolución',
      'se regresó $65.00 en efectivo · la venta se pagó con tarjeta · 0021 Bujía, 1 pieza, dañada · motivo: «Rosca floja»'
    ])
    expect(of('sale.returned', { refundCents: 1 })).toEqual(['Devolución', null])
  })

  it('gastos y otros ingresos: qué se anotó, qué cambió y por qué se quitó (010 CA11)', () => {
    const rent = { category: 'renta', date: '2026-12-01', concept: 'Renta', amountCents: 650_000, method: 'transferencia' }
    expect(of('expense.created', rent)).toEqual(['Gasto anotado', '$6,500.00 por transferencia · Renta · del 1 dic 2026'])
    expect(of('income.created', { ...rent, category: 'mano-de-obra', method: 'efectivo' })).toEqual(['Ingreso anotado', '$6,500.00 en efectivo · Mano de obra · del 1 dic 2026'])
    expect(of('income.removed', { ...rent, category: 'servicio', method: 'tarjeta', reason: 'No se cobró' })).toEqual(['Ingreso quitado', '$6,500.00 con tarjeta · Servicio · del 1 dic 2026 · motivo: «No se cobró»'])
    expect(of('expense.removed', { ...rent, reason: 'Repetido' })[0]).toBe('Gasto quitado')
    const changes = { category: { from: 'renta', to: 'otro' }, date: { from: '2026-12-01', to: '2026-12-02' }, concept: { from: 'Renta', to: 'Renta y luz' }, amountCents: { from: 1, to: 200 }, method: { from: 'efectivo', to: 'tarjeta' } }
    expect(of('expense.corrected', { changes })).toEqual([
      'Gasto corregido',
      'importe $0.01 → $2.00 · concepto «Renta» → «Renta y luz» · tipo Renta → Otro · fecha 1 dic 2026 → 2 dic 2026 · en efectivo → con tarjeta'
    ])
    expect(of('income.corrected', { changes: { amountCents: { from: 1, to: 2 } } })).toEqual(['Ingreso corregido', 'importe $0.01 → $0.02'])
    expect(of('expense.corrected', {})).toEqual(['Gasto corregido', null])
  })

  it('un intento de restaurar con perfiles ya creados se entiende', () => {
    expect(of('access.denied', { channel: 'setup:restore', reason: 'profiles-exist' }, 'rechazado')).toEqual(['Acceso denegado', 'restaurar como PC nueva: ya hay perfiles'])
    expect(of('access.denied', { channel: 'users:list', reason: 'role' }, 'rechazado')).toEqual(['Acceso denegado', 'users:list'])
  })
})
