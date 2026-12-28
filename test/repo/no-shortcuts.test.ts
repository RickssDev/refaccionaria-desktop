import { readdirSync, readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// Spec 007 (CA1, CA2; P21): el programa no tiene atajos propios ni escribe teclas en pantalla.
const root = resolve(import.meta.dirname, '..', '..', 'src', 'renderer')
const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .filter((f) => /\.(tsx?|css)$/.test(f) && !/\.test\.tsx?$/.test(f))
  .map((f) => ({ name: relative(root, resolve(root, f)).replaceAll('\\', '/'), code: withoutComments(readFileSync(resolve(root, f), 'utf8')) }))

function withoutComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
}

/** Restos de los atajos: sus etiquetas, su anuncio al lector de pantalla o el código que los ejecutaba. */
const leftovers = (code: string) => code.match(/\bkbd\b|keyshortcuts|useShortcuts|\bshortcut\b|accessKey|(ctrl|alt|meta)Key/gi) ?? []
/** Teclas que el código sí lee. */
const keysRead = (code: string) => [...new Set(code.match(/(?<=')(Enter|Escape|Delete|Tab|Arrow(Up|Down|Left|Right)|F\d{1,2})(?=')/g) ?? [])].sort()
/** Nombres de teclas en un texto, quitando las que el código lee entre comillas. */
const keysShown = (code: string) => code.replace(/'(Enter|Escape|Delete|Tab|Arrow\w+)'/g, '').match(/\b(Ctrl|Alt|Shift|Esc|Supr|Enter|Intro)\b|\bF([1-9]|1[0-2])\b(?!['"]?\s*:)|[↑↓]/g) ?? []

describe('sin atajos de teclado (007)', () => {
  it('revisa las pantallas de verdad y reconoce lo que busca', () => {
    expect(files.length).toBeGreaterThan(30)
    expect(leftovers('<kbd>F2</kbd>')).toHaveLength(2)
    expect(leftovers('<button aria-keyshortcuts={x} />')).toHaveLength(1)
    expect(keysShown('Falta agregarla: pulsa Enter, o ↑ para subir con Alt+E o F2')).toEqual(['Enter', '↑', 'Alt', 'F2'])
    expect(keysShown("if (event.key !== 'Enter') return")).toEqual([])
  })

  it('no queda ninguna etiqueta, anuncio ni función de atajos', () => {
    expect(files.flatMap(({ name, code }) => leftovers(code).map((found) => `${name}: ${found}`))).toEqual([])
  })

  it('ningún texto nombra teclas', () => {
    expect(files.filter(({ name }) => !name.endsWith('.css')).flatMap(({ name, code }) => keysShown(code).map((found) => `${name}: ${found}`))).toEqual([])
  })

  it('solo se leen las teclas de uso normal, en estos controles', () => {
    expect(Object.fromEntries(files.map(({ name, code }) => [name, keysRead(code)] as const).filter(([, keys]) => keys.length > 0))).toEqual({
      'catalog/fitments-editor.tsx': ['Enter'],
      'catalog/piece-row.tsx': ['Enter'],
      'catalog/search-strip.tsx': ['ArrowDown', 'Enter'],
      'catalog/vehicle-field.tsx': ['ArrowDown', 'ArrowUp', 'Enter', 'Escape']
    })
  })

  it('nadie escucha el teclado de toda la ventana', () => {
    expect(files.filter(({ code }) => /(window|document)\.addEventListener\(\s*'key/.test(code)).map(({ name }) => name)).toEqual([])
  })
})
