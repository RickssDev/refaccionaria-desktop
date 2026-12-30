---
id: 009
slug: cancelaciones-devoluciones
status: released
released: v0.9.0 (2026-12-30)
created: 2026-12-29
extends: [004, 005, 008]
---

# 009 · Cancelaciones y devoluciones

## Problema
Una venta guardada no se puede corregir: si se cobró por error o el cliente regresa una pieza, el dinero
y la existencia del programa dejan de coincidir con la caja y el anaquel, y no queda escrito quién regresó
el dinero ni por qué. Es la segunda de tres partes del objetivo 3; la nota impresa es la última.

## Historias de usuario
- Como administrador, quiero cancelar una venta completa para corregir un cobro equivocado.
- Como administrador, quiero recibir solo algunas piezas de una venta y saber cuánto dinero regresar.
- Como administrador, quiero decidir si la pieza devuelta vuelve a la venta para no ofrecer una dañada.
- Como administrador, quiero ver lo cobrado y lo regresado cada día para cuadrar la caja.
- Como empleado, quiero ver si una venta mía de hoy se canceló o tuvo devoluciones.

## Criterios de aceptación
- [x] CA1 · Dado un administrador con una venta abierta en «Ventas», cuando elige «Cancelar venta», entonces ve todas sus piezas y el total que se regresa, y al confirmar la venta queda «Cancelada». Solo se cancela completa una venta sin devoluciones; si ya tiene alguna, se devuelve lo que falta. No hay límite de días.
- [x] CA2 · Dado un administrador con una venta abierta, cuando elige «Devolver piezas», entonces indica cuánto regresa de cada pieza y ve al momento el dinero que se regresa, calculado con el precio que se cobró y no con el del catálogo. La venta queda «Con devolución» y dice qué se devolvió y cuánto falta; si se devolvió todo, «Devuelta».
- [x] CA3 · Dadas varias devoluciones de una venta, cuando se suman, entonces nunca pasan de la cantidad vendida ni del dinero cobrado de cada pieza; devolver todo en partes regresa exactamente lo cobrado, al centavo. Pedir más de lo que queda se rechaza y se dice cuánto queda.
- [x] CA4 · Dada una pieza que regresa, cuando se registra, entonces el administrador indica si está buena o dañada: la buena suma a la existencia y su historial muestra «Cancelación» o «Devolución» con el folio de la venta; la dañada no cambia la existencia y queda anotada en la venta. En una devolución no se confirma sin elegirlo; en una cancelación todas empiezan como buenas y se puede cambiar. Funciona también con una pieza que ya no está a la venta, sin reactivarla. (amplía 004 CA8)
- [x] CA5 · Dada cualquier venta, también una pagada con tarjeta, cuando se cancela o se devuelve, entonces el dinero se regresa en efectivo y así queda anotado. Si se pagó con tarjeta, la pantalla lo dice y avisa que no se haga el reembolso en la terminal.
- [x] CA6 · Dada una cancelación o devolución, cuando se confirma, entonces pide antes un motivo escrito de 3 a 200 caracteres; al terminar se ve el folio y cuánto dinero entregar en efectivo. Todo se guarda junto: si algo falla, no se guarda nada y lo escrito sigue en pantalla. Confirmar dos veces seguidas registra una sola.
- [x] CA7 · Dado un administrador en «Ventas», cuando elige un día, entonces ve lo cobrado, lo regresado y lo que queda, separado en efectivo y tarjeta. Lo regresado se resta del efectivo del día en que se regresó, no del día de la venta: las cuentas de un día pasado no cambian, y el efectivo que queda puede ser negativo. Las cancelaciones y devoluciones de ese día se ven aunque su venta sea de otro, y desde ellas se abre la venta. (amplía 008 CA9)
- [x] CA8 · Dado un empleado en «Ventas», cuando una venta suya de hoy se canceló o tuvo devoluciones, entonces lo ve en ella con lo que se regresó; no ve las acciones de cancelar o devolver ni las devoluciones de ventas ajenas o de otro día. (amplía 008 CA10)
- [x] CA9 · Dado un empleado o alguien sin sesión, cuando intenta cancelar o devolver, aunque sea sin pasar por la pantalla, entonces se rechaza, no se guarda nada y queda registrado. (abuso)
- [x] CA10 · Dada una cancelación o devolución guardada, cuando alguien intenta cambiarla, borrarla o deshacerla, entonces no es posible, tampoco sin pasar por la pantalla; la venta original conserva sus datos y su número de operación no se puede volver a usar. (abuso)
- [x] CA11 · Dada una cantidad o un motivo inválido (vacío, cero, negativo, con letras donde va un número o demasiado largo), cuando se envía, entonces se rechaza con un mensaje junto a su campo y se conserva lo escrito. (abuso)
- [x] CA13 · Dado un respaldo que se va a restaurar en la misma PC, cuando el administrador lo revisa, entonces el aviso de lo que se pierde nombra también las cancelaciones y devoluciones posteriores. Un respaldo de una versión anterior se puede restaurar. (amplía 008 CA15)

