---
spec: 006-colores-marca
status: approved
exploration: loop
threshold: 80
floor: 3
budget: 5
accepted: c2
score: 85
system_version: 1.0.0
created: 2026-12-24
updated: 2026-12-24
---

# Diseño · 006 Colores de la marca

Hecho con `/design-spec 006` sobre `docs/design/system.md`, al que reemplaza en color. Los criterios están en la
spec («Criterios de diseño») y en `design/criterios.json` (Catálogo), `design/criterios-entrada.json` y
`design/criterios-respaldos.json`. Los candidatos están en `design/candidatos/`; los descartados se conservan.
Cada candidato son 14 páginas `cN-<pantalla>.html` (18 en `c2`, con la lista de motos y tres avisos): **las pantallas reales de la app** con los estilos del
candidato y datos de ejemplo, no dibujos.

**Idea:** la misma marca que la tienda web. Barra negra con las cuatro franjas del atardecer del logo, hojas
blancas sobre un gris muy claro, rojo solo para actuar y amarillo para lo elegido, como con marcador.

## Candidatos

| Candidato | Puertas | KPIs | Rúbrica | Resultado | Informe |
|---|---|---|---|---|---|
| `c1` | 10/10 en las tres | todos | Catálogo 75 · Entrada 91 · Respaldos 82 | descartado: el catálogo no llega a 80; el renglón elegido y el buscador pesan poco y la marca se queda en la barra | `.ai/inspect/006-c1-<pantalla>/report.md` |
| `c2` | 10/10 en las tres | todos | Catálogo 85 · Entrada 86 · Respaldos 85 | aceptado | `.ai/inspect/006-c2-<pantalla>/report.md` |

## Resultado

**c2**, aceptado con 85/100, la nota más baja de sus tres pantallas (umbral 80, ningún punto bajo 3). Para recorrerlo:
[ver.html](design/ver.html).

| Puerta o KPI | Objetivo | Medido | |
|---|---|---|---|
| Puertas de `criterios.md` §2 | contraste 4.5:1, foco visible, solo colores del sistema, un `h1`, nada tapado, sin red… | sin fallos a 1366 y 1920 en 16 de las 18 páginas. `confirmar` se revisó a la vista y `lista-motos` solo marca que la lista abierta tapa lo que tiene debajo | ✅ |
| G-sin-js | — | desactivada: el renderer siempre se dibuja con JavaScript (decisión de la 002) | ➖ |
| K1 · Barra del administrador (CA2) | las cuatro secciones y «Salir» a la vista | a la vista en 1366 y 1920 | ✅ |
| K2 · Catálogo (CA6) | buscador, filtros y renglón elegido con sus acciones | 7/7 a la vista | ✅ |
| K3 · «Entrar» (CA3, CA6) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K4 · «Copiar a USB» y última copia (CA3, CA6) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K5 · Colores anteriores (CA1, CA7) | 0 | 0 en los 32 archivos y en el ícono | ✅ |
| K6 · Criterios de las specs 002 a 005 (CA6) | pasan con la paleta nueva | 9 de 9, con las copias de [previos/](design/previos/): iguales a los originales salvo la lista de colores | ✅ |
| K7 · Titulares, K8 · CLS, K9 · Fuentes, K10 · Muestras | ≤ 2 líneas · ≤ 0.1 · cargadas · 0 | dentro del objetivo | ✅ |

| Rúbrica | Peso | Catálogo | Entrada | Respaldos | Evidencia |
|---|---|---|---|---|---|
| Jerarquía | 25 | 4 | 4 | 4 | `c2-catalogo/1366-claro` · el buscador y el renglón amarillo pesan más que la barra. No es 5: el título es lo más grande sin ser lo que se usa |
| Primera pantalla | 25 | 5 | 5 | 5 | `c2-respaldos/film-1366-00` · problema, consecuencia y qué hacer, juntos |
| Coherencia con el sistema y la marca | 20 | 4 | 5 | 4 | `c2-entrada/1366-claro` · barra, franjas, elegido y acción salen del mismo ícono |
| Lectura y ritmo | 15 | 4 | 4 | 4 | `c2-catalogo/1366-claro` · columnas alineadas; el detalle repite «Le queda a» |
| Diferencia frente a una plantilla | 15 | 4 | 3 | 4 | `c2-catalogo/1366-claro` · teclas, anaquel y franjas que bajan al renglón. En la Entrada, la marca se queda en la barra y un renglón |

### Refinado después de la nota
Las tres observaciones del evaluador se aplicaron a `c2` y se volvió a medir (puertas y KPIs, sin fallos); **la
nota es anterior a estos cambios**:
1. **Estados del catálogo:** «Agotado» pasa a etiqueta con contorno, para no pesar menos que «Por surtir», y esta
   lleva contorno negro para despegarse del renglón amarillo.
2. **Aviso de copia vencida:** ícono y espacio arriba y abajo. Conserva el amarillo pálido de la web (CA8), con el
   filete naranja.
