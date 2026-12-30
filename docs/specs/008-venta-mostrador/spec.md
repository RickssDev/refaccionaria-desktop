---
id: 008
slug: venta-mostrador
status: released
released: v0.9.0 (2026-12-30)
created: 2026-12-28
extends: [003, 004, 005]
---

# 008 · Venta de mostrador

## Problema
El programa sabe qué pieza le queda a cada moto y cuánto hay, pero no permite venderla: la venta se
apunta en papel y la existencia deja de coincidir con el anaquel hasta que alguien la ajusta a mano.
Tampoco se sabe cuánto entró en efectivo y cuánto con tarjeta. Esta es la primera de tres partes del
objetivo 3: vender y cobrar. Atiende RD3 parcialmente: no imprime. Cancelar y devolver, y la nota impresa, son las dos siguientes.

## Historias de usuario
- Como empleado o administrador, quiero juntar en una nota las piezas que pide el cliente para decirle cuánto es.
- Como empleado o administrador, quiero cobrar en efectivo y ver el cambio para no equivocarme al darlo.
- Como empleado o administrador, quiero registrar el cobro con la terminal para poder encontrarlo después.
- Como administrador, quiero hacer un descuento en una venta sin cambiar el precio del catálogo.
- Como administrador, quiero ver las ventas de cada día y cuánto se cobró de cada forma para cuadrar la caja.

## Criterios de aceptación
- [x] CA1 · Dado un usuario con sesión, cuando abre «Mostrador», entonces busca piezas igual que en el catálogo (código, número de parte, nombre, medida y moto), ve precio y existencia de cada una, y la agrega a la nota; también puede agregarla desde el catálogo o la ficha. Agregar otra vez la misma pieza suma a su renglón en lugar de repetirlo. (amplía 003 CA1 y CA4)
- [x] CA2 · Dada una nota con piezas, cuando el usuario cambia una cantidad o quita un renglón, entonces ve al momento el importe de cada renglón y el total, exactos al centavo; las piezas por litro o metro admiten hasta tres decimales y su importe se redondea al centavo más cercano (medio centavo hacia arriba). Una nota vacía no se puede cobrar.
- [x] CA3 · Dada una pieza agotada, «Sin contar», inactiva o con menos existencia que la pedida, cuando se intenta agregar o cobrar, entonces no se vende, el aviso dice cuál es y cuánto hay, y el resto de la nota se conserva. La existencia nunca queda negativa. «Sin contar» explica que el administrador debe registrar antes un conteo.
- [x] CA4 · Dada una nota, cuando se cobra en efectivo, entonces el usuario escribe con cuánto paga el cliente y ve el cambio antes de confirmar; con menos que el total no se puede cobrar y se indica cuánto falta.
- [x] CA5 · Dada una nota, cuando se cobra con tarjeta, entonces el programa muestra el total que hay que teclear en la terminal y pide el número de operación, obligatorio, de 6 a 12 cifras. Un número ya usado en otra venta se rechaza y se indica el folio de esa venta.
- [x] CA6 · Dado un cobro confirmado, cuando se guarda, entonces la venta recibe un folio consecutivo que no se repite, la existencia de cada pieza baja exactamente lo vendido, el historial de la pieza muestra «Venta» con su folio, y se ve el folio, el total y el cambio, con una acción para empezar otra nota. Todo se guarda junto: si algo falla, no se guarda nada, no se gasta el folio y la nota sigue en pantalla. Confirmar dos veces seguidas registra una sola venta. (amplía 004 CA8)
- [x] CA7 · Dado un administrador, cuando cambia el precio de un renglón solo para esa venta, entonces ve el precio del catálogo junto al nuevo y el total cambia; el catálogo no se modifica. Si queda por debajo del costo, se avisa y se puede cobrar.
- [x] CA8 · Dada una nota sin cobrar, cuando el usuario va a otra sección y vuelve, entonces la nota sigue igual; al salir de la sesión o cerrar el programa con una nota sin cobrar se pide confirmación, y si acepta, se descarta. Si el precio de una pieza cambió desde que se agregó, se avisa antes de cobrar y se usa el nuevo, salvo el que fijó el administrador para esa venta.
- [x] CA9 · Dado un administrador, cuando abre «Ventas», entonces ve las del día elegido (hoy, al entrar), de la más reciente a la más antigua: folio, hora, quién vendió, forma de pago y total, con lo cobrado en efectivo, lo cobrado con tarjeta y la suma; puede buscar por folio o número de operación y abrir una venta para ver sus piezas, cantidades, precios cobrados y descuentos. Sin ventas dice «No hay ventas este día».
- [x] CA10 · Dado un empleado, cuando abre «Ventas», entonces ve solo las que él hizo hoy, con sus totales; no puede ver las de otra persona ni las de otro día, aunque lo intente sin pasar por la pantalla. (abuso)
- [x] CA11 · Dado un empleado, cuando intenta cobrar a un precio distinto del catálogo, aunque sea sin pasar por la pantalla, entonces se rechaza sin guardar nada y queda registrado; no ve la acción de cambiar el precio. Sin sesión no se puede vender ni ver ventas. (abuso)
- [x] CA12 · Dada una venta guardada, cuando alguien intenta cambiarla o borrarla, entonces no es posible, tampoco sin pasar por la pantalla. Los datos de una venta no cambian aunque después cambien el nombre, el precio o el costo de la pieza, o el nombre de quien vendió. (abuso)
- [x] CA13 · Dada una cantidad, un importe o un número de operación inválido (vacío, negativo, con letras, demasiado grande o del largo de una tarjeta), cuando se envía, entonces se rechaza con un mensaje junto a su campo, se conserva lo escrito, y el valor rechazado no se guarda en ningún registro. (abuso)
- [x] CA15 · Dado un respaldo que se va a restaurar, cuando el administrador lo revisa antes de aceptar, entonces ve también cuántas ventas hay hoy y cuántas quedarán. Al restaurar en la misma PC, las ventas siguientes no repiten un folio ya usado, aunque su venta ya no esté; ese salto en los folios es normal. (amplía 005 CA7)

