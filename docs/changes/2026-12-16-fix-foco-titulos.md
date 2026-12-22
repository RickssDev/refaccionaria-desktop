---
lane: fix
status: done                 # open → done → released · escalated (→ escalated_to)
base: cd8f89e
relates: [002]
covers: [CA12]
escalated_to: null
---

# Fix: anillo de foco en los títulos de sección

## Problema
Desde v0.2.0 (002/R5), al entrar a Usuarios o Bitácora el `h1` de la sección recibe el foco para que
el lector de pantalla anuncie dónde se está. Tras usar el teclado (entrar con `Enter`, `Alt+U`,
`Alt+B`), Chromium aplica `:focus-visible` y el título aparece rodeado por el anillo de 3 px de los
controles: un recuadro azul grueso alrededor de un texto que no se puede activar. Observado en la
prueba de entrega de v0.2.0-rc.1 (captura del Marco) y anotado en el roadmap.

## Reproducción
`e2e/users.e2e.ts` › «el título que recibe el foco no lleva el anillo de los controles; un botón con
foco sí (CA12, fix foco-titulos)»: entra con teclado, recorre Usuarios → `Alt+B` → `Alt+U` y mide
`outline-style` del `h1` enfocado; después `Tab` a «Crear perfil», que debe conservar su anillo.
Antes del arreglo, dos pasadas en rojo:

```
Expected: "none"
Received: "solid"
    at e2e/users.e2e.ts:267:43
```

## Causa raíz
`src/renderer/styles/base.css` aplica el anillo de foco con una regla global `:focus-visible`, pensada
para los controles (system.md: el anillo de 3 px es un estado de los componentes interactivos). R5
de la 002 añadió destinos de foco que no son controles: los `h1` de Usuarios y Bitácora con
`tabIndex={-1}`, enfocados por código para que el lector de pantalla anuncie la sección. Como la
última interacción fue de teclado (`Enter` al entrar, `Alt+U`, `Alt+B`), la heurística de Chromium
marca ese foco programático como `:focus-visible` y la regla global le pone el anillo de los
controles a un título.

## Cambio
`src/renderer/styles/base.css`: `:is(h1, h2, h3)[tabindex="-1"]:focus-visible { outline-style: none; }`
justo después de la regla global, con un comentario. Acotado a títulos (review ligera): un roving
tabindex futuro pone `tabindex="-1"` en elementos operables, que deben conservar el anillo. Los únicos elementos con `tabindex="-1"` son esos dos `h1`;
el foco sigue yendo al título (R5) y los controles conservan su anillo (el test lo comprueba con
«Crear perfil»). `outline-style` porque stylelint solo admite `var(--…)` en `outline`.

## Escalado
- Al empezar (`--files src/renderer/styles/base.css e2e/users.e2e.ts`): «Carril: fix · 2 archivo(s), 1 de código · Escalar: no».
- Al cerrar (diff desde `cd8f89e`): «3 archivo(s), 1 de código · Escalar: no». Sin tokens ni componentes nuevos del sistema: es una regla de estado sobre la existente.

## Verificación
- Test nuevo: rojo antes del arreglo (dos pasadas) y con el arreglo revertido (dos veces, la segunda con la aserción `:focus-visible`); verde con el arreglo (dos pasadas).
- `pnpm test` 252/252 · `pnpm lint` (ESLint + stylelint) 0 · `pnpm typecheck` 0 · e2e completo 35/35 y, tras la review, `users` + `auth` 12/12. Sin línea base de fallos.
- `evaluate.mjs` con los criterios de la 002: `marco` y `entrada-espera` pasan todas las puertas (G-foco ✅) y KPIs.
- Review ligera (subagente de contexto limpio, 2026-12-16): la causa raíz explica el síntoma y el arreglo la ataca; no hay otros sitios con el defecto (solo los dos `h1`); no toca contratos, datos, seguridad, dependencias ni tokens. Dos menores, corregidos: selector acotado a títulos (riesgo latente con roving tabindex, WCAG 2.4.7/2.4.11) y el test afirma `:focus-visible` antes de medir el contorno.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-16 | implícita | ¿El anillo de foco aplica a un título que recibe el foco solo para el lector de pantalla? | No: el anillo de 3 px es un estado de los componentes interactivos; un destino de foco no interactivo (`tabindex="-1"`) no lo lleva. El foco sigue yendo al título (R5) | `docs/design/system.md` l. 88 (estados del botón: «foco (anillo 3 px)»); WCAG 2.4.7 aplica a componentes operables con teclado |
