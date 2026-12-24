import { execFile } from 'node:child_process'
import { realpathSync, statfsSync } from 'node:fs'
import { join, win32 } from 'node:path'
import type { BackupFailure } from '@shared/schemas/backups'

/** ¿La carpeta está en otro disco físico que los datos? `unknown` si Windows no lo dice (ADR 0009). */
export type DiskAnswer = 'other' | 'same' | 'unknown'

export interface DiskDeps {
  run: (file: string, args: string[], timeoutMs: number) => Promise<string>
  /** Ruta real: una letra de red responde `\\servidor\…` y una asignada, su carpeta. */
  realpath: (path: string) => string
  systemRoot: string
}

export interface Disk {
  compare(dataDir: string, folder: string): Promise<DiskAnswer>
  isNetwork(path: string): boolean
  freeBytes(folder: string): number
}

export const DISK_TIMEOUT_MS = 5000

export const runProcess: DiskDeps['run'] = (file, args, timeoutMs) =>
  new Promise((resolve, reject) => {
    // Sin shell: los argumentos llegan tal cual al proceso (TM11).
    execFile(file, args, { timeout: timeoutMs, windowsHide: true, maxBuffer: 64 * 1024 }, (error, stdout) => (error ? reject(error) : resolve(stdout)))
  })

/** Discos físicos de cada letra: `C=0` o, si el volumen ocupa varios, `C=0 1`. */
const script = (letters: string[]) =>
  `foreach ($l in '${letters.join(',')}'.Split(',')) { ` +
  '$d = Get-CimInstance -Query "ASSOCIATORS OF {Win32_LogicalDisk.DeviceID=\'$($l):\'} WHERE AssocClass=Win32_LogicalDiskToPartition" | ForEach-Object { $_.DiskIndex }; ' +
  '"$l=$($d -join \' \')" }'

export function createDisk(over: Partial<DiskDeps> = {}): Disk {
  const deps: DiskDeps = { run: runProcess, realpath: (p) => realpathSync.native(p), systemRoot: process.env.SystemRoot ?? 'C:\\Windows', ...over }
  const real = (path: string) => {
    try {
      return deps.realpath(path)
    } catch {
      return path
    }
  }
  const plain = (path: string) => win32.normalize(path).replace(/^\\\\[?.]\\(?!UNC\\)/i, '')
  /** Solo una letra A–Z sale de aquí hacia el proceso (TM11). */
  const letterOf = (path: string) => /^([a-z]):[\\/]/i.exec(plain(real(path)))?.[1]?.toUpperCase() ?? null

  return {
    async compare(dataDir, folder) {
      const a = letterOf(dataDir)
      const b = letterOf(folder)
      if (!a || !b) return 'unknown'
      if (a === b) return 'same'
      try {
        const out = await deps.run(
          join(deps.systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
          ['-NoProfile', '-NonInteractive', '-Command', script([a, b])],
          DISK_TIMEOUT_MS
        )
        const disks = (letter: string) => new RegExp(`^${letter}=(\\d+(?: \\d+)*)\\s*$`, 'm').exec(out)?.[1]?.split(' ')
        const ofA = disks(a)
        const ofB = disks(b)
        if (!ofA || !ofB) return 'unknown'
        return ofA.some((d) => ofB.includes(d)) ? 'same' : 'other'
      } catch {
        return 'unknown'
      }
    },
    // La ruta real solo se pregunta si hace falta: preguntarla por un `\\servidor` ya es usar la red.
    isNetwork: (path) => plain(path).startsWith('\\\\') || plain(real(path)).startsWith('\\\\'),
    freeBytes(folder) {
      const { bavail, bsize } = statfsSync(folder)
      return bavail * bsize
    }
  }
}

/** Motivo de una copia fallida para la pantalla y la bitácora, sin rutas ni detalles (CA5, TM10). */
export function failureReason(error: unknown, folderExists: boolean): BackupFailure {
  if (!folderExists) return 'disconnected'
  const { code, errcode } = (typeof error === 'object' && error !== null ? error : {}) as { code?: string; errcode?: number }
  const sqlite = errcode === undefined ? null : errcode & 0xff
  if (code === 'ENOSPC' || sqlite === 13) return 'no-space'
  if (code === 'EROFS' || code === 'EACCES' || code === 'EPERM' || sqlite === 8 || sqlite === 14) return 'read-only'
  if (code === 'ENOENT' || code === 'ENXIO' || code === 'ENODEV') return 'disconnected'
  return 'unknown'
}

/**
 * Solo para los e2e, donde datos y destino están en el mismo disco: `REFACCIONARIA_TEST_DISK=other`
 * hace que el destino cuente. La app entregada (empaquetada) la ignora siempre.
 */
export const testDiskIsOther = (env: Record<string, string | undefined>, packaged: boolean): boolean => !packaged && env.REFACCIONARIA_TEST_DISK === 'other'
