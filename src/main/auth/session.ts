import type { Session } from '@shared/access/policy'

export interface SessionStore {
  get(): Session | null
  start(session: Session): void
  end(): void
  /** Tras cambiar la contraseña obligatoria, la sesión queda completa (CA6). */
  passwordChanged(): void
}

/**
 * Sesión única en memoria del proceso main (ADR 0007). El renderer nunca recibe un token; la
 * sesión desaparece al salir o al cerrar la app y no caduca por tiempo (decisión del usuario).
 */
export function createSessionStore(): SessionStore {
  let current: Session | null = null
  return {
    get: () => (current ? { ...current } : null),
    start: (session) => {
      current = { ...session }
    },
    end: () => {
      current = null
    },
    passwordChanged: () => {
      if (current) current = { ...current, mustChangePassword: false }
    }
  }
}
