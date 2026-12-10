import { appendFileSync, existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface LogFields {
  operationId?: string
  actorId?: string
  context?: Record<string, unknown>
}

export interface Logger {
  readonly level: LogLevel
  debug(message: string, fields?: LogFields): void
  info(message: string, fields?: LogFields): void
  warn(message: string, fields?: LogFields): void
  error(message: string, fields?: LogFields): void
}

export interface LoggerOptions {
  dir: string
  level: LogLevel
  /** Tamaño máximo de cada archivo (por defecto 5 MB). */
  maxBytes?: number
  /** Archivos conservados, incluido el activo (por defecto 5). */
  maxFiles?: number
}

export const LOG_FILE = 'app.log'
export const REDACTED = '[redactado]'

const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 }

/**
 * Claves cuyo valor nunca se escribe (P16, docs/observability.md): contraseñas, salarios, datos de
 * contacto de clientes y credenciales. Se comparan sin mayúsculas ni acentos y por inclusión
 * (`apiToken`, `clientePhone`…).
 */
const SENSITIVE = ['password', 'contrasena', 'passwd', 'salary', 'salario', 'sueldo', 'phone', 'telefono', 'celular', 'token', 'secret', 'secreto', 'customer', 'cliente', 'email', 'correo']

const normalize = (key: string) =>
  key
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

const isSensitive = (key: string) => {
  const k = normalize(key)
  return SENSITIVE.some((word) => k.includes(word))
}

function redact(value: unknown, depth = 0): unknown {
  if (depth > 8) return '[profundidad]'
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1))
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, isSensitive(k) ? REDACTED : redact(v, depth + 1)]))
  }
  return value
}

export function levelFor(isPackaged: boolean): LogLevel {
  return isPackaged ? 'info' : 'debug'
}

export function createLogger(options: LoggerOptions): Logger {
  const maxBytes = options.maxBytes ?? 5 * 1024 * 1024
  const maxFiles = Math.max(1, options.maxFiles ?? 5)
  const file = join(options.dir, LOG_FILE)
  const rotated = (n: number) => join(options.dir, `app.${n}.log`)
  mkdirSync(options.dir, { recursive: true })

  function rotate() {
    rmSync(rotated(maxFiles - 1), { force: true })
    for (let n = maxFiles - 2; n >= 1; n--) if (existsSync(rotated(n))) renameSync(rotated(n), rotated(n + 1))
    if (maxFiles > 1) renameSync(file, rotated(1))
    else rmSync(file, { force: true })
  }

  function write(level: LogLevel, message: string, fields: LogFields = {}) {
    if (ORDER[level] < ORDER[options.level]) return
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      ...(fields.operationId ? { operation_id: fields.operationId } : {}),
      ...(fields.actorId ? { actor_id: fields.actorId } : {}),
      ...(fields.context ? { context: redact(fields.context) } : {})
    }
    // El log nunca debe tumbar la app: tamaño, rotación y escritura pueden fallar (disco, permisos).
    try {
      const line = `${JSON.stringify(entry)}\n`
      const size = existsSync(file) ? statSync(file).size : 0
      if (size > 0 && size + Buffer.byteLength(line) > maxBytes) {
        try {
          rotate()
        } catch {
          // Si no se puede rotar, se sigue escribiendo en el archivo activo.
        }
      }
      appendFileSync(file, line, 'utf8')
    } catch {
      // Sin log antes que sin app.
    }
  }

  return {
    level: options.level,
    debug: (m, f) => write('debug', m, f),
    info: (m, f) => write('info', m, f),
    warn: (m, f) => write('warn', m, f),
    error: (m, f) => write('error', m, f)
  }
}
