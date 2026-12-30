---
id: 010
slug: gastos-ganancias
status: implemented
created: 2026-12-30
extends: [002, 004, 005]
---

# 010 · Gastos y ganancias

## Problema
El programa ya sabe cuánto se vende, pero no cuánto cuesta tener abierto el taller ni cuánto queda. El dueño
apunta la renta, la luz y las compras aparte, y no puede contestar cuánto entró, cuánto perdió y cuánto ganó en
la semana o en el mes. Es la primera de dos partes del objetivo 4; los pagos semanales a empleados son la segunda.

## Historias de usuario
- Como administrador, quiero anotar cada gasto del taller para no perderlo en papeles.
- Como administrador, quiero anotar lo que se cobra por mano de obra y servicios para que las cuentas sean de todo el taller.
- Como administrador, quiero corregir o quitar un gasto mal anotado sin que se pierda qué decía.
- Como administrador, quiero ver cuánto entró, cuánto costó, cuánto se gastó y cuánto quedó en un periodo.
- Como administrador, quiero saber cuánto dinero se fue en piezas dañadas, perdidas o usadas en el taller.

## Criterios de aceptación
- [x] CA1 · Dado un administrador, cuando anota un gasto con fecha, tipo, concepto, importe y cómo se pagó (efectivo, tarjeta o transferencia), entonces queda en la lista de su fecha y en las cuentas de su periodo. La fecha empieza en hoy, puede ser anterior y no puede ser futura. Confirmar dos veces seguidas anota uno solo.
- [x] CA2 · Dado un administrador, cuando elige un periodo (hoy, esta semana, este mes o entre dos fechas), entonces ve los gastos de ese periodo, del más reciente al más antiguo, con su total y el total de cada tipo. Sin gastos dice «No hay gastos en estas fechas».
- [x] CA3 · Dado un gasto anotado, cuando el administrador lo corrige, entonces la lista y las cuentas usan lo nuevo; cuando lo quita, pide un motivo de 3 a 200 caracteres, el gasto deja de contar y sigue visible como «Quitado» con su motivo. Un gasto quitado no se puede corregir ni recuperar: se anota otra vez.
- [x] CA4 · Dado un periodo, cuando el administrador abre las cuentas, entonces ve en este orden: lo cobrado en ventas, los otros ingresos, lo regresado, el costo de las piezas vendidas, las piezas perdidas, los gastos y **lo que quedó**, exacto al centavo e igual a lo cobrado más los otros ingresos menos todo lo demás. Si quedó menos que cero, lo dice con palabras («Se perdió») además del número. Dice que no incluye sueldos.
- [x] CA5 · Dadas ventas con cancelaciones o devoluciones, cuando se calculan las cuentas, entonces el dinero regresado cuenta en la fecha en que se regresó, igual que en «Ventas»; el costo de una pieza que volvió buena se descuenta del costo ese mismo día, y el de una dañada pasa a piezas perdidas. Lo cobrado y lo regresado coinciden con «Ventas» en las mismas fechas. (no cambia 009 CA7)
- [x] CA6 · Dadas piezas que salieron por merma o por uso del taller, cuando se calculan las cuentas, entonces su costo al momento de salir cuenta como piezas perdidas en esa fecha, y se ve aparte cuánto fue por dañadas en devolución, por merma y por uso. (amplía 004)
- [x] CA7 · Dadas ventas o salidas de piezas «Sin costo», cuando se ven las cuentas de ese periodo, entonces un aviso dice cuántas piezas no tenían costo y que lo que quedó puede ser menor, y permite ver cuáles son. Cambiar después el costo de una pieza no cambia las cuentas de lo ya vendido.
- [x] CA8 · Dado un empleado o alguien sin sesión, cuando intenta ver, anotar, corregir o quitar gastos, o ver las cuentas, aunque sea sin pasar por la pantalla, entonces se rechaza, no recibe ningún importe y queda registrado; el empleado no ve la sección. (abuso; amplía 002 CA12)
- [x] CA9 · Dado un importe, fecha, concepto o motivo inválido (vacío, cero, negativo, con más de dos decimales, mayor a $999,999.99, fecha futura, periodo al revés, texto demasiado largo o con el número de una tarjeta), cuando se envía, entonces se rechaza con un mensaje junto a su campo, se conserva lo escrito y no se guarda nada. (abuso)
- [x] CA10 · Dado un gasto, cuando alguien intenta cambiarlo o quitarlo sin que quede registro, entonces no es posible, tampoco sin pasar por la pantalla. (abuso)
- [x] CA13 · Dado un administrador, cuando anota otro ingreso (mano de obra, servicio u otro) con fecha, concepto, importe y cómo se cobró, entonces suma en las cuentas de su periodo, aparte de las ventas de piezas, y se corrige, se quita, se valida y se registra igual que un gasto (CA1, CA3, CA9–CA11).
- [x] CA12 · Dado un respaldo que se va a restaurar en la misma PC, cuando el administrador lo revisa, entonces el aviso de lo que se pierde nombra también los gastos e ingresos posteriores. Un respaldo de una versión anterior se puede restaurar. (amplía 005 CA7)

