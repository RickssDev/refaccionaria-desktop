---
spec: 008-venta-mostrador
status: approved   # aprobado por el usuario 2026-12-29
exploration: loop
threshold: 80
floor: 3
budget: 5
accepted: c1
score: 86
system_version: 2.1.0
created: 2026-12-28
updated: 2026-12-29
---

# Diseño · 008 Venta de mostrador

Hecho con `/design-spec 008` sobre `docs/design/system.md` 2.1.0. Criterios en la spec y en `design/criterios*.json`.
El candidato son 11 páginas `candidatos/c1-<pantalla>.html` con los estilos reales de la app y datos de ejemplo.
Para recorrerlas: [ver.html](design/ver.html).

**Idea:** a la izquierda se busca o se cobra; a la derecha está siempre la nota, en papel con su borde cortado. La nota
no cambia de lugar desde la primera pieza hasta el folio.

## Candidatos

| Candidato | Puertas | KPIs | Rúbrica | Resultado | Informe |
|---|---|---|---|---|---|
| `c1` | 10/10 en las 11 páginas | todos | Mostrador 86 · Cobro 86 | aceptado | `.ai/inspect/008-c1-<pantalla>/report.md` |

## Resultado

| Puerta o KPI | Objetivo | Medido a 1366 y 1920 | |
|---|---|---|---|
| Puertas de `criterios.md` §2 | contraste, foco, colores del sistema, un `h1`, nada tapado, sin red | sin fallos | ✅ |
| G-sin-js | — | desactivada: el renderer siempre se dibuja con JavaScript (decisión de la 002) | ➖ |
| K1 · Buscador, resultados y nota | a la vez | 5/5 a la vista | ✅ |
| K2 · Total y «Cobrar» con 8 renglones | a la vista | 4/4 a la vista | ✅ |
| K3 · Cuál pieza y cuánto hay | como texto | «Solo hay 12 piezas», en su renglón | ✅ |
| K4 · Cobro, efectivo y tarjeta | a la vista | 4/4 en los dos | ✅ |
| K5 · Cambio antes de confirmar | a la vista | a la vista; si no alcanza, su lugar dice «Falta» | ✅ |
| K6 · Barra del administrador | seis secciones a 1366 px | 7/7 en una línea | ✅ |
| K7 a K10 | titulares, estabilidad, fuentes, muestras y teclas | dentro del objetivo; ninguna tecla escrita | ✅ |

| Rúbrica | Peso | Mostrador | Cobro | Evidencia |
|---|---|---|---|---|
| Jerarquía | 25 | 4 | 4 | `c1-mostrador` 1366 · mandan el total y «Cobrar»; el buscador compite un poco |
| Primera pantalla | 25 | 5 | 5 | `c1-efectivo` 1366 · total, con cuánto paga y cambio se leen de corrido |
| Coherencia con el sistema y la marca | 20 | 4 | 4 | mismas piezas, colores y renglones del catálogo |
| Lectura y ritmo | 15 | 4 | 4 | columnas alineadas; ocho renglones es denso |
| Diferencia frente a una plantilla | 15 | 4 | 4 | la nota de remisión con su borde cortado y regla doble |

**La nota la puso quien hizo el diseño**, no un evaluador aparte: vale menos que las puertas y los KPIs, que sí mide un
programa. Decide la revisión del usuario.

Corregido antes de la medida final: el cambio quedaba lejos de «¿Con cuánto paga?»; el precio que toca el administrador
era muy chico y ahora responde todo el renglón de la pieza; y el campo de fecha perdía su recuadro al enfocar el calendario.

## Imágenes de muestra

Ninguna.

## Pantallas

