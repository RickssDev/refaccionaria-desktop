import { describe, expect, it, vi } from 'vitest'
import { createDisk, failureReason, runProcess, testDiskIsOther, type DiskDeps } from './disk'

const answer = (map: Record<string, string>) => vi.fn(async (_file: string, args: string[]) => {
  const letters = /'([A-Z,]+)'/.exec(args.at(-1)!)![1]!.split(',')
  return letters.map((l) => `${l}=${map[l] ?? ''}`).join('\r\n')
})
const disk = (over: Partial<DiskDeps>) => createDisk({ realpath: (p) => p, systemRoot: 'C:\\Windows', run: answer({ C: '0', D: '0', E: '1' }), ...over })

describe('¿la carpeta está en otro disco? (005 CA4, TM11)', () => {
  it('compara el disco físico, no la letra', async () => {
    expect(await disk({}).compare('C:\\datos', 'E:\\')).toBe('other')
    expect(await disk({}).compare('C:\\datos', 'D:\\respaldos')).toBe('same')
  })

  it.runIf(process.platform === 'win32')('la consulta de verdad a Windows dice en qué disco está esta PC', async () => {
    const letter = process.env.SystemDrive![0]!
    const answers: string[] = []
    // Sin el tope de 5 s: aquí se prueba la respuesta, no la prisa de la máquina.
    const run: DiskDeps['run'] = async (file, args) => {
      answers.push(await runProcess(file, args, 45_000))
      return answers[0]!
    }
    const compared = await createDisk({ realpath: (p) => p, run }).compare(`${letter}:\\datos`, letter === 'B' ? 'A:\\' : 'B:\\')
    expect(answers[0]).toMatch(new RegExp(`^${letter}=\\d+(?: \\d+)*\\s*$`, 'm'))
    // B: no existe en una PC de hoy: Windows no dice dónde está.
    expect(compared).toBe('unknown')
  }, 60_000)

  it('con la misma letra no pregunta a Windows', async () => {
    const run = answer({})
    expect(await disk({ run }).compare('C:\\datos', 'c:\\otra')).toBe('same')
    expect(run).not.toHaveBeenCalled()
  })

  it('un volumen repartido en varios discos comparte disco si coincide alguno', async () => {
    expect(await disk({ run: answer({ C: '0 1', E: '1' }) }).compare('C:\\datos', 'E:\\')).toBe('same')
  })

  it('si la consulta falla, tarda o responde otra cosa, no sabe: nunca dice «otro disco»', async () => {
    const fails: DiskDeps['run'][] = [
      async () => {
        throw new Error('bloqueado')
      },
      async () => '',
      async () => 'C=0',
      async () => 'C=0\nE=hola',
      async () => 'C=\nE=1',
      async () => '<html>'
    ]
    for (const run of fails) expect(await disk({ run }).compare('C:\\datos', 'E:\\')).toBe('unknown')
  })

  it('usa el powershell del sistema, sin perfil, con 5 s de tope, y solo le pasa letras', async () => {
    const run = answer({ C: '0', E: '1' })
    await disk({ run }).compare('C:\\datos', "E:\\a'; Remove-Item x")
    const [file, args, timeout] = run.mock.calls[0] as unknown as [string, string[], number]
    expect(file).toBe('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe')
    expect(args.slice(0, 2)).toEqual(['-NoProfile', '-NonInteractive'])
    expect(args.join(' ')).not.toContain('Remove-Item')
    expect(timeout).toBe(5000)
    const none = answer({})
    for (const folder of ['relativa', '1:\\x', '']) expect(await disk({ run: none }).compare('C:\\datos', folder)).toBe('unknown')
    expect(none).not.toHaveBeenCalled()
  })

  it('sigue la ruta real: una letra que apunta a la misma carpeta es el mismo disco', async () => {
    expect(await disk({ realpath: (p) => p.replace('S:', 'C:') }).compare('C:\\datos', 'S:\\x')).toBe('same')
  })
})

describe('carpetas de red (P12)', () => {
  it('de una ruta de red no se pide la ruta real: preguntarla ya sería usar la red', () => {
    const realpath = vi.fn((p: string) => p)
    expect(disk({ realpath }).isNetwork('\\\\servidor\\x')).toBe(true)
    expect(realpath).not.toHaveBeenCalled()
  })

  it('las reconoce por su ruta y por la ruta real de su letra, sin consultar el disco', () => {
    const run = vi.fn(async () => {
      throw new Error('bloqueado')
    })
    const d = disk({ run, realpath: (p) => (p.startsWith('Z:') ? '\\\\servidor\\compartida' : p) })
    for (const folder of ['\\\\servidor\\x', '//servidor/x', '\\\\?\\UNC\\servidor\\x', 'Z:\\respaldos']) expect(d.isNetwork(folder), folder).toBe(true)
    for (const folder of ['E:\\', 'C:\\Users', '\\\\?\\E:\\x']) expect(d.isNetwork(folder), folder).toBe(false)
    expect(run).not.toHaveBeenCalled()
  })
})

describe('motivos y espacio (CA5, TM6)', () => {
  it('traduce cada error a un motivo', () => {
    const code = (c: string) => Object.assign(new Error('x'), { code: c })
    const sqlite = (errcode: number) => Object.assign(new Error('x'), { code: 'ERR_SQLITE_ERROR', errcode })
    expect(failureReason(code('ENOSPC'), true)).toBe('no-space')
    expect(failureReason(sqlite(13), true)).toBe('no-space')
    for (const c of ['EROFS', 'EACCES', 'EPERM']) expect(failureReason(code(c), true)).toBe('read-only')
    for (const e of [8, 14, 1032]) expect(failureReason(sqlite(e), true)).toBe('read-only')
    for (const c of ['ENOENT', 'ENXIO', 'ENODEV']) expect(failureReason(code(c), true)).toBe('disconnected')
    expect(failureReason(sqlite(14), false)).toBe('disconnected')
    expect(failureReason(sqlite(10), true)).toBe('unknown')
    expect(failureReason('raro', true)).toBe('unknown')
  })

  it('dice cuánto espacio queda en una carpeta real', () => {
    expect(createDisk().freeBytes('.')).toBeGreaterThan(0)
  })

  it('la variable de prueba solo vale sin empaquetar', () => {
    expect(testDiskIsOther({ REFACCIONARIA_TEST_DISK: 'other' }, false)).toBe(true)
    expect(testDiskIsOther({ REFACCIONARIA_TEST_DISK: 'other' }, true)).toBe(false)
    expect(testDiskIsOther({}, false)).toBe(false)
  })
})
