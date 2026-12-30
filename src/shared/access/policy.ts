/** Roles de la app (constitución P9). */
export type Role = 'admin' | 'empleado'

/** Regla de acceso de un canal: público dentro de la app o solo para ciertos roles. */
export type Access = 'public' | readonly Role[]

export interface Session {
  userId: string
  role: Role
  /** Tras un restablecimiento, solo puede cambiar su contraseña o salir (CA6). */
  mustChangePassword: boolean
}

/**
 * Matriz de permisos (RS3.a): acción → roles. El main la usa en las guardas de cada canal (el
 * control real) y el renderer para mostrar u ocultar opciones. Las specs siguientes añaden filas.
 */
export const PERMISSIONS = {
  'session.logout': ['admin', 'empleado'],
  'account.change-password': ['admin', 'empleado'],
  'users.manage': ['admin'],
  'audit.read': ['admin'],
  'catalog.read': ['admin', 'empleado'],
  'catalog.manage': ['admin'],
  'stock.manage': ['admin'],
  'backups.manage': ['admin'],
  'sales.sell': ['admin', 'empleado'],
  'sales.discount': ['admin'],
  'sales.read-all': ['admin'],
  'sales.return': ['admin'],
  'ledger.manage': ['admin']
} as const satisfies Record<string, readonly Role[]>

export type Action = keyof typeof PERMISSIONS

/** Roles que pueden hacer una acción; una acción desconocida no la puede hacer nadie. */
export function rolesFor(action: Action): readonly Role[] {
  return Object.hasOwn(PERMISSIONS, action) ? PERMISSIONS[action] : []
}

/** ¿Puede este rol (o nadie, sin sesión) hacer la acción? Denegar por defecto. */
export function can(role: Role | null | undefined, action: Action): boolean {
  return role != null && rolesFor(action).includes(role)
}
