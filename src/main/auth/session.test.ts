import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSessionStore } from './session'

// CA4: la sesión vive solo en memoria del main; no se cierra sola por tiempo.
describe('sesión en memoria', () => {
  afterEach(() => vi.useRealTimers())

  it('empieza vacía, se crea al entrar y se borra al salir', () => {
    const store = createSessionStore()
    expect(store.get()).toBeNull()
    store.start({ userId: 'u1', role: 'admin', mustChangePassword: false })
    expect(store.get()).toEqual({ userId: 'u1', role: 'admin', mustChangePassword: false })
    store.end()
    expect(store.get()).toBeNull()
  })

  it('no caduca aunque pasen horas', () => {
    vi.useFakeTimers()
    const store = createSessionStore()
    store.start({ userId: 'u1', role: 'empleado', mustChangePassword: false })
    vi.advanceTimersByTime(24 * 60 * 60 * 1000)
    expect(store.get()).toEqual({ userId: 'u1', role: 'empleado', mustChangePassword: false })
  })

  it('limpia el cambio de contraseña pendiente sin cambiar lo demás', () => {
    const store = createSessionStore()
    store.start({ userId: 'u2', role: 'empleado', mustChangePassword: true })
    store.passwordChanged()
    expect(store.get()).toEqual({ userId: 'u2', role: 'empleado', mustChangePassword: false })
  })

  it('devuelve una copia: quien la lee no puede cambiarla', () => {
    const store = createSessionStore()
    store.start({ userId: 'u1', role: 'empleado', mustChangePassword: false })
    const copy = store.get()!
    ;(copy as { role: string }).role = 'admin'
    expect(store.get()!.role).toBe('empleado')
  })

  it('cambiar la contraseña sin sesión no hace nada', () => {
    const store = createSessionStore()
    store.passwordChanged()
    expect(store.get()).toBeNull()
  })
})