3. **Contraseña en la Entrada:** borde negro. Dónde empieza el foco no cambia (CA6).

### Corregido tras `/analyze` (2026-12-24)
La revisión de consistencia encontró fallas que ninguna página mostraba. Se corrigieron en `c2` y se volvió a medir:
1. **Confirmaciones con el ícono de error:** una regla le ganaba a otra. Ahora llevan una palomita.
2. **Moto señalada en la lista:** el amarillo solo daba 1.4:1 sobre blanco. Lleva además el filete negro.
3. **«Desactivar» se llenaba de rojo** en su ventana al pasar el ratón. Ya no.
4. **Falla al iniciar:** su título no llevaba ícono.
5. **Respaldos bajaba 28 px** y su último renglón a la vista dejaba de verse a 1366 × 768. Se quitó ese espacio: con el
   mismo aspecto, en las 18 páginas y los dos tamaños nada deja de verse ni empuja lo que sigue.

No se atendió, porque es comportamiento y no color: `Enter` confirma «Desactivar» y las teclas se repiten entre
pantallas.

## Imágenes de muestra

Ninguna. La «R» sobre las franjas ([icono.svg](design/icono.svg)) es la misma del diseño de la tienda web, dibujada
para el proyecto; se comprobó a 16, 24, 32, 48 y 96 px sobre claro y oscuro.

## Pantallas

Cada una es `design/candidatos/c2-<página>.html`, a 1366 y 1920 px.

| Pantalla y estado | Página | Criterios |
|---|---|---|
| Catálogo con una pieza elegida · con moto | `catalogo`, `catalogo-moto` | CA1, CA2, CA4, CA5, CA6 |
| Ficha · confirmar «Desactivar» | `ficha`, `confirmar` | CA3, CA5 |
| Alta duplicada · con errores | `alta`, `alta-error` | CA3, CA5 |
| Motos y categorías | `motos-categorias` | CA3, CA4 |
| Entrada de mercancía | `movimiento` | CA3 |
| Entrada · con error y perfil en espera | `entrada`, `entrada-error` | CA3, CA4, CA5, CA9 |
| Usuarios · Bitácora | `usuarios`, `bitacora` | CA2, CA3, CA4 |
| Respaldos · Restaurar | `respaldos`, `restaurar` | CA3, CA4, CA5 |
| Lista de motos abierta | `lista-motos` | CA4, CA9 |
| Avisos: listo, falla y falta copia | `aviso-listo`, `aviso-error`, `aviso-copia` | CA5 |

Sin página propia, porque usan las mismas piezas: arranque y su falla, primer administrador, contraseña nueva, «Mi
contraseña», ajuste, los demás estados de respaldos y las otras confirmaciones. Se revisan al construir.

## Componentes

- **Barra de la app:** negra, texto blanco y secciones no actuales en gris claro. La actual, en blanco y con
  subrayado naranja de 3 px. «Mi contraseña» y «Salir», en contorno; si «Mi contraseña» es la pantalla actual, se
  invierte (fondo blanco, texto negro).
- **Franjas:** cuatro líneas de 2 px (amarillo, naranja, coral y rojo) bajo la barra. No ocupan lugar: nada se mueve.
- **Hoja:** blanca, con borde `--color-rule`, sobre `--color-bg`.
- **Renglón elegido** (perfil, pieza, usuario, moto, categoría y respaldo): filete negro, su línea en `--sol-1` y lo
  que se abre debajo en `--color-bg`, con 8 px de aire arriba. En la lista de motos que se despliega, la opción
  señalada también va en amarillo y con filete negro.
- **Botones:** principal rojo (uno por zona), secundario y de renglón con contorno negro o gris, y **peligro** (nuevo
  en la app): contorno y texto `--color-danger` con una «×»; nunca relleno, tampoco con el ratón encima. Solo «Desactivar» y «Eliminar»; «Quitar» una moto de un
  producto sin guardar sigue siendo un botón normal, porque nada se pierde y junto a un error parecería otro.
- **Franja de búsqueda:** el buscador con borde negro de 3 px y los filtros con borde gris.
- **Avisos:** error y advertencia con «!», confirmación con palomita; los tres con fondo suave y filete a la
  izquierda. El filete de las advertencias es naranja y más ancho. El informativo y la advertencia junto a un campo no
  llevan ícono.
- **Falla al iniciar:** el título lleva el mismo «!».
- **Error de un campo:** ícono y texto bajo el campo.
- **Existencia:** «Por surtir», en etiqueta naranja con texto y contorno negros; «Agotado», en etiqueta de fondo
  `--color-danger-bg` con texto y contorno `--color-danger`.
- **Foco:** 3 px negros sobre blanco; sobre la barra, naranja.
- **Ícono del programa:** la «R» sobre las franjas, para la ventana, la barra de tareas y el instalador.

## Cambios a incorporar al sistema

