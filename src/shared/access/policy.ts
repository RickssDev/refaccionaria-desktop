/** Roles de la app (constitución P9). La matriz de permisos completa llega con el objetivo 2. */
export type Role = 'admin' | 'empleado'

/** Regla de acceso de un canal: público dentro de la app o solo para ciertos roles. */
export type Access = 'public' | readonly Role[]

export interface Session {
  userId: string
  role: Role
}
