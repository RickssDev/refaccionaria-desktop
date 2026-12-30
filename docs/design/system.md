---
status: draft            # draft | approved (solo el usuario aprueba)
source: chosen
version: 2.4.0
html: docs/design/system.html
canvas: null
widths: [390, 1440]          # del ciclo del sistema; pantallas del escritorio: 1366, 1920
created: 2026-12-03
updated: 2026-12-30
---

# Sistema de diseño de Refaccionaria

Fuente de verdad visual de la app de escritorio. Nació como sistema común con `refaccionaria-web` (se aceptó midiendo la portada de la tienda); cada repo mantiene su copia (ADR 0003). Toda pantalla nueva o modificada usa
estos tokens y componentes; un valor que no esté aquí se añade primero aquí (sección "Cambios a
incorporar" del plan que lo necesite). Vista: [system.html](system.html).

## Dirección

**Los colores del logo del cliente sobre un mostrador honesto** (spec 006, a petición del usuario): barra negra con
las cuatro franjas del atardecer, hojas blancas sobre un gris muy claro, rojo solo para actuar y amarillo para lo
elegido, como con marcador. Es la misma marca que la tienda web. Del territorio original «Remisión — Cuenta clara,
pieza correcta» se conservan los renglones, la cuenta con regla doble y el nº de parte y la compatibilidad como
protagonistas. Dirección creativa: [creative-direction.md](creative-direction.md).

## Color

| Token | Valor | Uso | Contraste sobre su fondo |
|---|---|---|---|
| `--color-bg` | `#F5F3F1` | Gris muy claro detrás de las hojas y de lo que se abre en un renglón | — |
| `--color-surface` | `#FFFFFF` | Hojas, campos y ventanas | — |
| `--color-text` | `#141211` | Texto, reglas y filete de lo elegido (negro del logo) | 18.6:1 sobre --color-surface · 16.8:1 sobre --color-bg · 13.5:1 sobre --sol-1 · 9.8:1 sobre --sol-2 |
| `--color-text-muted` | `#5A5450` | Texto secundario | 7.4:1 sobre --color-surface · 6.7:1 sobre --color-bg · 5.4:1 sobre --sol-1 |
| `--color-primary` | `#C9302C` | Solo la acción principal | — |
| `--color-primary-strong` | `#A82420` | La acción principal con el ratón encima | — |
| `--color-on-primary` | `#FFFFFF` | Texto sobre la acción principal | 5.3:1 sobre --color-primary · 7.1:1 sobre --color-primary-strong |
| `--color-border` | `#8A837D` | Bordes de control | 3.7:1 sobre --color-surface · 3.3:1 sobre --color-bg |
| `--color-rule` | `#E2DEDA` | Líneas de renglón y borde de la hoja (decorativo) | — |
| `--color-focus` | `#141211` | Anillo de foco (3 px) sobre claro | 18.6:1 sobre --color-surface |
| `--color-focus-on-bar` | `var(--sol-2)` | Anillo de foco sobre la barra | 9.8:1 sobre --color-bar |
| `--color-danger` | `#9B1C1C` | Errores, «Agotado» y botón de peligro; siempre con ícono o texto | 8.1:1 sobre --color-surface · 6.9:1 sobre --color-danger-bg |
| `--color-danger-bg` | `#FBE9E7` | Fondo de error y de «Agotado» | — |
| `--color-success` | `#1F6B3A` | Confirmaciones | 5.6:1 sobre --color-success-bg |
| `--color-success-bg` | `#E6F2EA` | Fondo de confirmación | — |
| `--color-warning` | `#7A4B00` | Ícono de aviso y advertencia de un campo | 6.5:1 sobre --color-warning-bg |
| `--color-warning-bg` | `#FDF1CF` | Fondo de aviso | — |
| `--color-bar` | `#141211` | Barra de la app | — |
| `--color-on-bar` | `#FFFFFF` | Texto de la barra | 18.6:1 sobre --color-bar |
| `--color-on-bar-muted` | `#C9C4BE` | Secciones no actuales, rol y bordes en la barra | 10.7:1 sobre --color-bar |
| `--color-icon-forced` | `CanvasText` | Íconos en contraste alto: el color de texto que Windows elija | — |
| `--sol-1` | `#F5DA83` | Amarillo del logo: renglón elegido y opción señalada | encima solo texto negro |
| `--sol-2` | `#F6AE4D` | Naranja: «Por surtir», sección actual y filete de aviso | encima solo texto negro |
| `--sol-3` | `#E96A47` | Coral: solo franjas e ícono | — |
| `--sol-4` | `#D43F3B` | Rojo del logo: solo franjas e ícono | — |

Todo color de texto declara su contraste calculado (WCAG: ≥ 4.5:1 texto normal, ≥ 3:1 texto grande
y bordes de control). Son decorativos, y nunca la única señal: `--color-rule`, las franjas y el filete naranja.
Modo oscuro: no aplica (decisión del usuario, 2026-12-03).

**Mismos valores que la tienda web** (spec 006 CA8). Los nombres coinciden salvo dos: el `--color-bg` de la web es
aquí `--color-surface`, y su `--color-surface-2` es aquí `--color-bg`.

## Tipografía

| Token | Familia | Pesos | Uso |
|---|---|---|---|
| `--font-sans` | 'Atkinson Hyperlegible Next', system-ui, sans-serif | 400, 700 | Todo el texto |
| `--font-mono` | 'Atkinson Hyperlegible Mono', ui-monospace, monospace | 400, 600 | Solo datos: nº de parte, medidas, folios, importes, ticket |

| Nivel | Móvil | Escritorio | Interlineado | Modo |
|---|---|---|---|---|
| `--text-h1` | 28px | 44px | 1.15 | fluido (`clamp(28px, 2.2vw + 20px, 44px)`) |
| `--text-h2` | 22px | — | 1.2 | fijo |
| `--text-body` | 17px | — | 1.5 | fijo |
| `--text-total` | 56px | — | 1.15 | fijo |
| `--text-small` | 15px | — | 1.4 | fijo |

Fuentes: autoalojadas desde `@fontsource/atkinson-hyperlegible-next` y
`@fontsource/atkinson-hyperlegible-mono` 5.3.0 (OFL-1.1), subconjunto latino woff2; nunca desde un
servicio externo (P12, P18). En el ticket térmico se usa la fuente de la impresora.
Cifras siempre tabulares (`font-variant-numeric: tabular-nums`) en importes y cantidades.

## Modo de los tokens

Cada token de tamaño declara su **modo**: `fijo`, `fluido` o `corte N px`. `--space-gutter` es
`corte 900 px` (16 px → 32 px); `--text-h1` es fluido; el resto, fijo.

## Espaciado, radios, bordes y sombras

- Escala de espaciado: `--space-1` … `--space-8` = 4, 8, 12, 16, 24, 32, 48, 64 px.
- Margen lateral de pantalla: `--space-gutter` = 16px móvil · 32px desde 900 px.
- Radios: `--radius-sm` 2px · `--radius-md` 4px · `--radius-lg` 6px (papel, casi recto).
- Franjas bajo la barra: `--stripe` 2px cada una.
- Bordes: `--border-width` 1px; regla de encabezado y total: 2 px sólida o 3 px doble de `--color-text`.
- Sombras: `--shadow-1` = `0 1px 0 --color-rule, 0 2px 6px` tinta al 8 % (solo la hoja).
- Desplazamiento del botón activo: `--press-offset` 1px.
- Botón deshabilitado: `--opacity-disabled` 50%.
- Objetivo de toque mínimo: `--touch-min` 44px; controles de la franja de búsqueda: `--field-search` 52px.
- Medida de texto: `--measure` 34rem; ancho máximo de página `--page-max` 1200px; ancho máximo de
  la hoja de una pantalla de gestión `--sheet-max` 56rem (spec 002).
- Columnas del renglón de pieza (specs 003 y 004): código `--col-code` 4rem · medida `--col-size` 9rem ·
  años `--col-years` 11rem · anaquel `--col-shelf` 5rem · existencia `--col-stock` 8rem · precio
  `--col-price` 7rem; el nombre ocupa el resto. Un rango de años no se parte entre líneas.
- Mostrador (spec 008): ancho de la pantalla `--page-counter` 90rem · columna de la nota `--note-width` 32rem ·
  cantidad `--col-quantity` 4.5rem · remate dentado `--tooth` 8px · lo que la nota deja libre a lo alto `--note-clear`
  124px. `--text-total` es para el total y el cambio al cobrar, que se leen de lejos.
- Devoluciones (spec 009): cuánto regresa `--col-back` 8.5rem · buena o dañada `--col-condition` 15rem.
- Ventana de menos de 1200 px (spec 010): `--bar-wrap`, `--bar-nav-order` y `--bar-nav-width` pasan las secciones de la
  Barra a su propia línea; `--acc-columns` y `--acc-bill-order` ponen la cuenta arriba de los apuntes.
- Filtros de la franja de búsqueda (spec 003): moto `--filter-vehicle` 20rem · categoría `--filter-category` 13rem.

## Componentes

### Botón
Primario (rojo, una acción principal por zona), secundario (hoja con borde de tinta) y **peligro** (contorno y texto
`--color-danger` con una «×»; se combina con cualquier tamaño y nunca va relleno, tampoco con el ratón encima). El de
peligro es solo para «Desactivar» y «Eliminar»; «Quitar» algo sin guardar es un botón normal. Estados: reposo, hover
(primario → `--color-primary-strong`), foco (anillo 3 px), activo (baja `--press-offset`), deshabilitado (50 %),
cargando (`aria-busy`). Altura ≥ `--touch-min`. No nombra teclas: el programa no tiene atajos
propios (P21, spec 007).
**Botón de renglón** (variante, spec 002): acciones secundarias dentro de un renglón elegido;
alto `--touch-min`, texto `--text-small`, relleno `--space-1` `--space-3`, borde `--color-border` y
fondo transparente.

### Campo de formulario
Etiqueta visible arriba en negrita pequeña, ayuda debajo en `--text-small`, error junto al campo
con borde de 2 px `--color-danger`, ícono «!» y texto que dice qué hacer (`aria-invalid`, `aria-describedby`).
Datos (CP, nº de parte, nº de operación) en `--font-mono`. Altura ≥ `--touch-min`.

### Lista o tarjeta → Renglón de remisión (componente firma)
Dibujo de la pieza (48/64 px) · nombre (h3) · nº de parte en mono · **sello** de compatibilidad
("Le queda a Italika FT150 2019–2024", o "Universal: revisa la medida") · importe en mono ·
"Agregar a la nota". Separador: línea `--color-rule`. En ≥ 900 px, tres columnas (dibujo,
descripción, compra alineada a la derecha). No hay rejilla de tarjetas.

### Barra de la app (spec 002)
Marco común de la app de escritorio, sobre `--color-bar` con texto `--color-on-bar`. Bajo ella, las cuatro **franjas**
(`--sol-1` a `--sol-4`, `--stripe` cada una), que no ocupan lugar.
Marca a la izquierda; navegación del rol (`nav aria-label="Secciones"`) con
la sección actual en `--color-on-bar` con subrayado `--sol-2` de 3 px (`aria-current="page"`), las demás en
`--color-on-bar-muted`; a la derecha
nombre y rol, «Mi contraseña» y «Salir», en contorno; si «Mi contraseña» es la pantalla actual, se invierte. En la Entrada solo lleva la
marca y la fecha en mono.

Mostrador · Ventas · Catálogo · Cuentas · Usuarios · Respaldos · Bitácora; el empleado ve las tres primeras. Al entrar
se abre «Mostrador». Las siete caben en una línea desde 1200 px; con menos, pasan a su propia línea bajo la marca
(spec 010): separación entre grupos `--space-4`, enlaces con `--space-2` a los lados, botones con
`--space-3` y el nombre en una sola línea. Una octava sección debe medirse antes.

### Renglón elegible (spec 002)
Renglón de una hoja con el nombre en negrita y los metadatos debajo en `--text-small` (rol ·
**estado** · nota). El elegido lleva un filete `--color-text` de 3 px a la izquierda y su línea en `--sol-1`, y se **abre**
en su sitio, sobre `--color-bg`, con lo que se hace con él (en la Entrada, contraseña y «Entrar»; en Usuarios, los
botones de renglón). Se recorre con ↑ ↓ con radios en un `fieldset`, tanto para entrar como para
gestionar: un `listbox`/`option` no admite botones dentro del renglón (axe: `nested-interactive`,
`aria-required-children`; decisión del usuario 2026-12-15). Estados: normal, elegido, en espera y desactivado (tinta
atenuada **y** texto), bloqueado por regla (nota escrita, sin acción). La hoja de una pantalla de
gestión mide como máximo `--sheet-max`.

### Renglón de pieza (specs 003 y 004)
Variante del Renglón elegible para el catálogo: código · nombre con nº de parte y categoría debajo ·
medida · años o «Le queda a» · anaquel · existencia («Hay») · precio, alineados en columnas
(`--col-*`) con un encabezado discreto en `--text-small`. Código, medida, anaquel y precio en mono;
existencia y precio, a la derecha; bajo el precio, «por litro» o «por metro» si no se cuenta por
pieza. El elegido lleva el filete negro y su línea en `--sol-1`, y se abre con el detalle en una línea y, debajo, dos grupos de
botones de renglón: a la izquierda los de existencia, con borde de tinta; a la derecha los de gestión. Con moto elegida, los universales van al final bajo su propio título. Se recorre con
↑ ↓ con radios en un `fieldset`. Un dato vacío se muestra con «—».

### Existencia (spec 004)
Cifra a `--text-h2` en la letra de datos y unidad en `--text-small` con la letra de texto. «Agotado»
en etiqueta de fondo `--color-danger-bg` con texto y contorno `--color-danger`; «Por surtir» bajo la cifra en etiqueta
`--sol-2` con texto y contorno negros; «Sin contar» en
`--color-text-muted`. Siempre con texto: el color solo apoya. Se lee «Hay 12 piezas».

### Cuenta del movimiento (spec 004)
Lista de tres líneas: Hay · Llegan, Salen o Diferencia · Quedarán, la última tras regla doble y a
`--text-h2`. Cifras en la letra de datos y unidad en la de texto. Mientras la cantidad no sea válida,
el resultado es «—». Se anuncia al cambiar (`aria-live="polite"`).

### Renglón de movimiento (spec 004)
Fecha y hora · qué pasó, con persona, costo y nota debajo · cambio con signo · había → quedó. Es
información secundaria: peso normal. Los datos se cortan entre uno y otro completos, sin «·» suelto.
«3 → 2» se lee «había 3, quedó 2».

### Renglón de respaldo (spec 005)
Variante del Renglón elegible: fecha y hora (la hora en mono) · tipo · tamaño en mono a la derecha,
bajo los encabezados «Fecha», «Tipo» y «Tamaño» en `--text-small`. El elegido lleva el filete negro, su línea en `--sol-1`,
la fecha en negrita y se abre con «Restaurar este respaldo». Se recorre con ↑ ↓ con radios en un
`fieldset`.

### Cuenta de restauración (spec 005)
Tabla de tres columnas: qué trae · Hoy hay · Quedarán. Hermana de la Cuenta del movimiento: la última
columna, a `--text-h2` y en la letra de datos; las demás, en peso normal. En una PC nueva no lleva
«Hoy hay».

### Franja de búsqueda (spec 003)
`role="search"` sobre la hoja: buscador, moto y categoría en una fila, cada uno con su etiqueta.
Controles de `--field-search` de alto con borde `--color-border`; el buscador destaca con
borde negro de 3 px y texto `--text-h2`, y recibe el foco al abrir la pantalla. Las demás acciones de la
hoja pesan menos: botones callados o de renglón. En la lista de motos, la opción señalada va en `--sol-1` con filete
negro de 3 px: indica dónde está el teclado.

### Renglón para vender (spec 008)
Pieza con código, nº de parte, medida y motos debajo · hay · anaquel · precio · «Agregar». Si no se puede vender, en
lugar del botón dice por qué: «No hay para vender», «Falta contarla». El que ya está en la nota lleva filete negro y
«En la nota: 2».

### Nota del mostrador (spec 008)
Hoja con remate dentado, siempre a la vista a la derecha. Renglón: cantidad editable · pieza con su precio por unidad ·
importe · quitar («×» de 44 px). Con muchas piezas se desplaza solo la lista; el total y «Cobrar» no se mueven. Un
renglón con problema lleva fondo `--color-danger-bg`, filete `--color-danger` y el texto que dice qué hacer. Para el
administrador, la pieza con su precio subrayado es un botón que abre el cambio de precio; el del catálogo queda tachado
y el cobrado en negrita.

### Cobro (spec 008)
Ocupa el lugar de la búsqueda; la nota se queda, solo para leer. Forma de pago con dos opciones grandes (la elegida, en
`--sol-1` con filete negro); total, importe recibido y cambio a `--text-total`. «Cambio» pasa a «Falta» si no alcanza.
Al guardar, el título dice el folio y la cifra grande es el cambio que se entrega.

### Ventas (spec 008)
Efectivo, tarjeta y total cobrado en una cuenta de tres columnas; debajo, el día y el buscador, y cada venta como
Renglón elegible que se abre con sus piezas. El empleado no ve el día ni el buscador.

Con devoluciones (spec 009), la cuenta dice en grande lo que **queda** y debajo lo cobrado y lo regresado; la lista
mezcla ventas y dinero regresado por hora, con signo menos y la palabra «Devolución» o «Cancelación». Columnas: folio
`--col-price` · hora `--col-price` · quién · forma · estado `--col-size` · importe `--col-stock`; en una búsqueda, la
fecha va sobre la hora.

### Etiqueta de estado (spec 009)
Texto en negrita con contorno, nunca solo color: «Con devolución» en aviso; «Cancelada» y «Devuelta» en peligro.

### Renglón de devolución (spec 009)
Pieza con código y precio cobrado · cuánto regresa «de 1 pza» · Buena o Dañada · importe. El que lleva cantidad tiene
filete negro; el que tiene un problema, fondo `--color-danger-bg`, filete `--color-danger` y el texto debajo; el que ya
se devolvió completo, sin campos y con «Ya se devolvió». A la derecha, la nota con el dinero a `--text-total`, que se
entrega en efectivo, el motivo y confirmar.

### Buena o Dañada (spec 009)
Dos opciones juntas de 44 px de alto; la elegida en `--sol-1` con contorno de tinta y negrita.

### Periodo (spec 010)
Opciones de 44 px a la vista (Hoy, Esta semana, Este mes, Otras fechas); la última muestra «Desde» y «Hasta». Cambiar
actualiza al momento y se anuncia el resultado.

### La cuenta (spec 010)
La hoja de la nota con renglones concepto · importe; lo que resta lleva signo menos y el desglose va en chico y atenuado.
El resultado, a `--text-total` tras regla doble: «Quedó», o «Se perdió» en `--color-danger`. Desde once caracteres baja a
`--text-h1`. Un aviso dice si faltan costos y abre la lista.

### Renglón de cuentas (spec 010)
Renglón elegible: fecha `--col-price` · concepto con su tipo debajo · forma `--col-price` · importe `--col-stock`. El
gasto lleva signo menos y el ingreso lo dice con palabras. El quitado va tachado con la etiqueta «Quitado» y abierto dice
quién y por qué.

### Hoja de remisión y nota
Superficie `--color-surface` con borde, sombra mínima y **remate dentado** abajo. Encabezado con
título y folio en mono separados por regla de 2 px. Líneas de nota: cantidad · descripción ·
importe; **total** tras regla doble. Se usa para: búsqueda "Elige tu moto", carrito ("Nota"),
venta de mostrador, ticket impreso y tarjeta para compartir.

### Sello
Texto en `--color-text` con borde de 2 px, siempre recto. Nunca es el único indicador: siempre lleva texto.

### Índice de catálogo
Enlaces con línea de puntos hasta la flecha, en 2 columnas; cada enlace ≥ `--touch-min`.

### Aviso, diálogo y mensajes
Informativo, éxito (`role="status"`), error (`role="alert"`, dice qué no se perdió y cómo
reintentar) y advertencia. Los tres últimos llevan fondo suave, filete a la izquierda e ícono: palomita en el éxito y «!»
en error y advertencia, que además lleva el filete `--sol-2` más ancho. El informativo y la advertencia de un campo no
llevan ícono. De las fallas al iniciar, la de la base es un aviso de error con su «!» y la de la
sesión lo lleva en el título. Diálogo modal con foco atrapado, retorno del
foco y verbo en el botón de confirmación ("Cancelar venta").

### Estados de pantalla
Vacío con acción ("Tu nota está vacía" → "Elegir mi moto"), cargando (`aria-busy`), error con
"Reintentar" y la garantía de que la nota se conserva.

### Componentes exclusivos
| Componente | Pantalla o sección | Spec |
|---|---|---|
| — | — | — |

## Iconografía

- Estilo: línea, retícula de 64, trazo 2 (dibujos de pieza), extremos rectos; SVG en línea, sin librerías de íconos salvo ADR.
- Íconos de interfaz («!», palomita y «×»): retícula de 24, trazo 2 (la «×», 2.5), como máscara en el CSS. Toman el color
  del texto o el de su aviso y no se anuncian: el texto dice lo mismo. En contraste alto de Windows se pintan con el color de texto del sistema.
- Texto seleccionado: `--color-text` sobre `--sol-1`.
- Tamaños: dibujos de pieza 48 px (móvil) y 64–72 px (escritorio); íconos de interfaz `--space-4` junto
  a texto o en botones, `--space-5` en avisos y `--space-6` en la falla al iniciar;
  marco táctil ≥ `--touch-min`.
- Origen y licencia: dibujados para el proyecto (`data-origen="dibujada"`).
- Logos de terceros (Mercado Pago, WhatsApp): solo donde una spec lo pida, en un solo color del
  sistema, con fuente y licencia anotadas.

## Movimiento

| Token | Valor | Uso |
|---|---|---|
| `--duration-fast` | 150ms | Pulsar, hover |
| `--duration-base` | 250ms | El renglón entra en la nota, avisos |
| `--duration-reveal` | 800ms | No se usa (sin entradas de sección) |
| `--stagger` | 80ms | No se usa |
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | Todo lo anterior |
| `--ease-expo` | `cubic-bezier(0.16, 1, 0.3, 1)` | Reservado |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | Reservado |
| `--ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | Cierre de avisos |

Solo respuesta en controles (decisión del usuario, 2026-12-03). Con `prefers-reduced-motion:
reduce` las duraciones son 0 y no hay desplazamiento. Se anima solo `transform` y `opacity`; sigue
`design-spec/references/movimiento.md`.

## Marca en el navegador y al compartir

> En el escritorio solo aplica el ícono (ventana, barra de tareas e instalador: `icon.ico` desde el mismo dibujo). La tarjeta para compartir es de la web y se conserva como referencia.

Vista: `system.html#compartir`.

### Íconos

| Archivo | Tamaño | Origen | Estado |
|---|---|---|---|
| `favicon.svg` | vectorial (retícula de 64) | monograma provisional "R" sobre las franjas | pendiente (spec del catálogo) |
| `favicon-32.png` | 32×32 | rasterizado del SVG | pendiente |
| `apple-touch-icon.png` | 180×180 | el mismo dibujo | pendiente |
| `icon.ico` (escritorio) | 16, 32, 48 y 256 px | rasterizado de `build/icon.svg` (`build/icon.png` 256 px → `.ico` por electron-builder) | spec 006 |

- **Dibujo:** cuadro de esquinas redondeadas (12 de 64) con las cuatro franjas del logo y una "R" negra encima, igual que en
  la tienda web. La "R" es un trazo, sin `<text>`.
- **Legible a 16 y 32 px** sobre claro y oscuro.
- Monograma provisional hasta que el proyecto tenga logo (decisión del usuario pendiente).

### Tarjeta para compartir

Imagen Open Graph de 1200×630 que **repite la hoja de remisión** del sitio. Solo tokens de este
sistema; peso ≤ 300 kB.

- **Pieza firma de origen:** la hoja de remisión (superficie, borde, sombra, remate dentado) y,
  en productos, el renglón con sello e importe.
- **Composición** (medidas sobre 1200×630):

| Elemento | Posición y tamaño | Tipografía | Tokens |
|---|---|---|---|
| Lienzo | 1200×630, margen seguro 60 px | — | `--color-bg` |
| Hoja | 760 px de ancho, centrada; padding 40/48/56; dentado de 14 px | — | `--color-surface`, `--color-border`, `--shadow-1` |
| Marca | arriba a la izquierda de la hoja; monograma 48 px + nombre | Atkinson Next 700, 30 px | `--sol-1` a `--sol-4`, `--color-text` |
| Título | debajo de la marca, máx. 2 líneas | Atkinson Next 700, 50/55 px | `--color-text` |
| Contexto | debajo del título | Atkinson Next 400 26 px (Mono en nº de parte) | `--color-text-muted` |
| Sello + importe (productos) | renglón al pie de la hoja | Next 24 px · Mono 600 44 px | `--color-text` |

- **Datos y de dónde salen:** título ← nombre del producto o `<title>` sin el nombre del sitio;
  contexto ← nº de parte o descripción de la ruta; sello ← compatibilidad registrada del producto;
  importe ← precio vigente en D1. Sin un dato, esa línea no aparece; sin título, se usa la general.
- **Zona segura:** marca y título dentro del cuadrado central de 630×630 y a ≥ 60 px de los bordes.
- **Contraste:** título y sello 18.6:1, contexto 7.4:1 sobre `--color-surface`.
- **Variantes:** general (portada, catálogo y rutas sin imagen propia) · producto.
- **`og:image:alt`:** el título de la página.
- **Fuentes:** las del sitio, desde sus archivos.
- **Generación:** por ruta en el Worker (herramienta y ADR en el plan de la spec del catálogo).

## Pantallas principales

| Pantalla | Móvil | Escritorio | Componentes |
|---|---|---|---|
| Portada de la tienda (persuadir) | `system.html#inicio-m` · `candidatos/c2-pagina.html` | `system.html#inicio-d` | Barra, hoja "Elige tu moto", índice, renglones, cuenta clara |
| Carrito "Nota" (operar) | `system.html#nota-m` | — | Hoja, líneas de nota, total, botones |
| Mostrador de escritorio (operar) | — | `system.html#mostrador-d` | Campo de búsqueda, renglones con existencia, nota de venta |

## Reglas de uso

- Momento protagonista: uno por página (la hoja de búsqueda en la portada; la nota en carrito y mostrador); escenas ligadas al scroll: ninguna; lo de alta frecuencia (teclado, navegación) no se anima.
- Efecto firma (remate dentado de la hoja): solo en hojas que son "una nota"; como máximo dos visibles por pantalla.
- Rojo: solo la acción principal, una por zona. Nunca en lo elegido, el foco, la sección actual ni párrafos.
- Amarillo pleno: solo lo elegido. Naranja: avisos, «Por surtir», sección actual y foco sobre la barra. Encima, solo texto negro.
- Mono solo para datos (nº de parte, medidas, folios, importes, cantidades); etiquetas y títulos en Atkinson Next. Sin mayúsculas espaciadas.
- Colores semánticos siempre acompañados de texto.
- Los estados se escriben: «En espera», «Desactivado», «Activo» y los bloqueos van siempre en texto; el color y la tinta atenuada solo apoyan (spec 002).
- Una acción principal por pantalla.
- Productos y precios de ejemplo se rotulan "Precios de ejemplo" hasta tener datos reales.
- Ningún valor literal de color, tamaño o espaciado fuera de los tokens (P22, verificado por lint).

## Decisiones

| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-03 | diseño | Ciclo del sistema | c1 descartado (solapamiento a 900 px, orden de secciones, titulares); c2 aceptado: 12/12 puertas, 10/10 KPIs, rúbrica 80/100 (todos los puntos 4) | /design-spec · acta-sistema.md |
| 2026-12-03 | diseño | Tipografía | Atkinson Hyperlegible Next + Mono frente a Overpass + Overpass Mono y Public Sans, por la legibilidad de códigos | /design-spec |
| 2026-12-03 | implícita | Contraste y toque | 4.5:1 y 44 px | docs/constitution.md (P21) |
| 2026-12-03 | supuesto | Observaciones del evaluador no bloqueantes | Año en su propio renglón entre 900 y 1100 px; mismo intervalo entre secciones; renglones de catálogo en columnas con encabezado discreto a ≥ 1200 px. Se aplican en la spec de la portada | /design-spec · acta-sistema.md |
| 2026-12-03 | diseño | Anchos del escritorio | El sistema se aceptó sobre la portada web (390/1440). Las pantallas del escritorio se miden a 1366 y 1920 px (`.ai/project.yaml → design.widths`) en el `/design-spec NNN` de cada spec; la primera es el mostrador (`system.html#mostrador-d`) | usuario · /init |
| 2026-12-04 | diseño | Ícono de la app de escritorio | `icon.ico` (16/32/48/256) desde el monograma provisional para ventana, barra de tareas e instalador | /design-spec 001 · docs/specs/001-proyecto-base/design.md |
| 2026-12-09 | refinado | Valor literal en el botón activo (review R9) | Token `--press-offset` 1px; ningún CSS fuera de `tokens.css` usa unidades literales | /review 001 R9 |
| 2026-12-14 | diseño | Cambios de la spec 002 (candidato c6) | Token `--sheet-max` 56rem; componentes «Barra de la app» y «Renglón elegible»; variante «Botón de renglón»; regla «los estados se escriben» | /design-spec 002 · docs/specs/002-usuarios-sesion/design.md |
| 2026-12-21 | diseño | Cambios de la spec 003 (candidato c2) | Tokens `--field-search`, `--col-*` y `--filter-*`; componentes «Renglón de pieza» y «Franja de búsqueda» | /design-spec 003 · docs/specs/003-catalogo-compatibilidades/design.md |
| 2026-12-22 | diseño | Cambios de la spec 004 (candidato c2) | Token `--col-stock` 8rem y `--col-years` de 13rem a 11rem; un rango de años no se parte; «Renglón de pieza» con existencia y dos grupos de acciones; componentes «Existencia», «Cuenta del movimiento» y «Renglón de movimiento» | /design-spec 004 · docs/specs/004-existencias/design.md |
| 2026-12-23 | diseño | Cambios de la spec 005 (candidato c2) | Barra compacta para cuatro secciones a 1366 px; componentes «Renglón de respaldo» y «Cuenta de restauración»; sin tokens nuevos | /design-spec 005 · docs/specs/005-respaldo-restauracion/design.md |
| 2026-12-28 | diseño | Cambios de la spec 006 (candidato c2) | Versión 2.0.0: colores del logo del cliente en lugar de papel crema y azul de sello; Barra negra con franjas, elegido amarillo, botón de peligro, íconos en avisos y errores, ícono del programa; el sello deja de ir girado | usuario · /design-spec 006 · docs/specs/006-colores-marca/design.md |
| 2026-12-28 | diseño | Cambios de la spec 007 | Versión 2.1.0: sin `<kbd>` en botones, campos ni Barra; ninguna pantalla nombra teclas. Sin colores ni tokens nuevos | usuario · docs/specs/007-sin-atajos/design.md |
| 2026-12-29 | diseño | Cambios de la spec 008 | Versión 2.2.0: mostrador, nota, cobro y ventas; seis secciones en la Barra; tokens de medida. Sin colores nuevos | usuario · docs/specs/008-venta-mostrador/design.md |
| 2026-12-29 | diseño | Cambios de la spec 009 | Versión 2.3.0: etiqueta de estado, renglón de devolución, buena o dañada, y lo regresado en «Ventas»; tokens `--col-back` y `--col-condition`. Sin colores nuevos | usuario · docs/specs/009-cancelaciones-devoluciones/design.md |
| 2026-12-30 | diseño | Cambios de la spec 010 | Versión 2.4.0: periodo, la cuenta y renglón de cuentas; siete secciones en la Barra, en dos líneas con menos de 1200 px. Sin colores nuevos | delegado por el usuario («tu implemente bb, sigue»); falta que vea las pantallas · docs/specs/010-gastos-ganancias/design.md |
