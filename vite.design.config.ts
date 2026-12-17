import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Vista de diseño (spec 002, T054): las pantallas reales con un `window.api` falso, compiladas
 * aparte en `out-design/` para medirlas con evaluate.mjs. Nunca entra en `out/` ni en el
 * instalador (T028 lo comprueba en el app.asar).
 */
export default defineConfig({
  root: resolve(import.meta.dirname, 'src/renderer/design-preview'),
  base: './',
  resolve: { alias: { '@shared': resolve(import.meta.dirname, 'src/shared') } },
  plugins: [react()],
  build: { outDir: resolve(import.meta.dirname, 'out-design'), emptyOutDir: true },
  preview: { port: 4178, strictPort: true, host: '127.0.0.1' }
})
