---
lane: fix
status: released
released: v0.9.0 (2026-12-30)
base: 643b4cd
relates: [009]
covers: []
escalated_to: null
---

# Fix: en «Devolver piezas» la cantidad tapa el precio de la pieza

## Problema
Con la ventana a 1266 px (una pantalla de 1920 con la escala de Windows al 150 %, como la PC de desarrollo), el campo de
la cantidad tapa la última cifra de un precio de $1,000 o más. El importe y el dinero que se regresa se ven completos.
Visto en la prueba de entrega de la 0.9.0, sin entregar. El diseño se midió a 1366 y 1920 px, donde no pasa.

## Reproducción
`e2e/returns.e2e.ts`, «en ventanas angostas nada se encima en el renglón…»: a 1266 px fallaba con «$1,890.50 / INPUT».

## Causa raíz
Las columnas de cantidad, estado e importe tienen ancho fijo y la pieza se queda con lo que sobra: a 1266 px, menos de lo
que mide su precio. La prueba y las medidas anteriores empezaban en 1366 px.

## Cambio
- `src/renderer/styles/base.css`: con menos de 680 px para la tabla, la pieza y su precio van en su propia línea, arriba de
  los controles; con menos de 544 px (ventana al mínimo), el estado baja a otra línea. A 1366 px o más no cambia.
- `src/renderer/sales/return-screen.tsx`: una clase para medir ese ancho. Ningún cálculo, texto ni dato cambia.
- No va en el CHANGELOG: la pantalla se entrega por primera vez en la 0.9.0.

## Escalado
«Carril: fix · 4 archivo(s), 2 de código · Escalar: no».

## Verificación
- La prueba nueva, que mide a 1366, 1266 y 1024 px al devolver y al cancelar, pasa dos veces. Fotos revisadas en los tres anchos.
- `pnpm test` 992/992 · `returns.e2e.ts` 5/5 · `sales.e2e.ts` y `brand.e2e.ts` 15/15 · `pnpm lint` 0 · `pnpm typecheck` 0. Los demás e2e corren en CI.
- Review ligera: releído por el agente, sin subagente; solo estilos y una clase.
- Visto y no corregido: a 1024 px la barra de arriba no cabe y «Salir» queda cortado, con desplazamiento horizontal.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-30 | alcance | ¿Corregirlo antes de entregar la 0.9.0? | Sí, y se vuelve a armar el instalador con el mismo número | usuario |