## Fuera de alcance
- Cancelar una venta y recibir devoluciones: siguiente parte del objetivo 3 (solo el administrador; decisión del usuario, 2026-12-28).
- Imprimir la nota o guardarla en PDF: tercera parte, cuando se sepa la impresora.
- Mano de obra y servicios del taller en la nota: aquí solo se venden piezas del catálogo.
- Pagar una venta con efectivo y tarjeta a la vez, ventas a crédito, apartados, anticipos y cotizaciones.
- Descuento por porcentaje o a toda la nota, promociones y precios de mayoreo.
- Datos del cliente en la venta, facturación y desglose de IVA.
- Fondo de caja, corte de caja, retiros y ganancias: objetivo 4.
- Varias notas abiertas a la vez, y conservar una nota sin cobrar al cerrar el programa.
- Conexión con la terminal (P12) y lector de código de barras.
- Vender sin existencia registrada.

## Seguridad y privacidad
- Datos sensibles involucrados: ventas (confidencial) y número de operación de la terminal (interno), según `docs/security.md`. Nunca datos de tarjeta (P17) ni del cliente.
- Quién puede hacer qué:
  - Sin sesión → nada.
  - Empleado → vender al precio del catálogo y ver sus ventas de hoy.
  - Administrador → lo anterior, cambiar el precio en una venta y ver todas las ventas.
- Casos de abuso:
  - Como empleado, cobro el precio completo e intento registrar uno menor para quedarme la diferencia → se rechaza y se registra (CA11).
  - Como empleado, intento ver cuánto vendió otra persona o el negocio → se rechaza y se registra (CA10).
  - Como usuario, intento borrar o reescribir una venta para ocultar dinero → no es posible (CA12).
  - Como usuario con prisa, escribo el número de una tarjeta como número de operación → se rechaza y no se guarda (CA13).

## Cobertura de riesgos
| Corrección | Alcance | Criterios / motivo y destino |
|---|---|---|
| RS3.a — Matriz de permisos por rol usada por las guardas | dentro | CA10, CA11 |
| RS3.b — Tests de rechazo por operación sin sesión o sin permiso | dentro | CA10, CA11 |
| RD3.a — Confirmar el modelo de impresora | fuera | esta parte no imprime → tercera parte del objetivo 3 |
| RD3.b — Venta guardada aunque falle la impresora, reimpresión o PDF | fuera | esta parte no imprime → tercera parte del objetivo 3 |

