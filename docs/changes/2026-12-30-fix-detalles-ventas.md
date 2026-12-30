---
lane: fix
status: done
base: 10b61be
relates: [008, 009]
covers: [CA7, CA9]
escalated_to: null
---

# Fix: «Ventas» salta a hoy al borrar la fecha y puede quedarse con la lista vieja

## Problema
- 008/R4: al borrar una parte del campo «Día», el campo y la lista saltan a hoy, y hay que empezar de nuevo.
- 009/R1: al volver de cancelar o devolver, la lista puede ser la de antes. Es más serio de lo anotado en la review: si la
  devolución se guarda pero la respuesta no llega, la venta sigue apareciendo sin devolución y alguien podría regresar el
  dinero de una pieza dos veces.

## Reproducción
- `e2e/sales.e2e.ts`, «al borrar una parte del día no se salta a hoy…»: el campo valía hoy en lugar de quedar en blanco.
- `e2e/returns.e2e.ts`, «al volver a Ventas la lista es la de ahora…»: la venta no decía «Con devolución».

## Causa raíz
- Un campo de fecha incompleto entrega un valor vacío, y vacío significa «hoy» en esta pantalla.
- «Volver» no leía la lista otra vez, y «Volver a Ventas» dejaba la anterior si la lectura fallaba.

## Cambio
- `src/renderer/sales/sales-screen.tsx`: con la fecha a medias se conserva lo que se ve hasta tener un día completo; si se
  sale del campo sin terminar, vuelve el día que se estaba viendo. Los dos regresos leen la lista otra vez y, si no se
  puede, se muestra el aviso sin la lista vieja.
- `src/renderer/components/field.tsx`: `onBlur` opcional.

## Escalado
«Carril: fix · base: 10b61be · 5 archivo(s), 2 de código Escalar: no. El cambio cabe en el carril.».

## Verificación
- Las dos pruebas nuevas fallaban antes y pasan dos veces después.
- `sales.e2e.ts` y `returns.e2e.ts` 16/16 · `pnpm test` 992/992 · `pnpm lint` 0 · `pnpm typecheck` 0. Los demás e2e corren en CI.
- Review ligera: releído por el agente, sin subagente (el usuario no lo pidió). No se relajó ninguna prueba.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-30 | alcance | La barra a 1024 px | Fuera: la spec 010 añade una sección y la vuelve a diseñar | docs/roadmap.md |
