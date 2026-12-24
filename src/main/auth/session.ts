import type { Session } from '@shared/access/policy'

export interface SessionStore {
  get(): Session | null
  start(session: Session): void
  end(): void
  /** Tras cambiar la contraseña obligatoria, la sesión queda completa (CA6). */
  passwordChanged(): void
  /** Cambia cada vez que empieza o termina una sesión: distingue dos sesiones del mismo perfil (005). */
  generation(): number
  /** Avisa cada vez que empieza o termina una sesión: lo abierto en la anterior ya no vale (005). */
  onChange(listener: () => void): void
}

/**
 * Sesión única en memoria del proceso main (ADR 0007). El renderer nunca recibe un token; la
 * sesión desaparece al salir o al cerrar la app y no caduca por tiempo (decisión del usuario).
 */
export function createSessionStore(): SessionStore {
  let current: Session | null = null
  let generation = 0
  const listeners: (() => void)[] = []
  const changed = () => {
    generation++
    for (const listener of listeners) listener()
  }
  return {
    get: () => (current ? { ...current } : null),
    start: (session) => {
      current = { ...session }
      changed()
    },
    end: () => {
      current = null
      changed()
    },
    passwordChanged: () => {
      if (current) current = { ...current, mustChangePassword: false }
    },
    generation: () => generation,
    onChange: (listener) => void listeners.push(listener)
  }
}
