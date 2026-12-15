import { describe, expect, it } from 'vitest'
import { can, PERMISSIONS, rolesFor, type Action } from './policy'

// RS3.a: una sola matriz acción → roles que usan el main (guardas) y el renderer (mostrar u ocultar).
describe('matriz de permisos (CA9)', () => {
  it('fija exactamente las acciones de la spec 002', () => {
    expect(PERMISSIONS).toEqual({
      'session.logout': ['admin', 'empleado'],
      'account.change-password': ['admin', 'empleado'],
      'users.manage': ['admin'],
      'audit.read': ['admin']
    })
  })

  it('el administrador puede todo', () => {
    for (const action of Object.keys(PERMISSIONS) as Action[]) expect(can('admin', action)).toBe(true)
  })

  it('el empleado solo sale y cambia su contraseña', () => {
    expect(can('empleado', 'session.logout')).toBe(true)
    expect(can('empleado', 'account.change-password')).toBe(true)
    expect(can('empleado', 'users.manage')).toBe(false)
    expect(can('empleado', 'audit.read')).toBe(false)
  })

  it('sin sesión no puede nada, y una acción desconocida se deniega', () => {
    for (const action of Object.keys(PERMISSIONS) as Action[]) expect(can(null, action)).toBe(false)
    expect(can('admin', 'users.delete' as Action)).toBe(false)
    expect(rolesFor('users.delete' as Action)).toEqual([])
  })

  it('rolesFor devuelve la regla de acceso de un canal', () => {
    expect(rolesFor('users.manage')).toEqual(['admin'])
  })
})