## Fuera de alcance
- Pagos semanales a empleados: segunda parte del objetivo 4. Mientras no exista, las cuentas dicen que no incluyen sueldos.
- Corte de caja, fondo de caja y retiros del dueño.
- Gastos que se repiten solos, recordatorios de pago y presupuestos.
- Proveedores, cuentas por pagar y compras a crédito.
- Foto o archivo del recibo.
- Facturación, desglose de IVA e informes para el contador.
- Exportar o imprimir las cuentas.
- Gráficas y comparación automática con otros periodos.
- Ganancia por pieza, categoría o empleado.
- Tipos de gasto que el administrador agregue o cambie.
- Órdenes de trabajo, servicios con precio fijo o cobros ligados a un cliente.
- Restar los gastos en efectivo de lo que muestra «Ventas».

## Seguridad y privacidad
- Datos sensibles involucrados: gastos y ganancias (confidencial), según `docs/security.md`. Los importes, conceptos y motivos no llegan al registro técnico del programa (P16).
- Quién puede hacer qué:
  - Sin sesión → nada.
  - Empleado → nada de esta sección. Sigue viendo precio y costo de cada pieza (riesgo aceptado en la 003).
  - Administrador → todo.
- Casos de abuso:
  - Como empleado, intento ver cuánto gana el negocio → se rechaza y se registra (CA8).
  - Como administrador, inflo o quito un gasto para ocultar dinero → queda quién, cuándo, qué decía antes y por qué (CA10, CA11).
  - Como usuario con prisa, escribo el número de una tarjeta en el concepto → se rechaza y no se guarda (CA9).

## Cobertura de riesgos
| Corrección | Alcance | Criterios / motivo y destino |
|---|---|---|
| RS3.a — Matriz de permisos por rol usada por las guardas | dentro | CA8 |
| RS3.b — Tests de rechazo por operación sin sesión o sin permiso | dentro | CA8 |

## Auditoría
`audit.required: true`. Eventos obligatorios según `docs/observability.md` y la constitución (P15).
- [x] CA11 · Dado un gasto que se anota, corrige o quita, cuando se guarda, entonces queda en la bitácora quién, fecha, concepto, importe y, al corregir, cada dato con antes → después; al quitar, el motivo. Si el evento no puede registrarse, tampoco se guarda lo demás. El administrador lo lee en «Bitácora» con textos comprensibles.

## Diseño
Debe sentirse como la libreta del dueño ya sumada: primero cuánto quedó, y debajo de dónde sale, sin palabras de
contador. Sistema: [docs/design/system.md](../../design/system.md). Diseño: [design.md](design.md) (c3).

Pantallas y qué debe lograr cada una (solo administrador), dentro de una sola sección nueva, «Cuentas»:
- **Cuentas**: en cinco segundos, saber cuánto quedó en el periodo y qué se llevó más dinero.
- **Gastos e ingresos**: anotar uno con las manos ocupadas y encontrar los del periodo.
- **Corregir o quitar un gasto**: ver qué decía y no quitarlo por accidente.

Qué debe diseñarse: las cuentas con ganancia, con pérdida, vacías y con piezas sin costo; la lista de gastos con uno
quitado; anotar y corregir con sus errores; y la barra con la sección nueva. Recursos de marca: colores del logo y
tipografía del sistema, y monograma provisional «R».

## Criterios de diseño
Modo: operar · umbral 80 · mínimo por punto 3 · presupuesto 5 candidatos. Se miden a 1366 y 1920 px **Cuentas** y
**Gastos**, y además a 1266 px, el ancho de una pantalla de 1920 con la escala de Windows al 150 %.

| ID | Qué se mide | Objetivo | Sale de |
|---|---|---|---|
| K1 | Cuentas: lo que quedó y el periodo | visibles sin desplazarse | CA2, CA4 |
| K2 | Cuentas: cobrado, otros ingresos, regresado, costo, perdidas y gastos | visibles sin desplazarse y en ese orden | CA4 |
| K3 | Cuentas: pérdida y piezas sin costo | se leen como texto, no solo por color | CA4, CA7 |
| K4 | Gastos: anotar uno | todos sus campos y «Guardar», visibles sin desplazarse | CA1 |
| K5 | Gastos: total del periodo y tipos | visibles sin desplazarse con 5 gastos | CA2 |
| K6 | Navegación del administrador | todas las secciones, «Mi contraseña» y «Salir» caben en la barra desde 1024 px, el mínimo de la ventana | CA8 |
| K7 | Titulares | ≤ 2 líneas | criterios §4 |
| K8 | Estabilidad visual | CLS ≤ 0.1 | criterios §4 |
| K9 | Fuentes de marca | Atkinson Hyperlegible Next y Mono cargadas | P22 |
| K10 | Imágenes de muestra e indicaciones de teclas | 0 | criterios §7, P21 |

Puertas: las de `design-spec/references/criterios.md` §2. Rúbrica: pesos por defecto.

