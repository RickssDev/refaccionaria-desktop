import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'

// P10: el SQL se escribe siempre con parámetros; nunca plantillas con expresiones ni concatenación.
const sqlCall = "CallExpression[callee.property.name=/^(prepare|exec)$/]"

export default tseslint.config(
  { ignores: ['out/**', 'out-design/**', 'dist/**', 'node_modules/**', 'docs/**', '.ai/**', 'test-results/**', 'playwright-report/**'] },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-syntax': [
        'error',
        { selector: `${sqlCall} > TemplateLiteral[expressions.length>0]`, message: 'SQL parametrizado: sin plantillas con expresiones (P10).' },
        { selector: `${sqlCall} > BinaryExpression[operator='+']`, message: 'SQL parametrizado: sin concatenación (P10).' }
      ]
    }
  },
  {
    files: ['src/renderer/**/*.tsx'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules
  }
)
