import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createLogger, levelFor, LOG_FILE, REDACTED } from './logger'

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'refaccionaria-log-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const lines = (file = LOG_FILE) =>
  readFileSync(join(dir, file), 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l) as Record<string, unknown>)

describe('logger', () => {
  it('escribe una línea JSON con timestamp, level, message y operation_id', () => {
    const log = createLogger({ dir, level: 'debug' })
    log.info('app.start', { operationId: 'op-1', context: { version: '0.1.0' } })
    const [entry] = lines()
    expect(entry).toMatchObject({ level: 'info', message: 'app.start', operation_id: 'op-1', context: { version: '0.1.0' } })
    expect(new Date(String(entry?.timestamp)).toString()).not.toBe('Invalid Date')
  })

  it('redacta claves sensibles, también anidadas y en listas (P16, TM11)', () => {
    const log = createLogger({ dir, level: 'debug' })
    log.warn('ipc.rejected', {
      context: {
        password: 'secreta',
        user: { contraseña: 'x', salario: 123400, Telefono: '5512345678' },
        items: [{ token: 'abc' }],
        apiToken: 'zzz',
        channel: 'app:get-status'
      }
    })
    const raw = readFileSync(join(dir, LOG_FILE), 'utf8')
    for (const secret of ['secreta', '123400', '5512345678', 'abc', 'zzz']) expect(raw).not.toContain(secret)
    expect(lines()[0]?.context).toMatchObject({
      password: REDACTED,
      user: { contraseña: REDACTED, salario: REDACTED, Telefono: REDACTED },
      items: [{ token: REDACTED }],
      apiToken: REDACTED,
      channel: 'app:get-status'
    })
  })

  it('usa nivel info cuando la app está empaquetada y debug en desarrollo', () => {
    expect(levelFor(true)).toBe('info')
    expect(levelFor(false)).toBe('debug')
  })

  it('descarta los mensajes por debajo del nivel', () => {
    const log = createLogger({ dir, level: 'info' })
    log.debug('detalle')
    log.info('visible')
    expect(lines().map((e) => e.message)).toEqual(['visible'])
  })

  it('rota al superar el tamaño y conserva como máximo maxFiles archivos', () => {
    const log = createLogger({ dir, level: 'debug', maxBytes: 300, maxFiles: 3 })
    for (let i = 0; i < 40; i++) log.info('evento', { context: { i } })
    const files = readdirSync(dir).sort()
    expect(files).toEqual(['app.1.log', 'app.2.log', 'app.log'])
    for (const f of files) expect(readFileSync(join(dir, f)).byteLength).toBeLessThanOrEqual(300)
    expect(lines().at(-1)?.context).toEqual({ i: 39 })
  })

  it('no lanza si la rotación falla (app.1.log es una carpeta) (CA9)', () => {
    mkdirSync(join(dir, 'app.1.log'))
    const log = createLogger({ dir, level: 'debug', maxBytes: 200, maxFiles: 2 })
    expect(() => {
      for (let i = 0; i < 20; i++) log.info('evento', { context: { i } })
    }).not.toThrow()
  })
})
