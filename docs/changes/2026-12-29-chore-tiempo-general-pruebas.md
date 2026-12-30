---
lane: chore
status: released
released: v0.9.0 (2026-12-30)
base: 843fe98
relates: []
covers: []
escalated_to: null
---

# Chore: 30 s de límite para todas las pruebas de Vitest

## Problema
En la CI de `main` (corrida 52631367232) dos pruebas pasaron del límite de 5 s de Vitest: «los textos, importes y
búsquedas del catálogo no llegan a app.log» (`privacy.test.ts`) y «un movimiento «venta» exige su venta…»
(`migrations.test.ts`). Detuvieron e2e e instalador. El mismo código había pasado en la solicitud 11, y en la PC de
desarrollo tardan 131 y 82 ms. Entre las dos corridas, `migrations.test.ts` pasó de 21.0 a 38.5 s y `privacy.test.ts`
de 8.8 a 20.4 s; las que casi no usan el disco apenas cambiaron. Lo más probable es el disco de la máquina de la CI.
La ficha `2026-12-29-chore-tiempo-pruebas-respaldo` amplió el límite solo en un archivo y no bastó.

## Cambio
`vitest.config.ts`: `testTimeout` de 5 a 30 s. Ninguna comprobación cambia. Las pruebas de velocidad conservan sus
propios límites medidos con aserciones, y las que ya declaran su tiempo lo conservan. A cambio, una prueba trabada tarda
hasta 30 s en avisar.

## Escalado
«Carril: chore · 2 archivo(s), 1 de código · Escalar: no». Configuración de pruebas; sin código de la app.

## Verificación
- Una prueba temporal de 6 s, sin ajuste propio, pasa: el límite nuevo sí se aplica.
- `pnpm test` 992/992 · `pnpm lint` 0 · `pnpm typecheck` 0. La lentitud no se pudo reproducir en esta PC.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-29 | brecha | ¿Ampliar el límite general de las pruebas? | Sí, a 30 s, sin cambiar lo que comprueban | usuario |