## Auditoría
`audit.required: true`. Eventos obligatorios según `docs/observability.md` y la constitución (P15).
- [x] CA14 · Dada una venta, cuando se guarda, entonces queda en la bitácora quién, folio, total, forma de pago, número de operación si lo hubo y fecha; si hubo un precio distinto, también la pieza y su precio del catálogo → cobrado. Si el evento no puede registrarse, la venta tampoco se guarda. El administrador los lee en «Bitácora» con textos comprensibles.

## Diseño
Debe sentirse como llenar una nota de remisión con el cliente enfrente: se busca, se agrega y se dice
el total, sin perder de vista la nota. Sistema: [docs/design/system.md](../../design/system.md).

Diseño: [design.md](design.md).

Pantallas y qué debe lograr cada una:
- **Mostrador** (los dos roles): en cinco segundos, saber qué lleva la nota y cuánto es; buscar la siguiente pieza sin salir de ella.
- **Cobro** (los dos roles): elegir efectivo o tarjeta, leer el total y el cambio desde lejos y confirmar.
- **Venta terminada** (los dos roles): folio y cambio bien visibles, y empezar otra nota.
- **Ventas** (los dos roles, con distinto alcance): cuánto se cobró hoy y de qué forma, y encontrar una venta.

Qué debe diseñarse: la nota vacía, con piezas y con un problema de existencia; el cobro en efectivo y
con tarjeta con sus errores; la venta terminada; la lista de ventas y su detalle; y la navegación, porque
la barra del administrador no admite otra sección a 1366 px. Recursos de marca: colores del logo y
tipografía del sistema, y monograma provisional «R».

## Criterios de diseño
Modo: operar · umbral 80 · mínimo por punto 3 · presupuesto 5 candidatos. Se miden a 1366 y 1920 px el
**Mostrador** y el **Cobro**.

| ID | Qué se mide | Objetivo | Sale de |
|---|---|---|---|
| K1 | Mostrador: nota y búsqueda | campo de búsqueda, resultados con precio y existencia, y nota, visibles a la vez sin desplazarse | CA1 |
| K2 | Mostrador: total y «Cobrar» | visibles sin desplazarse con 8 renglones en la nota | CA2 |
| K3 | Mostrador: pieza sin existencia suficiente | se lee como texto cuál es y cuánto hay | CA3 |
| K4 | Cobro: acción principal | total, importe recibido o número de operación, y confirmar, visibles sin desplazarse | CA4, CA5 |
| K5 | Cobro: cambio | visible antes de confirmar | CA4 |
| K6 | Navegación del administrador | todas las secciones caben en la barra a 1366 px | CA1, CA9 |
| K7 | Titulares | ≤ 2 líneas | criterios §4 |
| K8 | Estabilidad visual | CLS ≤ 0.1 | criterios §4 |
| K9 | Fuentes de marca | Atkinson Hyperlegible Next y Mono cargadas | P22 |
| K10 | Imágenes de muestra e indicaciones de teclas | 0 | criterios §7, P21 |

Puertas: las de `design-spec/references/criterios.md` §2. Rúbrica: pesos por defecto.

A las tareas (no se miden en un boceto estático): folio, existencia y una sola venta (CA6) · precio del
administrador (CA7) · nota que se conserva (CA8) · ventas y su alcance (CA9, CA10) · acciones ocultas al
empleado (CA11) · ventas que no cambian (CA12) · errores junto a su campo (CA13) · textos de la bitácora (CA14).

## Requisitos no funcionales
- Con 5,000 productos, 100,000 movimientos y 50,000 ventas: buscar una pieza y abrir las ventas de un día tardan < 300 ms, y guardar una venta de 20 renglones < 500 ms, en el 95 % de los casos, en la PC de desarrollo.
- Accesibilidad: WCAG 2.2 AA; buscar, agregar y cobrar se completan solo con teclado y también solo con ratón, sin atajos propios ni indicaciones de teclas (P21). El total, el cambio y los avisos se anuncian al lector de pantalla.
- Ninguna petición de red (P12). Importes exactos al centavo (P13).
- Actualizar desde v0.7.0 conserva perfiles, catálogo, existencias, bitácora y respaldos, con respaldo previo (P7, P8); un respaldo de una versión anterior se puede restaurar.