`docs/design/system.md` pasa a la versión 2.0.0. Todos los valores son los del diseño de la tienda web (CA8).

| Token, componente o regla | Modo | Valor (menor) | Valor (mayor) | Motivo |
|---|---|---|---|---|
| `--color-bg` | fijo | `#F5F3F1` | — | gris muy claro detrás de la hoja; **en la web es `--color-surface-2`** |
| `--color-surface` | fijo | `#FFFFFF` | — | hojas y campos; **en la web es `--color-bg`** |
| `--color-text`, `--color-text-muted` | fijo | `#141211`, `#5A5450` | — | negro del logo y texto secundario |
| `--color-primary`, `--color-primary-strong` | fijo | `#C9302C`, `#A82420` | — | rojo de acción y su estado al pasar el ratón |
| `--color-border`, `--color-rule` | fijo | `#8A837D`, `#E2DEDA` | — | borde de control y línea |
| `--color-focus`, `--color-focus-on-bar` | fijo | `--color-text`, `--sol-2` | — | visible en los dos fondos |
| `--color-bar`, `--color-on-bar`, `--color-on-bar-muted` | fijo | `#141211`, `#FFFFFF`, `#C9C4BE` | — | barra negra |
| `--sol-1` a `--sol-4` | fijo | `#F5DA83`, `#F6AE4D`, `#E96A47`, `#D43F3B` | — | franjas del logo; encima solo va texto negro |
| `--color-danger`, `--color-danger-bg` | fijo | `#9B1C1C`, `#FBE9E7` | — | más oscuro que el rojo de acción, siempre con ícono o texto |
| `--color-success`, `--color-success-bg` | fijo | `#1F6B3A`, `#E6F2EA` | — | confirmaciones |
| `--color-warning`, `--color-warning-bg` | fijo | `#7A4B00`, `#FDF1CF` | — | avisos |
| `--shadow-1` | fijo | tinta `rgb(20 18 17 / 8%)` | — | misma sombra con el negro nuevo |
| `--stripe` | fijo | 2 px | — | cada franja bajo la barra |
| Iconografía de interfaz | fijo | 16, 24 y 32 px (`--space-4`, `--space-5`, `--space-6`), trazo 2; la «×», 2.5 | — | dibujados en el CSS como máscara, toman el color del texto y no se anuncian |
| Se retiran | — | papel crema, azul de sello, el sello girado como ícono | — | CA1, CA7 |

**Dirección creativa.** Cambia de «Remisión» (papel, tinta y sello) a los colores del atardecer del logo. Se
conservan el mostrador honesto, los renglones, la cuenta con regla doble, el nº de parte y la compatibilidad como
protagonistas y el movimiento solo en los controles.

**Clichés que dejan de aplicar** porque el usuario los pidió: «Negro con rojo o naranja». Sigue fuera lo demás: cromo,
velocidad, letra itálica y banners.

## Movimiento

Ninguno nuevo.

## Accesibilidad

- **Contraste y foco:** medidos por `evaluate.mjs` (`G-contraste`, `G-foco`), también sobre la barra negra y sobre el
  renglón amarillo.
- **Sin depender del color:** sección actual con subrayado y `aria-current`; elegido con filete, radio marcado y
  contenido abierto; errores con ícono y texto; estados siempre escritos.
- **Decorativos ocultos:** franjas e íconos no se anuncian; el texto dice lo mismo.

## Decisiones

| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-24 | diseño | ¿Blanco hasta los bordes? | Hojas blancas sobre un gris muy claro, como el panel de la web: la hoja se distingue sin bordes pesados | /design-spec |
| 2026-12-24 | diseño | Elegido y aviso usan amarillo | Elegido: amarillo pleno, filete negro. Aviso: fondo pálido, filete naranja, texto | /design-spec |
| 2026-12-24 | diseño | «Restaurar» en rojo pleno | Es la acción principal de su pantalla, guarda antes un respaldo y pide contraseña; el contorno es para quitar algo desde otra pantalla | /design-spec |
| 2026-12-24 | refinado | Observaciones del evaluador sobre `c2` | «Agotado» en etiqueta, aviso con ícono y contraseña con borde negro | /design-spec |
| 2026-12-24 | aprobación | Diseño `c2` con sus tres retoques | Aprobado | usuario |
| 2026-12-24 | refinado | Cinco fallas encontradas por `/analyze` | Corregidas en `c2` sin cambiar el aspecto aprobado; ver «Corregido tras `/analyze`» | /analyze H2, H3, H4, H7 |
| 2026-12-24 | supuesto | Letra de los títulos de la web (Saira) | No se trae: el usuario pidió los colores, añadiría una dependencia y cambiaría el ancho de los textos (CA6) | /design-spec |
| 2026-12-24 | implícita | Valores todavía en borrador en la web | Se copian de su diseño c3; si el usuario los cambia allá, se actualizan aquí antes de `/plan` (CA8) | spec · CA8 |
