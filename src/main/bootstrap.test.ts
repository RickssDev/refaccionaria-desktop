import { describe, expect, it, vi } from 'vitest'
import type { Logger, LogFields } from './logging/logger'
import { bootstrap, type BootstrapDeps } from './bootstrap'

function recordingLogger() {
  const entries: { level: string; message: string; fields?: LogFields }[] = []
  const at = (level: string) => (message: string, fields?: LogFields) => void entries.push({ level, message, fields })
  const logger: Logger = { level: 'debug', debug: at('debug'), info: at('info'), warn: at('warn'), error: at('error') }
  return { logger, entries }
}

function deps(overrides: Partial<BootstrapDeps> = {}) {
  const { logger, entries } = recordingLogger()
  const close = vi.fn()
  const base: BootstrapDeps = {
    logger,
    startDatabase: vi.fn(async () => ({ status: { version: '0.1.0', schemaVersion: 1, state: 'ready' as const }, close })),
    registerChannels: vi.fn(),
    createWindow: vi.fn(),
    exit: vi.fn()
  }
  return { deps: { ...base, ...overrides }, entries, close }
}

describe('bootstrap (CA10, TM6)', () => {
  it('con todo correcto registra los canales con el estado, crea la ventana y no sale', async () => {
    const { deps: d, close } = deps()
    const result = await bootstrap(d)
    expect(d.registerChannels).toHaveBeenCalledWith({ version: '0.1.0', schemaVersion: 1, state: 'ready' })
    expect(d.createWindow).toHaveBeenCalledOnce()
    expect(d.exit).not.toHaveBeenCalled()
    result?.close()
    expect(close).toHaveBeenCalledOnce()
  })

  it('si el registro de canales lanza, registra app.fatal con el motivo, sale con 1 y no crea la ventana', async () => {
    const { deps: d, entries, close } = deps({
      registerChannels: () => {
        throw new Error('canal app:x sin regla de acceso')
      }
    })
    const result = await bootstrap(d)
    expect(result).toBeNull()
    const fatal = entries.find((e) => e.message === 'app.fatal')
    expect(fatal?.level).toBe('error')
    expect(JSON.stringify(fatal?.fields)).toContain('canal app:x sin regla de acceso')
    expect(d.exit).toHaveBeenCalledWith(1)
    expect(d.createWindow).not.toHaveBeenCalled()
    expect(close).toHaveBeenCalledOnce()
  })

  it('si la ventana no se puede crear, también registra app.fatal y sale con 1', async () => {
    const { deps: d, entries } = deps({
      createWindow: () => {
        throw new TypeError('sin pantalla')
      }
    })
    await bootstrap(d)
    expect(entries.some((e) => e.message === 'app.fatal')).toBe(true)
    expect(d.exit).toHaveBeenCalledWith(1)
  })
})
