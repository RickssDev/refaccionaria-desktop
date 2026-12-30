---
id: 004
slug: existencias
status: released
released: v0.4.0 (2026-12-23)
created: 2026-12-22
extends: [003]
---

# 004 · Existencias

## Problema
El catálogo dice qué pieza le queda a una moto, cuánto cuesta y dónde está, pero no si hay: quien
atiende tiene que ir al anaquel a comprobarlo, y el dueño no sabe cuánto tiene, qué falta surtir ni
por qué falta una pieza. Sin existencias confiables tampoco puede existir la venta de mostrador
(objetivo 3), que descuenta de ellas. Esta spec registra cada entrada y cada ajuste, y de ahí
calcula cuánto hay.

## Historias de usuario
- Como empleado o administrador, quiero ver cuánto hay de cada pieza mientras busco para responderle al cliente sin ir al anaquel.
- Como administrador, quiero registrar la mercancía que llega y lo que costó para que la existencia y el costo estén al día.
- Como administrador, quiero corregir la existencia con un motivo cuando cuento, se daña o se usa una pieza para que el sistema coincida con el anaquel.
- Como administrador, quiero ver qué se está acabando para surtirlo a tiempo.
- Como administrador, quiero ver todos los movimientos de una pieza y quién los hizo para saber por qué falta o sobra.

## Criterios de aceptación
- [x] CA1 · Dado un usuario con sesión, cuando ve el catálogo o la ficha de un producto, entonces ve su existencia con su unidad («12 piezas», «3.5 litros»), «Agotado» si es cero o «Sin contar» si nunca ha tenido un movimiento; un producto por litro o metro muestra su precio como precio por esa unidad («$95.00 por litro»). (amplía 003 CA1 y CA4)
- [x] CA2 · Dado un administrador, cuando da de alta o edita un producto, entonces elige si se cuenta por pieza (lo propuesto), litro o metro, y puede escribir una existencia mínima; al duplicar se copian la unidad y el mínimo, nunca la existencia. La unidad no se puede cambiar cuando el producto ya tiene movimientos: se indica el motivo. (amplía 003 CA5 y CA6)
- [x] CA3 · Dado un producto activo, cuando el administrador registra una entrada con su cantidad y, si quiere, el costo por unidad y una nota, entonces la existencia sube exactamente esa cantidad, se ve la existencia nueva y el movimiento aparece en el historial; se puede hacer desde el catálogo o la ficha y al terminar se vuelve al mismo lugar para seguir con otra pieza.
- [x] CA4 · Dada una entrada con costo, cuando se guarda, entonces ese pasa a ser el costo del producto y el movimiento conserva el suyo; sin costo, el del producto no cambia. Si el costo escrito queda por encima del precio, se avisa y se puede guardar.
- [x] CA5 · Dado un producto activo, cuando el administrador registra un ajuste, entonces elige un motivo: «Conteo», donde escribe cuánto hay en realidad y el programa calcula la diferencia, o «Merma o daño», «Uso en el taller» u «Otro», donde escribe cuánto sale; «Otro» exige una nota. Antes de guardar se ve la existencia actual y cómo quedará. Un conteo igual a la existencia también queda registrado, y es la forma de cargar la existencia inicial.
- [x] CA6 · Dado un administrador, cuando escribe una cantidad inválida (vacía, negativa, cero salvo en un conteo, con fracción en un producto por pieza, de más de tres decimales, mayor a 99,999 o una salida mayor que la existencia), entonces no se guarda nada, el error aparece junto a su campo y lo escrito se conserva; la existencia nunca queda negativa. Las cantidades se guardan, suman y muestran exactas.
- [x] CA7 · Dado un movimiento guardado, cuando alguien intenta cambiarlo, borrarlo o modificar la existencia sin un movimiento, entonces no es posible, tampoco sin pasar por la pantalla: un error se corrige con otro ajuste. Confirmar dos veces seguidas registra un solo movimiento. (abuso)
- [x] CA8 · Dado un producto, cuando el administrador abre su historial, entonces ve sus movimientos del más reciente al más antiguo, en grupos de 50 con forma de ver más: fecha y hora, tipo o motivo, cantidad con signo, existencia antes → después, costo si lo hubo, nota y quién lo hizo. La suma de los movimientos siempre es igual a la existencia mostrada. Sin movimientos dice «Aún no hay movimientos».
- [x] CA9 · Dado el catálogo, cuando un usuario elige «Por surtir», entonces ve solo los productos activos agotados o con existencia igual o menor que su mínimo; el filtro se combina con la búsqueda, la moto y la categoría, y se quita con teclado. En la lista normal esos productos se distinguen con texto, no solo con color. Un producto «Sin contar» no aparece en «Por surtir».
- [x] CA10 · Dado un producto con existencia, cuando el administrador lo desactiva, entonces la confirmación dice cuánto queda; si acepta, la existencia y el historial se conservan y vuelven al reactivarlo. Un producto inactivo no admite entradas ni ajustes. (amplía 003 CA11)
- [x] CA11 · Dado un empleado o alguien sin sesión, cuando intenta registrar una entrada o un ajuste, ver el historial de movimientos o cambiar la unidad o el mínimo, aunque sea sin pasar por la pantalla, entonces se rechaza sin hacer cambios y queda registrado; el empleado no ve esas acciones. (abuso)

