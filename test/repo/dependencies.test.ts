import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// P3 / TM12: toda dependencia está verificada y registrada en ADR 0004 con su versión exacta.
const root = resolve(import.meta.dirname, '..', '..')
const read = (path: string) => readFileSync(resolve(root, path), 'utf8')

const pkg = JSON.parse(read('package.json')) as {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}
const declared = { ...pkg.dependencies, ...pkg.devDependencies }

/** Filas `| paquete | versión | …` de las tablas de dependencias del ADR. */
function adrVersions(markdown: string): Map<string, string> {
  const versions = new Map<string, string>()
  for (const line of markdown.split('\n')) {
    const match = /^\|\s*(@?[a-z0-9][\w./-]*)\s*\|\s*(\d+\.\d+\.\d+)\s*\|/.exec(line)
    if (match?.[1] && match[2]) versions.set(match[1], match[2])
  }
  return versions
}

const registered = adrVersions(read('docs/adr/0004-dependencias-base.md'))

describe('dependencias (ADR 0004)', () => {
  it('declara al menos una dependencia', () => {
    expect(Object.keys(declared).length).toBeGreaterThan(0)
  })

  it.each(Object.entries(declared))('%s usa versión exacta, sin ^ ni ~', (_name, version) => {
    expect(version).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it.each(Object.entries(declared))('%s está en ADR 0004 con la misma versión', (name, version) => {
    expect(registered.get(name), `${name} no está registrada en ADR 0004`).toBe(version)
  })

  it('pnpm exige 7 días de antigüedad y solo Electron ejecuta scripts de instalación', () => {
    const workspace = read('pnpm-workspace.yaml')
    expect(workspace).toMatch(/^minimumReleaseAge:\s*10080\b/m)
    expect(workspace).toMatch(/^\s+electron:\s*true\b/m)
    const allowed = [...workspace.matchAll(/^\s+([\w@/.-]+):\s*true\b/gm)].map((m) => m[1])
    expect(allowed).toEqual(['electron'])
  })
})

// TM12 · R10: lo que entra al build sin pasar por package.json también queda registrado.
describe('overrides y acciones del CI (ADR 0006)', () => {
  const adr = (() => {
    try {
      return read('docs/adr/0006-override-y-acciones-ci.md')
    } catch {
      return ''
    }
  })()

  const overridesBlock = /^overrides:\r?\n((?:[ \t]+.*\r?\n?)*)/m.exec(read('pnpm-workspace.yaml'))?.[1] ?? ''
  const overrides = [...overridesBlock.matchAll(/^\s+([\w@/.-]+):\s*['"]?([\w.^~-]+)['"]?/gm)].map((m) => [m[1]!, m[2]!] as const)
  const workflow = read('.github/workflows/ci.yml')

  it('hay overrides y acciones que comprobar', () => {
    expect(overrides.length).toBeGreaterThan(0)
    expect(usesOf(workflow).length).toBeGreaterThan(0)
  })

  it.each(overrides)('el override %s %s está en ADR 0006 con la misma versión', (name, version) => {
    expect(adrVersions(adr).get(name), `${name} no está registrado en ADR 0006`).toBe(version)
  })

  it('cada acción del workflow está fijada por SHA y registrada en ADR 0006 con ese SHA', () => {
    expect(actionProblems(workflow, adr)).toEqual([])
  })

  it('detecta una acción por etiqueta, una con subruta sin registrar y un SHA distinto del ADR (R36)', () => {
    const sha = 'caa296126883cff596d87d8935842f9db880ef25'
    const otherSha = '0'.repeat(40)
    const sample = `steps:\n  - uses: foo/bar@v1\n  - uses: actions/cache/restore@${sha} # v5\n  - uses: actions/cache@${sha}\n  - uses: actions/checkout@${otherSha}\n`
    expect(actionProblems(sample, adr)).toEqual([
      'foo/bar@v1 no está fijada por SHA',
      'actions/cache/restore no está en ADR 0006 con su SHA',
      'actions/checkout no está en ADR 0006 con su SHA'
    ])
  })
})

/** Todo lo que el workflow usa con `uses:` (acciones, subrutas, acciones locales o imágenes). */
function usesOf(workflow: string): string[] {
  return [...workflow.matchAll(/^\s*-?\s*uses:\s*['"]?([^\s'"#]+)/gm)].map((m) => m[1]!)
}

/** Problemas de cada `uses:`: sin SHA de 40 caracteres o sin fila en el ADR con ese SHA. */
function actionProblems(workflow: string, adr: string): string[] {
  const problems: string[] = []
  for (const use of new Set(usesOf(workflow))) {
    const pinned = /^([\w.-]+\/[\w./-]+)@([0-9a-f]{40})$/.exec(use)
    if (!pinned) {
      problems.push(`${use} no está fijada por SHA`)
      continue
    }
    const [, name, sha] = pinned
    const row = adr.split('\n').find((line) => line.startsWith('|') && line.includes(`\`${name}\``))
    if (!row?.includes(sha!)) problems.push(`${name} no está en ADR 0006 con su SHA`)
  }
  return problems
}
