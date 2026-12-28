---
lane: fix
status: released
released: v0.7.0 (2026-12-28)
base: 95deadf
relates: [003, 004]
covers: []
escalated_to: null
---

# Fix: la prueba de privacidad falla por azar

## Problema
`src/main/privacy.test.ts` comprueba que importes y cantidades no lleguen a `app.log`. A veces falla sin que haya
ninguna fuga. Visto dos veces el 2026-12-28 en la suite completa; puede poner en rojo la CI. Los criterios que cubre
(003 CA14, 004 CA13) se cumplían antes y después.

## Reproducción
Dos ejecuciones de `pnpm test`: «8765» dentro de `…-957f-1c068765526b` y
«1357» dentro de `64135798-1dd4-4559-ad52-…`, ambos `operation_id`. La prueba lleva ahora un ejemplo fijo de cada caso.

## Causa raíz
Busca cifras cortas («1357», «8765»…) en todo el texto del log, que incluye identificadores al azar en hexadecimal y la
hora con milésimas («01.357Z»). Cualquiera puede contenerlas.

## Cambio
Solo la prueba: antes de buscar, sustituye los identificadores completos y el campo `timestamp` completo. Lo demás se
sigue revisando igual, con las mismas cifras.

## Escalado
Un archivo de prueba; sin código de la app, contratos, datos ni dependencias. No se escala.

## Verificación
- Con una fuga simulada (`"price":765432`) la prueba falla; restaurada, pasa.
- Con los identificadores ya sustituidos: 121 repeticiones, un fallo del que no se guardó la salida y que no se
  repitió en las 109 siguientes. La hora con milésimas era la otra coincidencia posible y se corrigió después, pero
  **no está demostrado que fuera esa la causa**. Si reaparece, hay que guardar la salida.
- `pnpm test`, `pnpm lint` y `pnpm typecheck` en verde.
- Review ligera: releído por el agente, sin subagente; ninguna aserción se quitó.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-28 | alcance | ¿Arreglarla junto con la review de la 006? | Sí, con su propia ficha y commit | usuario |
