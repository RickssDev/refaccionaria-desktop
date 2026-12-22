import { resolve } from 'node:path'
import { ESLint } from 'eslint'
import stylelint from 'stylelint'
import { beforeAll, describe, expect, it } from 'vitest'

// P10 (SQL parametrizado) y P22 (solo tokens) se verifican con lint; aquí se prueba que las reglas existen y muerden.
const root = resolve(import.meta.dirname, '..', '..')

// El motor de ESLint se crea una vez: la primera pasada carga la configuración y los plugins y,
// con la máquina cargada (p. ej. e2e en paralelo), supera los 5 s por defecto de un test.
let eslint: ESLint
beforeAll(async () => {
  eslint = new ESLint({ cwd: root })
  await eslint.lintText('', { filePath: resolve(root, 'src/main/db/sample.ts') })
}, 30_000)

async function eslintMessages(code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: resolve(root, 'src/main/db/sample.ts') })
  return (result?.messages ?? []).map((m) => `${m.ruleId}: ${m.message}`)
}

async function stylelintWarnings(css: string, file = 'src/renderer/components/sample.css'): Promise<string[]> {
  const { results } = await stylelint.lint({
    code: css,
    codeFilename: resolve(root, file),
    configBasedir: root,
    cwd: root
  })
  return (results[0]?.warnings ?? []).map((w) => w.text)
}

const db = `declare const db: { prepare(sql: string): unknown; exec(sql: string): void }\nconst id = '1'\n`

describe('ESLint · SQL parametrizado (P10)', () => {
  it('rechaza una plantilla con expresión en prepare', async () => {
    const messages = await eslintMessages(`${db}db.prepare(\`select * from t where id = \${id}\`)\n`)
    expect(messages.some((m) => m.includes('sin plantillas'))).toBe(true)
  })

  it('rechaza concatenación en exec', async () => {
    const messages = await eslintMessages(`${db}db.exec('delete from t where id = ' + id)\n`)
    expect(messages.some((m) => m.includes('sin concatenación'))).toBe(true)
  })

  it('acepta SQL con parámetros', async () => {
    const messages = await eslintMessages(`${db}db.prepare('select * from t where id = ?')\n`)
    expect(messages.filter((m) => m.startsWith('no-restricted-syntax'))).toEqual([])
  })
})

describe('ESLint · dinero en centavos (P13)', () => {
  it('rechaza toFixed y parseFloat en src/', async () => {
    for (const code of ['export const a = (1.5).toFixed(2)\n', "export const a = parseFloat('1.5')\n", "export const a = Number.parseFloat('1.5')\n"]) {
      const messages = await eslintMessages(code)
      expect(messages.some((m) => m.includes('P13')), code).toBe(true)
    }
  })

  it('no quita la regla de SQL en src/ y acepta los enteros', async () => {
    expect((await eslintMessages(`${db}db.exec('delete from t where id = ' + id)\n`)).some((m) => m.includes('P10'))).toBe(true)
    expect((await eslintMessages('export const a = Math.trunc(150 / 100)\n')).filter((m) => m.startsWith('no-restricted-syntax'))).toEqual([])
  })
})

describe('stylelint · solo tokens (P22)', () => {
  it('rechaza hex, colores con nombre y medidas literales', async () => {
    const warnings = await stylelintWarnings('.a { color: #fff; background: red; padding: 4px; }')
    expect(warnings.some((w) => w.includes('#fff'))).toBe(true)
    expect(warnings.some((w) => w.includes('"red"'))).toBe(true)
    expect(warnings.some((w) => w.includes('4px'))).toBe(true)
  })

  it('rechaza unidades literales en cualquier propiedad, también dentro de funciones y calc', async () => {
    for (const declaration of ['width: 10px', 'transform: translateY(1px)', 'margin: calc(4px + var(--space-1))', 'box-shadow: 0 1px 2px var(--color-rule)']) {
      const warnings = await stylelintWarnings(`.a { ${declaration}; }`)
      expect(warnings, declaration).not.toEqual([])
    }
  })

  it('acepta tokens', async () => {
    const warnings = await stylelintWarnings('.a { color: var(--color-text); padding: var(--space-1); margin: 0; }')
    expect(warnings).toEqual([])
  })

  it('permite valores literales solo en tokens.css', async () => {
    const warnings = await stylelintWarnings(':root { --color-bg: #F5EFE3; }', 'src/renderer/styles/tokens.css')
    expect(warnings).toEqual([])
  })
})