A las tareas (no se miden en un boceto estático): corregir y quitar (CA3) · cuentas con devoluciones, merma y uso (CA5,
CA6) · rechazo sin permiso (CA8) · errores junto a su campo (CA9) · cambios sin registro (CA10) · textos de la bitácora
(CA11) · aviso al restaurar (CA12).

## Requisitos no funcionales
- Con 50,000 ventas, 5,000 devoluciones, 100,000 movimientos y 10,000 gastos: abrir las cuentas de un mes tarda < 500 ms, y las de un año < 1.5 s, en el 95 % de los casos, en la PC de desarrollo.
- Accesibilidad: WCAG 2.2 AA; anotar, corregir y quitar se completan solo con teclado y también solo con ratón, sin atajos propios ni indicaciones de teclas (P21).
- Ninguna petición de red (P12). Importes exactos al centavo (P13).
- Actualizar desde v0.9.0 conserva todos los datos, con respaldo previo (P7, P8).

## Preguntas abiertas
Ninguna.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-30 | brecha | ¿Comprar piezas para vender se anota como gasto? | No: su costo se descuenta al venderlas. La pantalla de anotar lo aclara | usuario (aceptó lo propuesto: «tu implemente bb, sigue») |
| 2026-12-30 | brecha | ¿Se registran mano de obra y servicios? | Sí, como «otros ingresos» (CA13) | usuario (igual) |
| 2026-12-30 | brecha | ¿Un gasto pagado en efectivo se resta del efectivo de «Ventas»? | No por ahora; queda cómo se pagó y el corte de caja va aparte | usuario (igual) |
| 2026-12-30 | cierre | Aprobación de la spec | El usuario vio el resumen y pidió implementar sin esperar; las pantallas se le muestran al volver, antes de integrar | usuario («tu implemente bb, sigue») |
| 2026-12-30 | diseño | Pantallas de «Cuentas» | Candidato c3; falta la revisión del usuario | [design.md](design.md) |
| 2026-12-30 | implícita | ¿Quién ve gastos y ganancias? | Solo el administrador | `docs/security.md` → Clasificación de datos |
| 2026-12-30 | implícita | ¿Se puede corregir un gasto? | Sí, con antes → después en la bitácora | `docs/observability.md` → Registro de auditoría |
| 2026-12-30 | implícita | ¿Con qué costo se calcula lo vendido? | El que tenía la pieza al venderla | `docs/specs/008-venta-mostrador/spec.md` → Notas para /plan |
| 2026-12-30 | implícita | ¿En qué día cuenta lo regresado? | En el que se regresó | `docs/specs/009-cancelaciones-devoluciones/spec.md` CA7 |
| 2026-12-30 | supuesto | División del objetivo 4 | Gastos y ganancias primero; nómina después | /specify, propuesta que el usuario aceptó («dale, empieza») |
| 2026-12-30 | supuesto | Tipos de gasto | Lista fija: Renta, Luz, agua y teléfono, Herramienta y equipo, Transporte y envíos, Comisiones de la terminal, Reparaciones del local, Impuestos y trámites, Otro | /specify |
| 2026-12-30 | supuesto | Semana | De lunes a domingo | /specify |
| 2026-12-30 | supuesto | ¿Qué cuenta como pieza perdida? | Dañadas en devolución, merma y uso del taller; las diferencias de un conteo y los ajustes «otro» no cuentan, porque pueden ser errores de captura | /specify |
| 2026-12-30 | supuesto | Merma y uso anteriores a esta versión | No guardaban su costo: cuentan como piezas «Sin costo» | /specify |
| 2026-12-30 | supuesto | Comisión de la terminal | Se anota a mano como gasto; el programa no la calcula | /specify |
| 2026-12-30 | supuesto | Largo del concepto | De 3 a 100 caracteres | /specify |
| 2026-12-30 | supuesto | Tamaño: 13 criterios | Se mantiene junta: anotar gastos sin ver cuánto queda no resuelve el problema | /specify |

## Notas para /plan
- `sale_lines.cost_cents` ya guarda el costo por unidad de lo vendido; los movimientos de merma y uso no llevan costo: hay que guardarlo al salir.
- Redondeo del costo por cantidad (litros y metros) en `money.ts`, igual que el importe de un renglón.
- Las sumas de un periodo salen de los registros; no se guardan totales.
- Gastos con historial: decidir entre versiones solo anexadas o una fila editable con su evento en la misma transacción.
- La barra a 1024 px ya no cabe con seis secciones y «Salir» queda cortado (deuda del roadmap): con la séptima se resuelve aquí.
- Restaurar valida la estructura exacta de cada versión (spec 005): añadir la nueva.
- Registrar los canales nuevos en la matriz de permisos y en `access.test.ts` (RS3).

## Historial
| Fecha | Cambio | Motivo |
|---|---|---|
| 2026-12-30 | Creación | /specify |
| 2026-12-30 | Otros ingresos (CA13) y cierre de las tres preguntas | usuario |
