---
lane: chore
status: released
released: v0.9.0 (2026-12-30)
base: 2081457
relates: [005]
covers: []
escalated_to: null
---

# Chore: más tiempo para las pruebas de respaldos

## Problema
En la CI de la solicitud 11, «quien llega durante una copia recibe «busy»…» de `backup-service.test.ts` pasó del límite
de 5 s de Vitest (11.3 s) y detuvo lo que seguía: e2e e instalador. El archivo entero tardó 36.9 s; en la corrida
anterior de `main`, 19.9 s. En la PC de desarrollo pasa tres de tres veces, unos 3 s el archivo. Son copias reales en
disco: lo más probable es que la máquina de la CI fuera lenta, pero no está demostrado.

## Cambio
`src/main/backups/backup-service.test.ts`: límite de 30 s por prueba en ese archivo. Ninguna comprobación cambia, y las
demás pruebas siguen con 5 s. Las medidas de velocidad están en `backup-performance.test.ts`, que no se toca.

## Escalado
«Carril: chore · 6 archivo(s), 1 de código · Escalar: no». Un archivo de prueba; sin código de la app.

## Verificación
- Una prueba temporal de 6 s con el mismo ajuste pasa: el límite nuevo sí se aplica.
- `pnpm test` 992/992 · `pnpm lint` 0 · `pnpm typecheck` 0. La lentitud no se pudo reproducir en esta PC.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-29 | brecha | ¿Ampliar el tiempo de una prueba? | Sí, solo en ese archivo y sin cambiar lo que comprueba | usuario |
