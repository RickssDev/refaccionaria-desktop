import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@shared': resolve(import.meta.dirname, 'src/shared') } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    // El disco de la CI puede ser muy lento; las pruebas de velocidad miden con sus propios límites.
    testTimeout: 30_000,
    passWithNoTests: true
  }
})
