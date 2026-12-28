---
spec: 007-sin-atajos
status: approved   # aprobado por el usuario 2026-12-28
exploration: none        # sin ciclo de candidatos: se quitan elementos de pantallas ya aprobadas
threshold: 80
floor: 3
budget: 0
accepted: none
score: 0
system_version: 2.1.0
created: 2026-12-28
updated: 2026-12-28
---

# Diseño · 007 Programa sin atajos de teclado

## Candidatos
Ninguno. Son las pantallas aprobadas en la 006 sin las indicaciones de teclas.

## Resultado
**Sin diseño nuevo.** Lo que se ve distinto:

| Pantalla | Cambio |
|---|---|
| Todas | Desaparecen los recuadros de teclas de botones, campos y secciones, y los textos «↑ ↓ elegir» |
| Catálogo | «Agregar producto» usa siempre el botón principal, con o sin piezas |
| Formulario de producto | «¿Falta el modelo?» lleva a su lado el botón de renglón «Agregar modelo», en lugar de la tecla |
| Entrada y ajuste | Los cinco motivos en una línea a 1366 px, para que «Guardar» se vea completo sin desplazarse. Antes quedaba cortado y se aceptó porque existía `Ctrl+G` |

## Imágenes de muestra
Ninguna.

## Cambios a incorporar al sistema
Versión 2.1.0: se quita `<kbd>` de botones, campos y Barra; regla nueva: ninguna pantalla muestra teclas.

## Accesibilidad
Orden de Tab, foco inicial, flechas en las listas, Enter al enviar y Esc en ventanas, sin cambios. Las secciones,
botones y campos dejan de anunciar su atajo. «Agregar modelo» mide lo mismo que los demás botones de renglón.

## Decisiones
| Fecha | Tipo | Pregunta | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-28 | supuesto | ¿Dejar un texto en lugar de «↑ ↓ elegir»? | No: el usuario pidió menos cosas a la vista | /design-spec |
| 2026-12-28 | supuesto | ¿Cómo hacer que «Guardar» quepa en Entrada? | Motivos en una línea, sin quitar datos ni fijar botones | /design-spec |
