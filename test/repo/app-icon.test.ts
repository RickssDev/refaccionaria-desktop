import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'

// Spec 006 CA7: el ícono del programa y el monograma son el mismo dibujo, con los colores del sistema.
const root = resolve(import.meta.dirname, '..', '..')
const read = (path: string) => readFileSync(resolve(root, path), 'utf8')
const css = read('src/renderer/styles/tokens.css')
const token = (name: string) => new RegExp(`${name}: (#[0-9A-F]{6});`).exec(css)![1]!
const INK = token('--color-text')
const STRIPES = [1, 2, 3, 4].map((n) => token(`--sol-${n}`))
const shapes = (text: string) => [...text.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]!)

/** PNG de 8 bits RGBA sin entrelazar, como lo escribe `pnpm build:icon`. */
function decode(png: Buffer) {
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  expect([...png.subarray(24, 29)]).toEqual([8, 6, 0, 0, 0])
  const parts: Buffer[] = []
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) if (png.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)))
  const raw = inflateSync(Buffer.concat(parts))
  const stride = width * 4
  const out = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]!
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? out[y * stride + x - 4]! : 0
      const up = y > 0 ? out[(y - 1) * stride + x]! : 0
      const corner = x >= 4 && y > 0 ? out[(y - 1) * stride + x - 4]! : 0
      const guess = left + up - corner
      const [a, b, c] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)]
      const paeth = a <= b && a <= c ? left : b <= c ? up : corner
      out[y * stride + x] = raw[y * (stride + 1) + 1 + x]! + [0, left, up, (left + up) >> 1, paeth][filter]!
    }
  }
  /** Color en coordenadas del dibujo (64 × 64), o `null` si es transparente. */
  const at = (x: number, y: number) => {
    const i = Math.floor((y * height) / 64) * stride + Math.floor((x * width) / 64) * 4
    return out[i + 3] === 0 ? null : `#${out.toString('hex', i, i + 3).toUpperCase()}`
  }
  return { width, height, at }
}

describe('ícono del programa (006 CA7)', () => {
  it('icon.svg usa solo los colores del sistema', () => {
    const svg = read('build/icon.svg')
    expect([...svg.matchAll(/#[0-9A-F]{6}/gi)].map((m) => m[0].toUpperCase())).toEqual([...STRIPES, INK])
    expect(svg).not.toMatch(/<(text|script|image)|href/)
  })

  it('el monograma es el mismo dibujo, con los colores por token', () => {
    const drawn = shapes(read('build/icon.svg'))
    const monogram = read('src/renderer/components/monogram.tsx')
    expect(drawn).toHaveLength(5)
    expect(shapes(monogram)).toEqual(drawn)
    expect(monogram).not.toMatch(/#[0-9a-f]{3,6}\b|rotate/i)
    const styles = read('src/renderer/styles/base.css')
    for (const n of [1, 2, 3, 4]) expect(styles).toMatch(new RegExp(`\\.monogram__sol-${n} \\{\\s*fill: var\\(--sol-${n}\\);`))
    expect(styles).toMatch(/\.monogram__letter \{\s*fill: var\(--color-text\);/)
  })

  it('el script lee icon.svg y no queda ningún color anterior', () => {
    const script = read('scripts/build-icon.mjs')
    expect(script).toContain('icon.svg')
    for (const text of [script, read('build/icon.svg')]) expect(text).not.toMatch(/#(?:F5EFE3|FFFDF7|1D1B17|1F45A0)/i)
  })

  it('icon.png es ese dibujo a 256 × 256: franjas, «R» y esquinas transparentes', () => {
    const { width, height, at } = decode(readFileSync(resolve(root, 'build/icon.png')))
    expect([width, height]).toEqual([256, 256])
    expect([8, 24, 40, 56].map((y) => at(6, y))).toEqual(STRIPES)
    expect([at(20, 20), at(20, 48), at(42, 25), at(43, 48)]).toEqual([INK, INK, INK, INK])
    expect(at(31, 25)).toBe(STRIPES[1]) // el hueco de la «R»
    expect([at(0, 0), at(63, 0), at(0, 63), at(63, 63)]).toEqual([null, null, null, null])
  })
})