## Fuera de alcance
- Descontar existencias al vender, cancelar o devolver: objetivo 3.
- Entradas con varias piezas a la vez, proveedores y relación con la nota de compra (decisión del usuario, 2026-12-22: una pieza a la vez).
- Costo promedio y valor total del inventario: el costo es el último registrado; los reportes son del objetivo 4.
- Registrar la compra como gasto: objetivo 4.
- Que el empleado registre entradas (decisión del usuario, 2026-12-22).
- Unidades distintas de pieza, litro y metro, y conversiones entre ellas («1 caja = 12 piezas»).
- Existencias por ubicación, lote o caducidad, y apartados.
- Existencia negativa: P14 la permite por ajuste explícito, pero esta spec no la necesita.
- Avisos emergentes, sonidos o correos de existencia baja; pedidos automáticos.
- Importar existencias desde Excel o CSV, y lector de código de barras.
- Barras de nivel, semáforos y gráficas de existencias.

## Seguridad y privacidad
- Datos sensibles involucrados: ninguno personal. Existencias, movimientos y costos son datos internos (`docs/security.md` → Clasificación de datos).
- Quién puede hacer qué:
  - Sin sesión → nada.
  - Empleado → ver existencias y «Por surtir».
  - Administrador → lo anterior más registrar entradas y ajustes, ver el historial y fijar unidad y mínimo.
- Casos de abuso:
  - Como empleado, me llevo una pieza e intento bajar la existencia para que no se note → se rechaza y se registra (CA11).
  - Como administrador, intento borrar o reescribir un movimiento para ocultar un faltante → no es posible; solo cabe otro ajuste, con mi nombre y motivo (CA7).
  - Como usuario malintencionado, envío cantidades negativas, enormes o texto con instrucciones en la nota → se rechaza o se trata como texto (CA6, CA12).
- [x] CA12 · Dado un texto con comillas, instrucciones de base de datos o marcado en la nota, o una nota de más de 200 caracteres, cuando se envía, entonces se guarda y se muestra como texto literal o se rechaza con un mensaje claro; nunca altera otros datos ni muestra un error interno. (abuso)

## Cobertura de riesgos
RS3 ya está mitigado (v0.2.0); `docs/security.md` pide que cada spec con operaciones nuevas lo mantenga.

| Corrección | Alcance | Criterios / motivo y destino |
|---|---|---|
| RS3.a — Matriz de permisos por rol usada por las guardas | dentro | CA11 |
| RS3.b — Tests de rechazo por operación sin sesión o sin permiso | dentro | CA11 |

