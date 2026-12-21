import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// P22: tokens.css es la traducción literal de docs/design/system.md. Un valor que cambia en uno
// sin el otro rompe este test.
const root = resolve(import.meta.dirname, '..', '..')
const systemMd = readFileSync(resolve(root, 'docs/design/system.md'), 'utf8')
const tokensCss = readFileSync(resolve(root, 'src/renderer/styles/tokens.css'), 'utf8')

/** Valores del primer bloque `:root` de tokens.css (el que no está dentro de @media). */
function cssTokens(): Map<string, string> {
  const block = tokensCss.slice(tokensCss.indexOf(':root {'), tokensCss.indexOf('\n}', tokensCss.indexOf(':root {')))
  const map = new Map<string, string>()
  for (const m of block.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) map.set(m[1]!, m[2]!.trim())
  return map
}

function section(title: string): string {
  const start = systemMd.indexOf(`## ${title}`)
  expect(start, `system.md no tiene la sección «${title}»`).toBeGreaterThanOrEqual(0)
  const next = systemMd.indexOf('\n## ', start + 3)
  return systemMd.slice(start, next === -1 ? undefined : next)
}

/** Pares token → valor que fija system.md. */
function documentedTokens(): Map<string, string> {
  const doc = new Map<string, string>()

  // Color: | `--color-x` | `#HEX` | …
  for (const m of section('Color').matchAll(/^\| `(--[a-z0-9-]+)` \| `([^`]+)` \|/gm)) doc.set(m[1]!, m[2]!)

  // Tipografía: | `--text-x` | 22px | — | 1.2 | fijo |  y el fluido con su clamp
  for (const m of section('Tipografía').matchAll(/^\| `(--text-[a-z0-9]+)` \| (\S+) \| [^|]+ \| [^|]+ \| ([^|]+) \|/gm)) {
    const mode = m[3]!.trim()
    const clamp = /`(clamp\([^`]+\))`/.exec(mode)
    doc.set(m[1]!, clamp ? clamp[1]! : m[2]!)
  }

  // Espaciado, radios y medidas: `--token` 44px / 34rem / 1200px; escala --space-1 … --space-8
  const spacing = section('Espaciado, radios, bordes y sombras')
  for (const m of spacing.matchAll(/`(--[a-z0-9-]+)` (\d+(?:\.\d+)?(?:px|rem))/g)) doc.set(m[1]!, m[2]!)
  const scale = /`--space-1` … `--space-8` = ([\d, ]+) px/.exec(spacing)
  expect(scale, 'system.md no fija la escala de espaciado').not.toBeNull()
  scale![1]!.split(',').forEach((v, i) => doc.set(`--space-${i + 1}`, `${v.trim()}px`))
  const gutter = /`--space-gutter` = (\d+px)/.exec(spacing)
  if (gutter) doc.set('--space-gutter', gutter[1]!)

  // Movimiento: solo los tokens en uso (los «No se usa» y «Reservado» no van a tokens.css)
  for (const m of section('Movimiento').matchAll(/^\| `(--[a-z0-9-]+)` \| `?([^|`]+?)`? \| ([^|]+) \|/gm)) {
    if (/no se usa|reservado/i.test(m[3]!)) continue
    doc.set(m[1]!, m[2]!.trim())
  }
  return doc
}

describe('tokens.css = system.md (P22)', () => {
  const css = cssTokens()
  const doc = documentedTokens()

  it('reconoce los tokens que documenta system.md', () => {
    expect(doc.size).toBeGreaterThan(30)
    expect(doc.get('--sheet-max')).toBe('56rem')
    expect(doc.get('--field-search')).toBe('52px')
    expect(doc.get('--col-price')).toBe('7rem')
  })

  it.each([...documentedTokens().entries()])('%s vale %s en tokens.css', (token, value) => {
    expect(css.get(token), `${token} no está en tokens.css`).toBeDefined()
    expect(css.get(token)!.toLowerCase()).toBe(value.toLowerCase())
  })
})