## Fuera de alcance
- Cambio de una pieza por otra en un solo paso: se registra una devolución y una venta nueva (decisión del usuario, 2026-12-29).
- Que el empleado pida o apruebe una devolución.
- Deshacer una cancelación o devolución: si fue un error, se registra una venta nueva.
- Corregir una venta guardada (precio, piezas o forma de pago): se cancela y se cobra otra vez.
- Reembolso a la tarjeta, automático (P12) o hecho a mano en la terminal, vales, saldo a favor y devolver dinero sin que regrese la pieza.
- Devolver piezas que no se vendieron con el programa, y devolver mercancía al proveedor.
- Comprobante impreso de la devolución: tercera parte, con la impresora.
- Valor de las piezas dañadas como pérdida, fondo y corte de caja: objetivo 4.

## Seguridad y privacidad
- Datos sensibles involucrados: ventas y dinero regresado (confidencial), según `docs/security.md`. Nunca datos de tarjeta (P17); el motivo avisa que no se escriban datos del cliente ni de su tarjeta.
- Quién puede hacer qué:
  - Sin sesión → nada.
  - Empleado → ver el estado de sus ventas de hoy.
  - Administrador → cancelar, devolver y ver todo lo regresado.
- Casos de abuso:
  - Como empleado, cobro en efectivo e intento cancelar la venta para quedarme el dinero → se rechaza y se registra (CA9).
  - Como usuario, intento devolver dos veces la misma pieza o más de lo vendido → se rechaza (CA3, CA6).
  - Como usuario, intento borrar una devolución para ocultar dinero que salió → no es posible (CA10).

## Cobertura de riesgos
| Corrección | Alcance | Criterios / motivo y destino |
|---|---|---|
| RS3.a — Matriz de permisos por rol usada por las guardas | dentro | CA9 |
| RS3.b — Tests de rechazo por operación sin sesión o sin permiso | dentro | CA9 |

## Auditoría
`audit.required: true`. Eventos obligatorios según `docs/observability.md` y la constitución (P15).
- [x] CA12 · Dada una cancelación o devolución, cuando se guarda, entonces queda en la bitácora quién, folio de la venta, motivo, dinero regresado, piezas con su cantidad y si estaban buenas o dañadas, y fecha. Si el evento no puede registrarse, tampoco se guarda lo demás. El administrador lo lee en «Bitácora» con textos comprensibles.

## Diseño
Debe sentirse como corregir una nota con cuidado: claro qué vuelve, cuánto dinero sale y por qué, sin
poder hacerlo por accidente. Sistema: [docs/design/system.md](../../design/system.md).

Diseño: [design.md](design.md).

Pantallas y qué debe lograr cada una:
- **Cancelar o devolver** (administrador): en cinco segundos, saber cuánto dinero se regresa y qué piezas vuelven.
- **Terminado** (administrador): cuánto entregar en efectivo, bien visible.
- **Ventas** (los dos roles, con distinto alcance): distinguir una venta cancelada o con devolución sin abrirla, y ver lo cobrado, lo regresado y lo que queda.

Qué debe diseñarse: cancelar; devolver una parte, con sus errores; el aviso de una venta
pagada con tarjeta; el resultado; y la lista y el detalle de «Ventas» con los estados nuevos. Recursos de
marca: colores del logo y tipografía del sistema, y monograma provisional «R».

## Criterios de diseño
Modo: operar · umbral 80 · mínimo por punto 3 · presupuesto 5 candidatos. Se miden a 1366 y 1920 px
**Devolver piezas** y **Ventas**.