## Auditoría
`audit.required: true`. Eventos obligatorios según `docs/observability.md` y la constitución (P15).
- [x] CA13 · Dada una entrada o un ajuste, cuando se guarda, entonces queda en la bitácora quién, qué producto, cantidad, motivo, existencia antes → después y cuándo; si además cambió el costo, también su antes → después. Un cambio de unidad o de mínimo queda como edición del producto. Si el evento no puede registrarse, el movimiento tampoco se guarda. El administrador los lee en «Bitácora» con textos comprensibles.

## Diseño
Debe sentirse como la libreta del almacén: se lee de un vistazo cuánto hay y se anota un movimiento
en segundos, de pie y con la mercancía en la mano. Sistema: [docs/design/system.md](../../design/system.md).
Diseño: [design.md](design.md).

Pantallas y qué debe lograr cada una:
- **Catálogo** (los dos roles): en cinco segundos, saber si hay de esa pieza y cuánto, sin perder lo que ya se lee (código, medida, compatibilidad, anaquel y precio). «Por surtir» es un filtro más.
- **Entrada y ajuste** (admin): escribir la cantidad, ver cómo quedará la existencia y guardar, sin ratón.
- **Ficha con historial** (admin): entender por qué hay lo que hay.
- **Alta y edición de producto** (admin): unidad y mínimo dentro de la captura actual.

Qué debe diseñarse: el renglón del catálogo con existencia (normal, por surtir, agotado, sin
contar), la captura de entrada y de ajuste con sus errores, y el historial con y sin movimientos, a
1366 y 1920 px. Recursos de marca: monograma provisional «R», paleta y tipografía del sistema; no
hay logo ni fotos.

## Criterios de diseño
Modo: operar · umbral 80 · mínimo por punto 3 · presupuesto 5 candidatos. Se miden a 1366 y
1920 px el **Catálogo con existencias** y la **captura de un movimiento**.

| ID | Qué se mide | Objetivo | Sale de |
|---|---|---|---|
| K1 | Catálogo: existencia en el renglón | existencia con unidad, código, medida, compatibilidad, ubicación y precio de un producto, visibles sin desplazarse | CA1 |
| K2 | Catálogo: estados | «Agotado», «Sin contar» y por surtir se leen como texto | CA1, CA9 |
| K3 | Catálogo: «Por surtir» | el filtro y su atajo, visibles sin desplazarse | CA9 |
| K4 | Movimiento: acción principal | cantidad, «Guardar» y su atajo, visibles sin desplazarse | CA3, CA5 |
| K5 | Movimiento: resultado | existencia actual y cómo quedará, visibles antes de guardar | CA5 |
| K6 | Titulares | ≤ 2 líneas | criterios §4 |
| K7 | Estabilidad visual | CLS ≤ 0.1 | criterios §4 |
| K8 | Fuentes de marca | Atkinson Hyperlegible Next y Mono cargadas | P22 |
| K9 | Imágenes de muestra | 0 | criterios §7 |

Puertas: las de `design-spec/references/criterios.md` §2 (contraste 4.5:1, foco visible, solo
colores del sistema, un `h1`, nada tapado, sin red, sin errores). Rúbrica: pesos por defecto.

A las tareas (no se miden en un boceto estático): registrar entradas y ajustes solo con teclado
(CA3, CA5, P21) · unidad y mínimo en la captura del producto (CA2) · errores junto a su campo y
anunciados (CA6) · historial (CA8) · confirmación al desactivar (CA10) · el empleado no ve las
acciones (CA11) · textos de la bitácora (CA13).

## Requisitos no funcionales
- Con 5,000 productos y 100,000 movimientos, buscar, filtrar y «Por surtir» muestran resultados en < 300 ms en el 95 % de los casos, en la PC de desarrollo.
- Accesibilidad: WCAG 2.2 AA; consultar, registrar entradas y ajustes, y ver el historial se completan solo con teclado y con atajos visibles (P21).
- Ninguna petición de red (P12).
- Costos exactos al centavo (P13).
- Actualizar desde v0.3.0 conserva perfiles, catálogo y bitácora, con respaldo previo (P7, P8); los productos que ya existían quedan por pieza, sin mínimo y «Sin contar».

