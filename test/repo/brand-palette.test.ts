import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// Spec 006: los colores de la marca, su contraste y que no quede ninguno de los anteriores.
const root = resolve(import.meta.dirname, '..', '..')
const read = (path: string) => readFileSync(resolve(root, path), 'utf8')
const css = new Map([...read('src/renderer/styles/tokens.css').matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]))

/** Valor final de un token, siguiendo `var(--otro)`. */
function color(token: string): string {
  const value = css.get(token)
  expect(value, `${token} no está en tokens.css`).toBeDefined()
  const link = /^var\((--[a-z0-9-]+)\)$/.exec(value!)
  return link ? color(link[1]!) : value!.toUpperCase()
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high! + 0.05) / (low! + 0.05)
}

// Copiados el 2026-12-28 de refaccionaria-web/docs/specs/006-rediseno-visual/design.md, aprobado por el
// usuario el 2026-12-24. Son repositorios separados (ADR 0003): si la web cambia uno, se cambia aquí.
// Nombre aquí ← nombre en la web; difieren los dos primeros.
const WEB: [here: string, web: string, value: string][] = [
  ['--color-surface', '--color-bg', '#FFFFFF'],
  ['--color-bg', '--color-surface-2', '#F5F3F1'],
  ['--color-text', '--color-text', '#141211'],
  ['--color-text-muted', '--color-text-muted', '#5A5450'],
  ['--color-bar', '--color-bar', '#141211'],
  ['--color-on-bar', '--color-on-bar', '#FFFFFF'],
  ['--color-on-bar-muted', '--color-on-bar-muted', '#C9C4BE'],
  ['--color-primary', '--color-primary', '#C9302C'],
  ['--color-primary-strong', '--color-primary-strong', '#A82420'],
  ['--color-on-primary', '--color-on-primary', '#FFFFFF'],
  ['--color-border', '--color-border', '#8A837D'],
  ['--color-rule', '--color-rule', '#E2DEDA'],
  ['--sol-1', '--sol-1', '#F5DA83'],
  ['--sol-2', '--sol-2', '#F6AE4D'],
  ['--sol-3', '--sol-3', '#E96A47'],
  ['--sol-4', '--sol-4', '#D43F3B'],
  ['--color-danger', '--color-danger', '#9B1C1C'],
  ['--color-danger-bg', '--color-danger-bg', '#FBE9E7'],
  ['--color-success', '--color-success', '#1F6B3A'],
  ['--color-success-bg', '--color-success-bg', '#E6F2EA'],
  ['--color-warning', '--color-warning', '#7A4B00'],
  ['--color-warning-bg', '--color-warning-bg', '#FDF1CF']
]

// Los pares que existen en pantalla. Decorativos, sin mínimo: --color-rule, las franjas y el filete
// naranja de los avisos; nunca son la única señal.
const TEXT: [text: string, on: string[]][] = [
  ['--color-text', ['--color-surface', '--color-bg', '--sol-1', '--sol-2', '--color-danger-bg', '--color-warning-bg']],
  ['--color-text-muted', ['--color-surface', '--color-bg', '--sol-1']],
  ['--color-on-primary', ['--color-primary', '--color-primary-strong']],
  ['--color-on-bar', ['--color-bar']],
  ['--color-on-bar-muted', ['--color-bar']],
  ['--color-bar', ['--color-on-bar']], // «Mi contraseña» cuando es la pantalla actual
  ['--color-danger', ['--color-surface', '--color-bg', '--color-danger-bg']],
  ['--color-success', ['--color-surface', '--color-success-bg']],
  ['--color-warning', ['--color-surface', '--color-warning-bg']]
]
const SHAPE: [shape: string, on: string[]][] = [
  ['--color-border', ['--color-surface', '--color-bg', '--color-warning-bg']],
  ['--color-text', ['--color-surface', '--color-bg', '--sol-1']], // filete de lo elegido y de la opción señalada
  ['--color-focus', ['--color-surface', '--color-bg']],
  ['--color-focus-on-bar', ['--color-bar']],
  ['--sol-2', ['--color-bar']], // subrayado de la sección actual
  ['--color-on-bar-muted', ['--color-bar']],
  ['--color-danger', ['--color-surface', '--color-bg', '--sol-1']] // contorno de peligro y de «Agotado»
]
const pairs = (list: [string, string[]][]) => list.flatMap(([a, on]) => on.map((b) => [a, b] as const))

const OLD = /#(?:F5EFE3|FFFDF7|1D1B17|5B554A|1F45A0|8A8273|D9CFBC|A42A1F|8A5A00|FBEFD0)\b/i
function sources(dir: string): string[] {
  return readdirSync(resolve(root, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : /\.(tsx?|css|html)$/.test(e.name) ? [join(dir, e.name)] : []))
}

describe('paleta de la marca (006)', () => {
  it.each(WEB)('%s = %s de la tienda web (CA8)', (here, _web, value) => {
    expect(color(here)).toBe(value)
  })

  it.each(pairs(TEXT))('%s se lee sobre %s (4.5:1)', (text, on) => {
    expect(contrast(color(text), color(on))).toBeGreaterThanOrEqual(4.5)
  })

  it.each(pairs(SHAPE))('%s se distingue sobre %s (3:1)', (shape, on) => {
    expect(contrast(color(shape), color(on))).toBeGreaterThanOrEqual(3)
  })

  it('no queda ningún color anterior en src/ (CA1)', () => {
    expect(OLD.test('fondo: #f5efe3;')).toBe(true)
    const files = sources('src')
    expect(files.length).toBeGreaterThan(50)
    expect(files.filter((file) => OLD.test(read(file)))).toEqual([])
  })

  it('la ventana abre con el fondo del programa, sin destello (CA7)', () => {
    expect(/backgroundColor: '(#[0-9A-Fa-f]{6})'/.exec(read('src/main/window/create-main-window.ts'))?.[1]).toBe(color('--color-bg'))
  })
})
