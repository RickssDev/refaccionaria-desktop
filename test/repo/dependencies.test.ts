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
  const actions = [...new Set([...read('.github/workflows/ci.yml').matchAll(/uses:\s*([\w.-]+\/[\w.-]+)@([0-9a-f]{40})/g)].map((m) => `${m[1]}@${m[2]}`))]

  it('hay overrides y acciones que comprobar', () => {
    expect(overrides.length).toBeGreaterThan(0)
    expect(actions.length).toBeGreaterThan(0)
  })

  it.each(overrides)('el override %s %s está en ADR 0006 con la misma versión', (name, version) => {
    expect(adrVersions(adr).get(name), `${name} no está registrado en ADR 0006`).toBe(version)
  })

  it.each(actions)('la acción %s está en ADR 0006 con su SHA', (action) => {
    const [name, sha] = action.split('@') as [string, string]
    const row = adr.split('\n').find((line) => line.startsWith('|') && line.includes(`\`${name}\``))
    expect(row, `${name} no está en ADR 0006`).toBeDefined()
    expect(row).toContain(sha)
  })
})