## Preguntas abiertas
Ninguna.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-22 | brecha | ¿Quién registra entradas? | Solo el administrador; el empleado consulta | usuario |
| 2026-12-22 | brecha | ¿Cómo se captura la mercancía que llega? | Una pieza a la vez | usuario |
| 2026-12-22 | brecha | ¿Qué pasa con el costo del producto si llega a otro costo? | Pasa a ser el último; la entrada conserva el suyo | usuario |
| 2026-12-22 | brecha | ¿Hay cantidades con fracciones? | Sí: cada producto se cuenta por pieza, litro o metro | usuario |
| 2026-12-22 | implícita | ¿Se puede editar la existencia? | No: solo cambia con movimientos | `docs/constitution.md` P14 |
| 2026-12-22 | implícita | ¿Qué queda en la bitácora de un movimiento? | Quién, producto, cantidad, motivo, existencia antes → después y fecha | `docs/observability.md` → Registro de auditoría |
| 2026-12-22 | implícita | ¿Dónde se avisa la existencia baja? | En la pantalla de inicio, que es el Catálogo | `docs/observability.md` → Métricas y alertas; 003 CA1 |
| 2026-12-22 | supuesto | Existencia de los productos ya capturados | «Sin contar» hasta su primer movimiento: no se afirma «Agotado» sin saberlo | /specify |
| 2026-12-22 | supuesto | ¿Cómo se carga la existencia inicial? | Con un ajuste de «Conteo» | /specify |
| 2026-12-22 | supuesto | Motivos de ajuste | Conteo, Merma o daño, Uso en el taller y Otro (con nota) | /specify |
| 2026-12-22 | supuesto | Decimales y límites | Litros y metros hasta tres decimales (0.250 litros); cantidades hasta 99,999; nota hasta 200 caracteres | /specify |
| 2026-12-22 | supuesto | ¿El mínimo es obligatorio? | No; sin mínimo, el producto solo aparece en «Por surtir» al agotarse | /specify |
| 2026-12-22 | supuesto | ¿El empleado ve el historial? | No; ve la existencia. El historial dice quién hizo cada movimiento, como la bitácora | /specify |
| 2026-12-22 | brecha | La spec queda con 13 criterios | Se mantiene junta: «Por surtir» y los mínimos usan las mismas pantallas | usuario (al aprobar) |
| 2026-12-22 | diseño | Pantallas de la 004 | Candidato c2 (85/100), ver [design.md](design.md) | /design-spec 004 |

## Notas para /plan
- Cantidades como enteros en milésimas de unidad, igual que el dinero va en centavos; sin decimales flotantes.
- Movimientos solo anexados, protegidos igual que `audit_events`.
- La existencia guardada junto al producto, si se usa por velocidad, solo la escribe el servicio de movimientos (P14) y debe coincidir con la suma.
- El objetivo 3 añadirá venta, cancelación y devolución como tipos de movimiento: el modelo debe admitirlos.
- `stock_movement` ya está en `.ai/project.yaml`.
- Registrar los canales nuevos en la matriz de permisos y en `access.test.ts` (RS3).
- Al hacer la spec se vio pendiente: el e2e empaquetado que abre la carpeta real de datos (`docs/roadmap.md`).

## Historial
| Fecha | Cambio | Motivo |
|---|---|---|
| 2026-12-22 | Creación | /specify |
| 2026-12-22 | Aprobada (status: approved) | usuario |
| 2026-12-23 | Implementada (status: implemented); pantallas aprobadas por el usuario | /implement |
| 2026-12-23 | Liberada en v0.4.0 | /release |
| 2026-12-28 | Comportamiento modificado por 006, 007 en v0.7.0 | /release |
| 2026-12-30 | Comportamiento modificado por 008, 009 en v0.9.0: movimientos «Venta», «Cancelación» y «Devolución» | /release |
