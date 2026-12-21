import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'

// P10: el SQL se escribe siempre con parámetros; nunca plantillas con expresiones ni concatenación.
const sqlCall = "CallExpression[callee.property.name=/^(prepare|exec)$/]"
const sqlRules = [
  { selector: `${sqlCall} > TemplateLiteral[expressions.length>0]`, message: 'SQL parametrizado: sin plantillas con expresiones (P10).' },
  { selector: `${sqlCall} > BinaryExpression[operator='+']`, message: 'SQL parametrizado: sin concatenación (P10).' }
]

// P13: los importes son centavos enteros; solo src/shared/domain/money.ts los lee y escribe.
const moneyMessage = 'Dinero en centavos enteros: usa src/shared/domain/money.ts (P13).'
const moneyRules = [
  { selector: "MemberExpression[property.name=/^(toFixed|parseFloat)$/]", message: moneyMessage },
  { selector: "CallExpression[callee.name='parseFloat']", message: moneyMessage }
]

export default tseslint.config(
  { ignores: ['out/**', 'out-design/**', 'dist/**', 'node_modules/**', 'docs/**', '.ai/**', 'test-results/**', 'playwright-report/**'] },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-syntax': ['error', ...sqlRules]
    }
  },
  {
    // Esta regla sustituye a la anterior en src/, por eso repite las de SQL.
    files: ['src/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...sqlRules, ...moneyRules] }
  },
  {
    files: ['src/renderer/**/*.tsx'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules
  }
)