| Pantalla y estado | Página | Criterios |
|---|---|---|
| Mostrador: nota vacía · con piezas | `vacia`, `mostrador` | CA1, CA2, CA3 |
| Mostrador: no alcanza la existencia | `problema` | CA3, CA11, CA13 |
| Descuento del administrador | `precio` | CA7 |
| Cobro en efectivo · no alcanza | `efectivo`, `efectivo-falta` | CA4, CA13 |
| Cobro con tarjeta · con error | `tarjeta`, `tarjeta-error` | CA5, CA13 |
| Venta terminada | `terminada` | CA6 |
| Ventas del administrador · del empleado | `ventas`, `ventas-empleado` | CA9, CA10 |

Sin página propia, porque usan piezas que ya existen: aviso de precio que cambió y confirmación al salir con una nota
sin cobrar (CA8), «Agregar a la nota» en el catálogo y la ficha (CA1), ventas de un día vacío y los textos de la
bitácora (CA14). Se revisan al construir.

## Componentes

- **Mostrador:** dos columnas; la nota a la derecha queda fija. Al cobrar, la izquierda cambia de búsqueda a cobro.
- **Renglón para vender:** pieza con código y motos debajo · hay · anaquel · precio · «Agregar». Si no se puede vender,
  en lugar del botón dice por qué («No hay para vender», «Falta contarla»). El que ya está en la nota lleva filete negro
  y «En la nota: 1».
- **Nota:** hoja con remate dentado. Renglón: cantidad editable · pieza con precio por unidad · importe · quitar. Con
  muchas piezas se desplaza solo la lista; el total y «Cobrar» no se mueven. Para el administrador, la pieza con su precio
  subrayado es un botón que abre el descuento; para el empleado es texto.
- **Precio distinto:** el del catálogo tachado y el cobrado en negrita, en la nota y en «Ventas».
- **Cobro:** forma de pago con dos opciones grandes; total, importe recibido y cambio en cifras de 56 px.
- **Ventas:** efectivo, tarjeta y total cobrado; renglón elegible que se abre con sus piezas. El empleado no ve el día ni
  el buscador.
- **Barra:** Mostrador · Ventas · Catálogo · Usuarios · Respaldos · Bitácora. Sin las teclas que se quitaron en la 007
  caben seis secciones a 1366 px. Al entrar se abre «Mostrador».

## Cambios a incorporar al sistema

`docs/design/system.md` pasa a la versión 2.2.0. Sin colores nuevos.

| Token, componente o regla | Modo | Valor (menor) | Valor (mayor) | Motivo |
|---|---|---|---|---|
| `--page-counter` | fijo | 90rem | — | el mostrador usa más ancho que una hoja |
| `--note-width` | fijo | 32rem | — | columna de la nota |
| `--col-quantity` | fijo | 4.5rem | — | cantidad en la nota |
| `--text-total` | fijo | 56px | — | total y cambio, que se leen de lejos |
| `--tooth` | fijo | 8px | — | remate dentado de la nota |
| Componentes «Renglón para vender», «Nota», «Cobro» y «Ventas» | — | — | — | los de arriba |
| Barra de la app | — | seis secciones a 1366 px | — | corrige «no admite una quinta sección» |

## Movimiento

Ninguno nuevo.

## Accesibilidad

- Buscar, agregar, cambiar cantidad, quitar y cobrar con Tab, Enter y Espacio, y también solo con ratón. Objetivos de 44 px.
- Cada botón repetido dice su pieza («Agregar Balatas traseras», «Quitar Bujía CR7HSA»).
- El total, el cambio y los avisos se anuncian al cambiar. Los problemas llevan ícono y texto en su renglón.
- La lista de la nota recibe el foco para desplazarla con el teclado.

## Decisiones

| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-28 | diseño | ¿Cobrar en una ventana o en la misma pantalla? | En la misma: la nota sigue a la vista | /design-spec |
| 2026-12-28 | diseño | ¿Qué se abre al entrar? | «Mostrador», lo que más se usa; antes, «Catálogo» | usuario (al aprobar) |
| 2026-12-28 | supuesto | Evaluador independiente | No se usó otro agente; se declara y decide el usuario | /design-spec |
