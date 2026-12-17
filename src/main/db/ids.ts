import { randomBytes } from 'node:crypto'

let lastMs = -1
let sequence = 0

/**
 * UUID v7 (RFC 9562): 48 bits de tiempo en ms, versión, 12 bits de secuencia y 62 aleatorios.
 * La secuencia crece dentro del mismo milisegundo, así que los ids se ordenan por creación también
 * como texto (architecture.md → Identificadores).
 */
export function newId(now: number = Date.now()): string {
  if (now === lastMs) {
    sequence = (sequence + 1) & 0xfff
  } else {
    lastMs = now
    sequence = randomBytes(2).readUInt16BE(0) & 0x7ff // deja margen para crecer en el mismo ms
  }
  const bytes = randomBytes(16)
  bytes.writeUIntBE(now, 0, 6)
  bytes[6] = 0x70 | (sequence >> 8)
  bytes[7] = sequence & 0xff
  bytes[8] = 0x80 | (bytes[8]! & 0x3f)
  const hex = bytes.toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
