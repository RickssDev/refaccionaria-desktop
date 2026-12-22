---
spec: 003-catalogo-compatibilidades
status: approved         # aprobado por el usuario 2026-12-21
exploration: loop
threshold: 80
floor: 3
budget: 5
accepted: c2
score: 80
system_version: 1.0.0
created: 2026-12-21
updated: 2026-12-21
---

# Diseño · 003 Catálogo y compatibilidades

Hecho con `/design-spec 003` sobre `docs/design/system.md`. Criterios en la spec ("Criterios de
diseño"), en `design/criterios.json` (Catálogo filtrado por moto) y en `design/criterios-alta.json`
(Alta de producto); candidatos en `design/candidatos/` (los descartados se conservan). Cada
candidato son dos páginas: `cN-catalogo.html` y `cN-alta.html`.

## Candidatos

| Candidato | Puertas | KPIs | Rúbrica | Resultado | Informe |
|---|---|---|---|---|---|
| `c1` | 10/10 · 10/10 | 7/8 · 5/6 | — | descartado: K4 («universales» se lee en el encabezado antes que las piezas) y K5 («Guardar» fuera de la primera pantalla) | `.ai/inspect/003-c1-{catalogo,alta}/report.md` |
| `c2` | 10/10 · 10/10 | 8/8 · 6/6 | 80 | aceptado | `.ai/inspect/003-c2-{catalogo,alta}/report.md` |

## Resultado

**c2**, aceptado con 80/100 (umbral 80, ningún punto bajo 3): justo en el umbral. Páginas:
`design/candidatos/c2-catalogo.html` y `design/candidatos/c2-alta.html`.

| Puerta o KPI | Objetivo | Medido | |
|---|---|---|---|
| Puertas de `criterios.md` §2 | contraste 4.5:1, foco visible, solo tokens de color, un `h1`, nada tapado, sin red, sin errores… | sin fallos a 1366 y 1920 en las dos páginas | ✅ |
| G-sin-js | — | desactivada: el renderer siempre se dibuja con JavaScript (decisión de la 002) | ➖ |
| K1 · Buscar y `F2` (CA1, CA2) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K2 · «Italika FT150 2020» y «Quitar moto» (CA3) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K3 · Código, medida, años, anaquel y precio (CA1) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K4 · Universales después de las específicas (CA3) | en orden | en orden | ✅ |
| K5 · «Guardar» y `Ctrl+G` (CA5) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K6 · Datos y compatibilidad juntos (CA8, CA9) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K7 · Titulares | ≤ 2 líneas | ≤ 2 líneas | ✅ |
| K8 · CLS | ≤ 0.1 | dentro del objetivo | ✅ |
| K9 · Fuentes de marca | Atkinson Next y Mono cargadas | cargadas | ✅ |
| K10 · Imágenes de muestra | 0 | 0 | ✅ |

| Rúbrica | Peso | Nota | Evidencia |
|---|---|---|---|
| Jerarquía | 25 | 4 | `c2-catalogo/1366-claro` · domina la moto filtrada, luego nombre y precio. No es 5: en el alta los once campos y «Le queda a» pesan igual |
| Primera pantalla | 25 | 4 | `c2-catalogo/film-*-00` · «Le quedan 7 piezas», anaquel y precio se entienden en cinco segundos. No es 5: el buscador destaca poco frente a los filtros |
| Coherencia con el sistema y la marca | 20 | 4 | `c2-catalogo/1366-claro` frente al marco de la 002 · es la misma app. No es 5: «Quitar» y «Agregar» sin atajo, flecha nativa en los desplegables |
| Lectura y ritmo | 15 | 4 | `c2-catalogo/1920-claro` · columnas alineadas. No es 5: palabras sueltas en su línea y hueco bajo «Notas» en el alta |
| Diferencia frente a una plantilla | 15 | 4 | Título con la moto, «Años que le queda», grupo «Universal», «También le queda a», «Así se leerá en el catálogo». No es 5: la mitad izquierda del alta serviría para cualquier producto |

### Pendiente del evaluador (no bloquea; se corrige al construir)
1. **Alta, orden y acción principal:** los cuatro obligatorios (nombre, categoría, código, precio) juntos y primero, los opcionales después; el botón azul es «Guardar y capturar otro» y «Guardar» queda secundario, ambos a la vista. K5 se sigue exigiendo.
2. **Alta, compatibilidad con teclado:** atajo visible para agregar (`Enter` en los años) y quitar (`Supr` en el renglón) un modelo, y foco visible en el campo activo.
3. **Catálogo, peso de las acciones:** el buscador recibe el foco al abrir y destaca sobre los filtros; las acciones secundarias pesan menos que nombre, anaquel y precio.
4. **Detalles:** desplegables con el estilo del sistema; sin palabras sueltas en la ayuda ni en la vista previa. «Productos y precios de ejemplo» es solo del boceto.

## Imágenes de muestra

Ninguna.

## Pantallas

| Pantalla y estado | Ancho menor | Ancho mayor | Criterios |
|---|---|---|---|
| Catálogo · filtrado por moto, un renglón abierto (admin) | `candidatos/c2-catalogo.html` a 1366 | a 1920 | CA1, CA2, CA3 |
| Alta de producto · con tres compatibilidades | `candidatos/c2-alta.html` a 1366 | a 1920 | CA5, CA8, CA9 |
| Catálogo sin filtro | la misma hoja con h1 «Catálogo» y el total de piezas; la columna de años pasa a «Le queda a» (modelo y años, o «Universal») | — | CA1 |
| Catálogo vacío y sin resultados | la hoja con «Aún no hay productos» y su acción (admin), o «No encontramos «…»» | — | CA1, CA2 |
| Inactivos (admin) | la misma hoja con h1 «Productos inactivos»; el renglón abierto ofrece «Reactivar» `Alt+R` | — | CA11 |
| Ficha | hoja con h1 = nombre y precio; datos a la izquierda y «Le queda a» a la derecha, como el alta pero en lectura; «Editar», «Duplicar» y «Desactivar» (admin) | — | CA4, CA11 |
| Edición y duplicado | la misma hoja del alta con h1 «Editar producto» o «Producto nuevo», y sus datos cargados | — | CA6, CA7 |
| Modelo nuevo dentro del alta | diálogo del sistema con tipo, marca y modelo; al cerrar, el foco vuelve a la captura | — | CA9 |
| Motos y categorías (admin) | hoja de gestión (`--sheet-max`) con renglones elegibles; un elemento en uso dice cuántos productos lo usan | — | CA9, CA10 |
| Catálogo del empleado | igual, sin «Agregar», «Editar», «Duplicar», «Motos y categorías» ni «Ver inactivos» | — | CA4, CA12 |

Las pantallas sin candidato propio usan solo piezas de c2 y se miden con `evaluate.mjs` en su tarea.

## Componentes

- **Del sistema:** Barra de la app (gana «Catálogo»), Hoja con regla de 2 px, Campo de formulario, Botón y Botón de renglón, Renglón elegible, `<kbd>`, Diálogo, Aviso.
- **Renglón de pieza (variante del Renglón elegible):** código · nombre con nº de parte y categoría debajo · medida · años · anaquel · precio, en columnas con encabezado discreto. Elegido: filete azul y se abre con las otras motos, costo, notas y acciones.
- **Franja de búsqueda:** buscador, moto y categoría sobre la hoja, cada uno con su tecla.
- **Exclusivo del alta:** vista previa «Así se leerá en el catálogo».

Atajos fijados por el diseño: `Alt+T` Catálogo · `F2` buscar · `F3` moto · `F4` categoría ·
`Alt+Q` quitar moto · `↑ ↓` elegir pieza · `Enter` ver ficha · `Ctrl+N` agregar producto · `Alt+E`
editar · `Ctrl+D` duplicar · `Alt+D` desactivar · `Alt+R` reactivar · `Alt+M` motos y categorías (en
el alta: modelo nuevo) · `Alt+I` ver inactivos · `Ctrl+G` guardar · `Ctrl+Shift+G` guardar y
capturar otro · `Esc` cancelar.

## Cambios a incorporar al sistema

| Token, componente o regla | Modo | Valor (menor) | Valor (mayor) | Motivo |
|---|---|---|---|---|
| `--field-search` | fijo | 52px | — | Alto de la franja de búsqueda (el sistema ya citaba 52 px sin token) |
| Tokens de ancho de columna del renglón de pieza | fijo | código 4rem · medida 9rem · años 13rem · anaquel 5rem · precio 7rem | — | Las columnas se alinean entre renglones y con su encabezado; el CSS solo admite tokens (P22) |
| Componente «Renglón de pieza» | fijo | ver Componentes | — | Lo reutilizan existencias (004) y mostrador |
| Componente «Franja de búsqueda» | fijo | ver Componentes; filtros de 20rem y 13rem | — | Ídem |

## Movimiento

Ninguno nuevo. Solo la respuesta de los controles del sistema (`--duration-fast`).

## Accesibilidad

- **Contraste y foco:** medidos por `evaluate.mjs` (G-contraste, G-foco) en las dos páginas.
- **Encabezados y estructura:** un `h1` por pantalla; «Universal» es `h2`; la franja es `role="search"`.
- **Teclado:** `F2` lleva al buscador; ↑ ↓ recorre las piezas con radios en un `fieldset`, como en la 002 (nada de botones dentro de `option`). El orden de Tab del alta sigue el de lectura.
- **Avisos:** el número de resultados se anuncia en una región `role="status"` siempre montada; los errores, junto a su campo.
- **Decorativos ocultos:** monograma `aria-hidden`.

## Decisiones

| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-21 | diseño | Criterios de la 003 | K1–K10, dos pantallas a 1366 y 1920 px, rúbrica por defecto | usuario (al aprobar la spec) |
| 2026-12-21 | implícita | `G-sin-js` en una app de escritorio | Desactivada también aquí | `docs/specs/002-usuarios-sesion/design.md` → Decisiones |
| 2026-12-21 | diseño | Título del catálogo filtrado | La moto es el `h1`: responde «¿qué le queda?» antes de leer la lista | /design-spec 003 (c2) |
| 2026-12-21 | diseño | Motos y categorías | No es una sección de la barra (no cabe a 1366 px): se abre desde el catálogo con `Alt+M` | /design-spec 003 (c2) |
| 2026-12-21 | diseño | Observaciones del evaluador sobre c2 | Se aplican al construir (ver "Pendiente del evaluador") | /design-spec 003 |
| 2026-12-21 | supuesto | Productos, precios y personas de los bocetos | Datos de ejemplo rotulados; no son del cliente | /design-spec |
| 2026-12-21 | diseño | Aprobación del acta | `design.md` aprobado con `c2` y las correcciones de "Pendiente del evaluador" | usuario |
