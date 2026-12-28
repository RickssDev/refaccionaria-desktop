import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBackupLifecycle, type LifecycleDeps } from './lifecycle'
import { recordingLogger } from './test-support'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

function setup(over: Partial<LifecycleDeps> = {}) {
  const { logger, logs } = recordingLogger()
  const order: string[] = []
  const note = (name: string) => vi.fn(() => void order.push(name))
  const deps = { logger, runDaily: vi.fn(async () => 'done'), idle: () => null, clean: note('limpiar'), closeDatabase: note('cerrar'), quit: note('salir'), relaunch: note('reabrir'), ...over }
  const life = createBackupLifecycle(deps)
  /** Electron vuelve a avisar `will-quit` cuando se llama a `quit`. */
  const willQuit = () => {
    const event = { preventDefault: vi.fn() }
    life.willQuit(event)
    return event.preventDefault.mock.calls.length > 0
  }
  return { life, deps, order, logs, willQuit }
}

describe('ciclo de vida de los respaldos (005 CA1, CA8)', () => {
  it('pide el diario al arrancar y cada minuto, para el cambio de día, y deja de pedirlo al salir', async () => {
    const { life, deps, willQuit } = setup()
    life.start()
    expect(deps.runDaily).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(3 * 60_000)
    expect(deps.runDaily).toHaveBeenCalledTimes(4)
    willQuit()
    await vi.advanceTimersByTimeAsync(5 * 60_000)
    expect(deps.runDaily).toHaveBeenCalledTimes(4)
  })

  it('una falla inesperada del diario queda en el log y no detiene el reloj', async () => {
    const { life, deps, logs } = setup({ runDaily: vi.fn(async () => { throw new TypeError('C:/ruta') }) })
    life.start()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(deps.runDaily).toHaveBeenCalledTimes(2)
    expect(logs.filter((l) => l.message === 'backup.failed').map((l) => l.fields?.context)).toEqual([{ kind: 'daily', error: 'TypeError' }, { kind: 'daily', error: 'TypeError' }])
  })

  it('limpia al abrir y, si no se puede, lo registra y sigue', () => {
    const { life, order } = setup()
    life.clean()
    expect(order).toEqual(['limpiar'])
    const broken = setup({ clean: () => { throw new Error('ocupado') } })
    expect(() => broken.life.clean()).not.toThrow()
    expect(broken.logs).toMatchObject([{ level: 'warn', message: 'backup.clean-failed', fields: { context: { error: 'Error' } } }])
  })

  it('sin nada en curso cierra la base, limpia y sale sin esperar', () => {
    const { order, willQuit } = setup()
    expect(willQuit()).toBe(false)
    expect(order).toEqual(['cerrar', 'limpiar'])
  })

  it('con una copia en curso espera a que termine antes de cerrar la base', async () => {
    let finish!: () => void
    let running: Promise<void> | null = new Promise((r) => (finish = r))
    const { order, willQuit } = setup({ idle: () => running })
    expect(willQuit()).toBe(true)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(order).toEqual([])
    running = null
    finish()
    await vi.advanceTimersByTimeAsync(0)
    expect(order).toEqual(['salir'])
    expect(willQuit()).toBe(false)
    expect(order).toEqual(['salir', 'cerrar', 'limpiar'])
  })

  it('no espera más de 30 s', async () => {
    const { order, willQuit } = setup({ idle: () => new Promise(() => undefined) })
    willQuit()
    await vi.advanceTimersByTimeAsync(29_999)
    expect(order).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(order).toEqual(['salir'])
    expect(willQuit()).toBe(false)
  })

  it('si se abre el programa durante la espera, vuelve a abrir al terminar; en otro momento no', async () => {
    let finish!: () => void
    const running = new Promise<void>((r) => (finish = r))
    const { life, order, willQuit } = setup({ idle: () => running })
    life.reopened()
    willQuit()
    life.reopened()
    life.reopened()
    finish()
    await vi.advanceTimersByTimeAsync(0)
    willQuit()
    expect(order).toEqual(['salir', 'cerrar', 'limpiar', 'reabrir'])
    const calm = setup()
    calm.life.reopened()
    calm.willQuit()
    expect(calm.order).toEqual(['cerrar', 'limpiar'])
  })
})