| ID | Qué se mide | Objetivo | Sale de |
|---|---|---|---|
| K1 | Devolver: dinero a regresar y confirmar | visibles sin desplazarse con 5 piezas en la venta | CA1, CA2 |
| K2 | Devolver: cada pieza | vendido, lo que queda por devolver, cantidad y buena o dañada, visibles a la vez | CA2, CA3, CA4 |
| K3 | Devolver: que es en efectivo, y motivo | visibles sin desplazarse con 5 piezas | CA5, CA6 |
| K4 | Ventas: estado | se lee como texto, no solo por color, sin abrir la venta | CA7, CA8 |
| K5 | Ventas: dinero del día | cobrado, regresado y lo que queda, en efectivo y tarjeta, sin desplazarse | CA7 |
| K6 | Titulares | ≤ 2 líneas | criterios §4 |
| K7 | Estabilidad visual | CLS ≤ 0.1 | criterios §4 |
| K8 | Fuentes de marca | Atkinson Hyperlegible Next y Mono cargadas | P22 |
| K9 | Imágenes de muestra e indicaciones de teclas | 0 | criterios §7, P21 |

Puertas: las de `design-spec/references/criterios.md` §2. Rúbrica: pesos por defecto.

A las tareas (no se miden en un boceto estático): rechazo sin permiso (CA9) · registros que no cambian
(CA10) · errores junto a su campo (CA11) · textos de la bitácora (CA12) · aviso al restaurar (CA13).

## Requisitos no funcionales
- Con 5,000 productos, 100,000 movimientos, 50,000 ventas y 5,000 devoluciones: abrir las ventas de un día tarda < 300 ms, y guardar una devolución de 20 piezas < 500 ms, en el 95 % de los casos, en la PC de desarrollo.
- Accesibilidad: WCAG 2.2 AA; cancelar y devolver se completan solo con teclado y también solo con ratón, sin atajos propios ni indicaciones de teclas (P21). El dinero a regresar y los avisos se anuncian al lector de pantalla.
- Ninguna petición de red (P12). Importes exactos al centavo (P13).
- Actualizar conserva perfiles, catálogo, existencias, ventas, bitácora y respaldos, con respaldo previo (P7, P8).

## Preguntas abiertas
Ninguna.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-28 | brecha | ¿Quién cancela o recibe devoluciones? | Solo el administrador | usuario (spec 008) |
| 2026-12-29 | brecha | ¿La pieza devuelta vuelve a la existencia? | Se pregunta cada vez: buena sí, dañada no | usuario |
| 2026-12-29 | brecha | ¿Cómo se regresa el dinero de una venta con tarjeta? | ~~Se elige en cada caso~~ Siempre en efectivo, por ser lo más fácil; se anota lo regresado | usuario (al ver las pantallas) |
| 2026-12-29 | brecha | ¿Hasta cuándo se cancela o devuelve? | Sin límite; quedan fecha y motivo | usuario |
| 2026-12-29 | brecha | ¿Cómo se registra un cambio de pieza? | Devolución y venta nueva | usuario |
| 2026-12-29 | implícita | ¿Se modifica la venta original? | No: se añade un registro aparte | `docs/constitution.md` P15 |
| 2026-12-29 | implícita | ¿Cómo sube la existencia? | Con un movimiento de cancelación o devolución | `docs/constitution.md` P14 |
| 2026-12-29 | supuesto | ¿En qué día cuenta el dinero regresado? | En el que se regresó, para que cuadre la caja de ese día | /specify |
| 2026-12-29 | supuesto | Motivo | Escrito y obligatorio | /specify, por `docs/observability.md` |
| 2026-12-29 | supuesto | Tamaño: 13 criterios | Se mantiene junta: cancelar es devolver todo y comparte pantalla y cuentas | /specify |
| 2026-12-29 | diseño | Pantallas de la 009 | Candidato c1, ver [design.md](design.md) | usuario |

## Notas para /plan
- Registros aparte, solo anexados, ligados a la venta y a sus renglones; un mismo mecanismo para cancelar y devolver.
- Redondeo de una devolución parcial: la última se lleva lo que falta para el importe exacto del renglón (CA3), en `money.ts`.
- Conservar el costo del renglón vendido: el objetivo 4 restará de la ganancia lo devuelto.
- La 0005 aún no se ha liberado, pero ya está integrada: usar una migración nueva.
- `stock_movements_sale_check` solo admite `venta` con `sale_id`: revisar cómo se relacionan los movimientos nuevos.
- Restaurar valida la estructura exacta de cada versión (spec 005): añadir la nueva.
- Registrar los canales nuevos en la matriz de permisos y en `access.test.ts` (RS3).

## Historial
| Fecha | Cambio | Motivo |
|---|---|---|
| 2026-12-29 | Creación | /specify |
| 2026-12-29 | Aprobada (status: approved) | usuario |
| 2026-12-29 | CA5, CA6, CA7 y CA12: el dinero siempre se regresa en efectivo | usuario, al aprobar las pantallas |
| 2026-12-29 | Implementada (status: implemented) | /implement |
| 2026-12-30 | Liberada en v0.9.0 | /release |
