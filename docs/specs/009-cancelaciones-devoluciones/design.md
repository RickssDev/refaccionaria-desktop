---
spec: 009-cancelaciones-devoluciones
status: approved   # aprobado por el usuario 2026-12-29, con el cambio de «siempre en efectivo»
exploration: loop
threshold: 80
floor: 3
budget: 5
accepted: c1
score: 86
system_version: 2.2.0
created: 2026-12-29
updated: 2026-12-29
---

# Diseño · 009 Cancelaciones y devoluciones

Hecho con `/design-spec 009` sobre `docs/design/system.md` 2.2.0. Criterios en la spec y en `design/criterios*.json`.
El candidato son 9 páginas `candidatos/c1-<pantalla>.html` con los estilos reales de la app y datos de ejemplo.
Para recorrerlas: [ver.html](design/ver.html).

**Idea:** se devuelve como se cobra: a la izquierda, las piezas; a la derecha, la nota con el dinero que sale. En
«Ventas», el día se lee como una libreta: lo cobrado y lo regresado, en orden de hora.

## Candidatos

| Candidato | Puertas | KPIs | Rúbrica | Resultado | Informe |
|---|---|---|---|---|---|
| `c1` | 10/10 en las 9 páginas | todos | Devolver 86 · Ventas 82 | aceptado | `.ai/inspect/009-c1-<pantalla>/report.md` |

## Resultado

| Puerta o KPI | Objetivo | Medido a 1366 y 1920 | |
|---|---|---|---|
| Puertas de `criterios.md` §2 | contraste, foco, colores del sistema, un `h1`, nada tapado, sin red | sin fallos | ✅ |
| G-sin-js | — | desactivada: el renderer siempre se dibuja con JavaScript (decisión de la 002) | ➖ |
| K1 · Dinero y confirmar con 5 piezas | a la vista | a la vista, en devolver y en cancelar | ✅ |
| K2 · Cada pieza | cuánto, lo que queda y cómo viene, a la vez | 5/5 a la vista | ✅ |
| K3 · Que es en efectivo, y motivo | a la vista | a la vista | ✅ |
| K4 · Estado sin abrir la venta | escrito | «Devolución» y «Con devolución» a la vista al entrar | ✅ |
| K5 · Dinero del día | cobrado, regresado y lo que queda | 5/5 a la vista | ✅ |
| K6 a K9 | titulares, estabilidad, fuentes, muestras y teclas | dentro del objetivo; ninguna tecla escrita | ✅ |

| Rúbrica | Peso | Devolver | Ventas | Evidencia |
|---|---|---|---|---|
| Jerarquía | 25 | 4 | 4 | `c1-devolver` 1366 · mandan el dinero y «Confirmar devolución»; `c1-ventas` 1366 · manda lo que queda |
| Primera pantalla | 25 | 5 | 4 | cuánto sale y qué regresa se leen de un vistazo; en Ventas hay que fijarse en el signo |
| Coherencia con el sistema y la marca | 20 | 4 | 5 | la nota y el renglón elegible ya existían |
| Lectura y ritmo | 15 | 4 | 4 | columnas alineadas; seis columnas en Ventas es denso |
| Diferencia frente a una plantilla | 15 | 4 | 3 | la nota dentada; Ventas es una lista |

**La nota la puso quien hizo el diseño**, no un evaluador aparte: vale menos que las puertas y los KPIs, que sí mide un
programa. Decide la revisión del usuario.

Corregido antes de la medida final: la hora se partía en dos líneas; «¿Cómo regresa?» se confundía entre la pieza y el
dinero; en «Terminado» el motivo parecía un total y faltaba la cuenta completa. K4 se mide en «Ventas» al entrar: con una
venta abierta, su detalle baja los renglones siguientes.

## Imágenes de muestra

Ninguna.

## Pantallas

| Pantalla y estado | Página | Criterios |
|---|---|---|
| Ventas al entrar · con una venta abierta y sus acciones | `ventas`, `venta-abierta` | CA1, CA2, CA7 |
| Venta con devoluciones · devolución de una venta de otro día | `venta-devuelta`, `ventas-regreso` | CA2, CA7 |
| Cancelar una venta | `cancelar` | CA1, CA4, CA5, CA6 |
| Devolver piezas · con errores | `devolver`, `devolver-error` | CA2 a CA6, CA11 |
| Terminado | `terminada` | CA6 |
| Ventas del empleado | `ventas-empleado` | CA8 |