## Preguntas abiertas
Ninguna.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-28 | brecha | ¿Cómo se divide el objetivo 3? | Vender y cobrar; luego cancelaciones y devoluciones; al final la nota impresa | usuario |
| 2026-12-28 | brecha | ¿Quién puede cobrar un precio distinto? | Solo el administrador | usuario |
| 2026-12-28 | brecha | ¿Quién cancela o recibe devoluciones? | Solo el administrador (siguiente parte) | usuario |
| 2026-12-28 | brecha | ¿Qué impresora hay? | Aún no se sabe; no detiene esta parte | usuario |
| 2026-12-28 | implícita | ¿Se puede vender sin existencia? | No: la existencia no queda negativa | `docs/constitution.md` P14 |
| 2026-12-28 | implícita | ¿Qué ve el empleado? | Sus ventas del día | `docs/security.md` → Clasificación de datos |
| 2026-12-28 | implícita | ¿Qué se guarda de un cobro con tarjeta? | Importe y número de operación | `docs/constitution.md` P17 |
| 2026-12-28 | implícita | ¿Cómo es el folio? | Consecutivo y legible, como «F-000124» | `docs/architecture.md` → Datos |
| 2026-12-28 | supuesto | Pieza «Sin contar» | No se vende hasta que el administrador registre un conteo | /specify, por P14 |
| 2026-12-28 | supuesto | Largo del número de operación | De 6 a 12 cifras; una tarjeta tiene 13 o más. Confirmar con un comprobante real de la terminal | /specify |
| 2026-12-28 | supuesto | IVA | El precio del catálogo es el que paga el cliente; no se desglosa | /specify |
| 2026-12-28 | supuesto | Forma del descuento | Precio nuevo por renglón, no porcentaje | /specify |
| 2026-12-28 | supuesto | Mano de obra | Fuera: solo piezas del catálogo | /specify |
| 2026-12-29 | diseño | Pantallas de la 008 | Candidato c1, ver [design.md](design.md); al entrar se abre «Mostrador» | usuario |
| 2026-12-29 | brecha | Restaurar un respaldo viejo borra las ventas posteriores | La pantalla «Restaurar» dice cuántas ventas hay y cuántas quedarán (CA15) | usuario |
| 2026-12-29 | supuesto | Folios después de restaurar | No se repiten: la bitácora conserva las ventas que el respaldo no trae | /plan, por CA6 |
| 2026-12-28 | brecha | La spec queda con 15 criterios | Se mantiene junta: «Ventas» es la única forma de consultar lo cobrado | usuario (al aprobar) |

## Notas para /plan
- `stock_movements.kind` no tiene CHECK para admitir `venta`; relacionar el movimiento con la venta.
- Guardar en cada renglón nombre, código, unidad, precio de catálogo, precio cobrado y costo de ese momento (el costo servirá para las ganancias del objetivo 4).
- Dejar lugar para cancelaciones y devoluciones sin modificar la venta: registros aparte, solo anexados.
- Restaurar valida la estructura exacta de cada versión (spec 005): añadir la nueva.
- El importe de cantidad en milésimas por precio en centavos se calcula y redondea en `money.ts` (P13).
- Registrar los canales nuevos en la matriz de permisos y en `access.test.ts` (RS3).

## Historial
| Fecha | Cambio | Motivo |
|---|---|---|
| 2026-12-28 | Creación | /specify |
| 2026-12-28 | Aprobada (status: approved) | usuario |
| 2026-12-29 | CA15 añadido: ventas al restaurar | usuario, durante /plan |
| 2026-12-30 | Liberada en v0.9.0 | /release |
| 2026-12-30 | Comportamiento modificado por 009 en v0.9.0: «Ventas» muestra lo regresado y lo que queda (CA9, CA10, CA15) | /release |
