import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// P14: la existencia la escribe la base al insertar un movimiento. Ningún código de producción la
// escribe, ni reemplaza filas (`OR REPLACE` se salta los triggers de borrado).
const root = resolve(import.meta.dirname, '..', '..')

/** Lo que hay entre SET y su WHERE (el que no está entre paréntesis) o la comilla que cierra el SQL: lo que sigue solo lee. */
function setClause(sql: string, quote: string): string {
  let depth = 0
  for (const token of sql.matchAll(/[()`'"]|\bWHERE\b/gi)) {
    if (token[0] === '(') depth++
    else if (token[0] === ')') depth--
    else if (token[0] === quote || (depth === 0 && /where/i.test(token[0]))) return sql.slice(0, token.index)
  }
  return sql
}

function problemsIn(code: string): string[] {
  const found: string[] = []
  if (/\bOR\s+REPLACE\b|\bREPLACE\s+INTO\b/i.test(code)) found.push('reemplaza filas')
  for (const match of code.matchAll(/([`'"]?)\s*\bUPDATE\s+(?:OR\s+\w+\s+)?products\s+SET\s/gi)) if (/\bstock_milli\s*=/i.test(setClause(code.slice(match.index + match[0].length), match[1]!))) found.push('actualiza la existencia')
  for (const [, columns] of code.matchAll(/\bINSERT\s+(?:OR\s+\w+\s+)?INTO\s+products\s*\(([^)]*)\)/gi)) if (/\bstock_milli\b/i.test(columns!)) found.push('inserta la existencia')
  if (/\bDO\s+UPDATE\s+SET\b[\s\S]*?\bstock_milli\s*=/i.test(code)) found.push('actualiza la existencia')
  return found
}

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((f) => f.isFile() && /\.(ts|tsx)$/.test(f.name) && !/\.test\.tsx?$|^test-support\.ts$/.test(f.name))
    .map((f) => join(f.parentPath, f.name))

describe('la existencia solo cambia por movimientos (P14, CA7, TM3)', () => {
  it.each([
    'db.prepare("UPDATE products SET stock_milli = ? WHERE id = ?")',
    "db.prepare('UPDATE products SET cost_cents = ?, stock_milli=? WHERE id = ?')",
    'db.exec(`UPDATE products\n  SET stock_milli = 0`)',
    'db.prepare("UPDATE products SET unit = \'pieza\', stock_milli = 0 WHERE id = ?")',
    'db.exec(`UPDATE products SET cost_cents = (SELECT max(cost_cents) FROM stock_movements WHERE note = "x"), stock_milli = 0`)',
    "db.prepare('INSERT INTO products (id, code, stock_milli) VALUES (?, ?, ?)')",
    "db.prepare('INSERT OR REPLACE INTO products (id) VALUES (?)')",
    "db.prepare('REPLACE INTO stock_movements (id) VALUES (?)')",
    "db.prepare('INSERT INTO products (id) VALUES (?) ON CONFLICT DO UPDATE SET stock_milli = 1')"
  ])('detecta «%s»', (code) => {
    expect(problemsIn(code)).not.toEqual([])
  })

  it.each([
    "db.prepare('SELECT * FROM products WHERE stock_milli = 0')",
    "db.prepare('UPDATE products SET cost_cents = ? WHERE id = ? AND stock_milli = ?')",
    "db.prepare('INSERT INTO products (id, code) VALUES (?, ?)')",
    "text.replace('a', 'b')"
  ])('no confunde «%s»', (code) => {
    expect(problemsIn(code)).toEqual([])
  })

  it('ningún archivo de producción lo hace', () => {
    const files = sources(join(root, 'src'))
    expect(files.length).toBeGreaterThan(70)
    expect(files.flatMap((f) => problemsIn(readFileSync(f, 'utf8')).map((p) => `${f}: ${p}`))).toEqual([])
  })
})
