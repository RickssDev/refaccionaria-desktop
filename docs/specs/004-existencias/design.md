---
spec: 004-existencias
status: approved         # aprobado por el usuario 2026-12-22
exploration: loop
threshold: 80
floor: 3
budget: 5
accepted: c2
score: 85
system_version: 1.0.0
created: 2026-12-22
updated: 2026-12-22
---

# Diseño · 004 Existencias

Hecho con `/design-spec 004` sobre `docs/design/system.md`. Criterios en la spec ("Criterios de
diseño"), en `design/criterios.json` (Catálogo con existencias) y en
`design/criterios-movimiento.json` (captura de un movimiento); candidatos en `design/candidatos/`
(los descartados se conservan). Cada candidato son dos páginas: `cN-catalogo.html` y
`cN-movimiento.html`.

## Candidatos

| Candidato | Puertas | KPIs | Rúbrica | Resultado | Informe |
|---|---|---|---|---|---|
| `c1` | 10/10 · 10/10 | 7/7 · 6/6 | 77 | descartado: bajo el umbral (la existencia pesa igual que el precio; detalle apretado y años partidos; el título no nombra la tarea y el historial no trae hora ni antes → después) | `.ai/inspect/004-c1-{catalogo,movimiento}/report.md` |
| `c2` | 10/10 · 10/10 | 7/7 · 6/6 | 85 | aceptado | `.ai/inspect/004-c2-{catalogo,movimiento}/report.md` |

## Resultado

**c2**, aceptado con 85/100 (umbral 80, ningún punto bajo 3). Páginas:
`design/candidatos/c2-catalogo.html` y `design/candidatos/c2-movimiento.html`.

| Puerta o KPI | Objetivo | Medido | |
|---|---|---|---|
| Puertas de `criterios.md` §2 | contraste 4.5:1, foco visible, solo tokens de color, un `h1`, nada tapado, sin red, sin errores… | sin fallos a 1366 y 1920 en las dos páginas | ✅ |
| G-sin-js | — | desactivada: el renderer siempre se dibuja con JavaScript (decisión de la 002) | ➖ |
| K1 · Existencia y datos del renglón (CA1) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K2 · «Agotado», «Sin contar», «Por surtir» y precio por unidad (CA1, CA9) | presentes como texto | presentes | ✅ |
| K3 · «Ver por surtir» y `F6` (CA9) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K4 · Cantidad, «Guardar entrada» y `Ctrl+G` (CA3, CA5) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K5 · «Hay» y «Quedarán» con sus cifras (CA5) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K6 · Titulares | ≤ 2 líneas | dentro del objetivo | ✅ |
| K7 · CLS | ≤ 0.1 | dentro del objetivo | ✅ |
| K8 · Fuentes de marca | Atkinson Next y Mono cargadas | cargadas | ✅ |
| K9 · Imágenes de muestra | 0 | 0 | ✅ |

| Rúbrica | Peso | Nota | Evidencia |
|---|---|---|---|
| Jerarquía | 25 | 4 | `c2-catalogo/1366-claro` · la cifra de «Hay» se encuentra sin leer. No es 5: en la captura, el historial compite con el formulario |
| Primera pantalla | 25 | 5 | `c2-movimiento/film-*-00` · el título dice qué se hace y con qué pieza; cantidad, resultado y guardar caben enteros |
| Coherencia con el sistema y la marca | 20 | 4 | `c2-catalogo/1366-claro` frente a la app construida · mismas piezas. No es 5: letra de las cantidades en la captura y flecha nativa en Categoría |
| Lectura y ritmo | 15 | 4 | `c2-catalogo/1366-claro`, renglón 0007 · detalle en una línea y años sin partir. No es 5: notas del historial cortadas |
| Diferencia frente a una plantilla | 15 | 4 | `c2-movimiento/1366-claro` · cuenta «Hay, Llegan, Quedarán» y «Había → quedó», como libreta de almacén. No es 5: formulario y tabla con composición habitual |

### Pendiente del evaluador (no bloquea; se corrige al construir)
1. **Historial secundario en la captura:** más angosto que el formulario, con su título y «Había → quedó» en peso normal; cantidad y «Quedarán» son lo único dominante.
2. **Cantidades:** todas las cifras en `--font-mono` y la unidad en `--font-sans`, igual en las dos pantallas (comprobar la letra calculada, no solo a la vista).
3. **Notas del historial:** persona, costo y nota se cortan entre datos completos, sin «·» colgando.
4. **Categoría:** ya resuelto en la app (el desplegable del sistema); la flecha nativa es solo del boceto. «Productos y precios de ejemplo» también.

## Imágenes de muestra

Ninguna.

## Pantallas

| Pantalla y estado | Ancho menor | Ancho mayor | Criterios |
|---|---|---|---|
| Catálogo · normal, por surtir, agotado, sin contar y un renglón abierto (admin) | `candidatos/c2-catalogo.html` a 1366 | a 1920 | CA1, CA9 |
| Captura de un movimiento · entrada | `candidatos/c2-movimiento.html` a 1366 | a 1920 | CA3, CA4, CA5 |
| Captura · ajuste | la misma hoja: `F8` la abre en «Conteo». El título («Conteo de…», «Merma de…»), la etiqueta («Cuántas hay en realidad», «Cuántas salen»), el resumen («Diferencia», «Salen») y el botón («Guardar ajuste») siguen a «Qué pasó»; el costo solo aparece en «Entrada» y en «Otro» la nota deja de ser opcional | — | CA5 |
| Captura · errores | error del sistema junto a su campo; en vez de «Quedarán» se lee «—» mientras la cantidad no sea válida. Costo mayor que el precio: aviso ámbar que no impide guardar | — | CA4, CA6 |
| Catálogo «Por surtir» | la misma hoja con h1 «Por surtir» y su total; el botón pasa a «Ver todo» `F6`. Vacío: «No hay nada por surtir» | — | CA9 |
| Ficha | «Hay» con su cifra junto al precio y, solo para el admin, «Entrada», «Ajuste» y la lista de movimientos con «Ver más»; sin movimientos, «Aún no hay movimientos» | — | CA1, CA8 |
| Alta y edición | «Se cuenta por» (pieza, litro, metro) y «Mínimo (opcional)» entre los datos; con movimientos, la unidad queda en lectura con su motivo | — | CA2 |
| Desactivar con existencia | el diálogo actual añade cuánto queda | — | CA10 |
| Catálogo del empleado | igual, sin «Entrada», «Ajuste» ni último movimiento | — | CA1, CA11 |

Las pantallas sin candidato propio usan solo piezas de c2 y de la 003, y se miden con `evaluate.mjs` en su tarea.

## Componentes

- **Del sistema:** Barra, Hoja, Franja de búsqueda, Renglón de pieza, Campo, Botón, Botón de renglón, `<kbd>`, Diálogo, Aviso.
- **Renglón de pieza (cambia):** nueva columna «Hay» entre anaquel y precio; el detalle va en una línea y las acciones debajo, con las de existencia (borde de tinta) separadas de las de gestión.
- **Existencia:** cifra a `--text-h2` en la letra de datos y unidad en `--text-small`; «Agotado» en `--color-danger`, «Por surtir» en `--color-warning`, «Sin contar» en `--color-text-muted`, siempre con texto.
- **Cuenta del movimiento:** Hay · Llegan/Salen/Diferencia · Quedarán tras regla doble.
- **Renglón de movimiento:** fecha y hora · qué pasó con persona, costo y nota · cambio · había → quedó.

Atajos nuevos: `F6` ver por surtir o ver todo · `F7` entrada · `F8` ajuste (catálogo y ficha). Se
conservan `Ctrl+G` guardar y `Esc` volver.

## Cambios a incorporar al sistema

| Token, componente o regla | Modo | Valor (menor) | Valor (mayor) | Motivo |
|---|---|---|---|---|
| `--col-stock` | fijo | 8rem | — | Columna «Hay»: cabe «7.25 metros» en una línea |
| `--col-years` | fijo | 11rem (antes 13rem) | — | Cede sitio a la existencia; «Italika FT150 2019–2024» sigue en una línea |
| Regla de rangos | fijo | un rango de años no se parte entre líneas | — | Lectura |
| Componente «Renglón de pieza» | fijo | ver Componentes | — | Existencia y dos grupos de acciones |
| Componentes «Existencia», «Cuenta del movimiento» y «Renglón de movimiento» | fijo | ver Componentes | — | Los reutilizará el mostrador (objetivo 3) |

## Movimiento

Ninguno nuevo. Solo la respuesta de los controles del sistema (`--duration-fast`).

## Accesibilidad

- **Contraste y foco:** medidos por `evaluate.mjs` (G-contraste, G-foco) en las dos páginas.
- **Teclado:** la cantidad recibe el foco al abrir; «Qué pasó» son radios en un `fieldset`; al guardar, el foco vuelve a la pieza de la que se partió.
- **Avisos:** «Quedarán» se anuncia al cambiar la cantidad (`aria-live="polite"`) y el movimiento guardado, en la región `role="status"`; los errores, junto a su campo.
- **Lector de pantalla:** la existencia se lee con su nombre («Hay 12 piezas»); «3 → 2» se lee «había 3, quedó 2».

## Decisiones

| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-22 | diseño | Criterios de la 004 | K1–K9, dos pantallas a 1366 y 1920 px, rúbrica por defecto | usuario (al aprobar la spec) |
| 2026-12-22 | implícita | `G-sin-js` en una app de escritorio | Desactivada también aquí | `docs/specs/002-usuarios-sesion/design.md` → Decisiones |
| 2026-12-22 | diseño | Entrada y ajuste | Una sola hoja con «Qué pasó»; `F7` y `F8` la abren en su tipo | /design-spec 004 (c2) |
| 2026-12-22 | diseño | Movimientos anteriores | A la vista junto a la captura: ayudan a no registrar dos veces la misma entrada | /design-spec 004 (c2) |
| 2026-12-22 | diseño | Observaciones del evaluador sobre c2 | Se aplican al construir (ver "Pendiente del evaluador") | /design-spec 004 |
| 2026-12-22 | supuesto | Productos, precios y personas de los bocetos | Datos de ejemplo rotulados; no son del cliente | /design-spec |
| 2026-12-22 | diseño | Aprobación del acta | `design.md` aprobado con `c2` y las correcciones de "Pendiente del evaluador" | usuario |