Sin página propia, porque usan piezas que ya existen: el historial de la pieza (CA4), los textos de la bitácora (CA12),
el aviso al restaurar (CA13), un fallo al guardar (CA6) y salir con datos escritos. Se revisan al construir.

## Componentes

- **Devolver y cancelar:** dos columnas, como el cobro. Izquierda: pieza con código y precio cobrado · cuánto regresa «de
  1 pza» · Buena o Dañada · importe. Derecha: nota con el dinero a `--text-total`, que se entrega en efectivo, motivo y confirmar. Con muchas
  piezas se desplaza la izquierda; la nota no se mueve.
- **Renglón de devolución:** el que lleva cantidad tiene filete negro; el que tiene un problema, fondo y filete de peligro
  con el texto debajo. Una pieza ya devuelta por completo se ve sin campos, con «Ya se devolvió».
- **Buena o Dañada:** dos opciones juntas; la elegida en `--sol-1`. Vale para toda la cantidad del renglón: si de dos
  piezas una viene buena y otra dañada, son dos devoluciones.
- **Cancelar:** la cantidad es fija, todas empiezan como «Buena» y dice «No se puede deshacer». El botón es «Cancelar la
  venta»; para salir, «Volver», nunca «Cancelar» solo.
- **Etiqueta de estado:** «Con devolución» en aviso; «Cancelada» y «Devuelta» en peligro. Siempre con texto y contorno.
- **Ventas:** la lista mezcla ventas y dinero regresado por hora; lo regresado lleva signo menos y dice «Devolución» o
  «Cancelación». Arriba, lo que queda en grande y debajo lo cobrado y lo regresado; un día sin devoluciones se ve como
  hasta ahora.
- **Empleado:** la etiqueta y lo devuelto en su venta, sin motivo ni quién lo hizo. Sus totales siguen siendo lo que cobró.

## Cambios a incorporar al sistema

`docs/design/system.md` pasa a la versión 2.3.0. Sin colores nuevos.

| Token, componente o regla | Modo | Valor (menor) | Valor (mayor) | Motivo |
|---|---|---|---|---|
| `--col-back` | fijo | 8.5rem | — | cuánto regresa y de cuánto |
| `--col-condition` | fijo | 15rem | — | Buena o Dañada |
| Columnas de «Ventas» | fijo | folio 7rem · hora 7rem · estado 9rem | — | cabe la columna de estado y la hora en una línea |
| Componentes «Renglón de devolución», «Buena o Dañada» y «Etiqueta de estado» | — | — | — | los de arriba |

## Movimiento

Ninguno nuevo.

## Accesibilidad

- Cancelar y devolver con Tab, flechas en las opciones, Enter y Espacio, y también solo con ratón. Objetivos de 44 px.
- Cada campo dice su pieza («Cuánto regresa de Bujía CR7HSA», «¿Cómo viene Bujía CR7HSA?»).
- El dinero a regresar se anuncia al cambiar. Los errores llevan ícono y texto; el foco va al primero.
- Cada renglón regresado se nombra completo («Devolución de la venta F-000123»), para no confundirlo con su venta.

## Decisiones

| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-29 | diseño | ¿Lo regresado va en otra lista? | En la misma, por hora: así se cuadra la caja | /design-spec |
| 2026-12-29 | diseño | ¿Preguntar otra vez antes de cancelar? | No: la pantalla ya pide motivo y dice qué pasará | /design-spec |
| 2026-12-29 | refinado | Elegir terminal o efectivo en una venta con tarjeta | Se quita: siempre en efectivo, con aviso de no reembolsar en la terminal | usuario |
| 2026-12-29 | supuesto | ¿El empleado ve el motivo y quién lo hizo? | No | /design-spec, por CA8 |
| 2026-12-29 | supuesto | Evaluador independiente | No se usó otro agente; se declara y decide el usuario | /design-spec |
