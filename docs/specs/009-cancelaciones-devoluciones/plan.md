---
spec: 009-cancelaciones-devoluciones
status: approved   # aprobado por el usuario 2026-12-29
constitution_version: 2.0.0
created: 2026-12-29
---

# Plan · 009 Cancelaciones y devoluciones

> La constitución sigue en `draft`: este Constitution Check se hizo contra la versión 2.0.0 sin aprobar.

## Enfoque técnico
La migración `0006` añade **devoluciones y sus renglones, solo anexados**, ligados a la venta, que no se toca. Cancelar es
devolver todo: mismo servicio, misma tabla y mismo canal, solo del administrador. La pantalla manda renglones, cantidades,
si la pieza viene buena y el motivo; el main vuelve a leer la venta y lo ya devuelto, calcula el dinero y, en una sola
transacción, guarda la devolución, los movimientos de las piezas buenas y su evento. El estado de una venta («Con
devolución», «Cancelada», «Devuelta») no se guarda: se deduce de sus devoluciones. «Ventas» lee las dos cosas juntas, por
hora. Pantallas según `c1`, sin dependencias nuevas.

## Constitution Check
| Principio | Resultado | Justificación / ajuste | Cómo se verifica |
|---|---|---|---|
| P1 Ninguna implementación sin spec aprobada | ✅ | Spec 009 y `design.md` aprobados | manual: `aidd.py drift` en `/review` |
| P2 Test primero | ✅ | Cada tarea de comportamiento empieza por su test, también los e2e | manual: orden de tareas en `/implement` |
| P3 Dependencias verificadas y registradas | ✅ | Ninguna nueva | test: `test/repo/dependencies.test.ts` |
| P4 Secretos fuera del repositorio | ✅ | No maneja secretos | test: `gitleaks` en `/implement` y CI |
| P5 Arquitectura con ADR | ✅ | Amplía el módulo `sales`. Sin ADR nuevo | manual: `/analyze` y `/review` |
| P6 Entrega solo con aprobación humana | ➖ | Lo aplica `/release` | — |
| P7 Respaldo antes de cambiar la base | ✅ | `0006` pasa por el migrador, que respalda antes | test: `migrations.test.ts` (respaldo del esquema anterior) |
| P8 Migraciones versionadas y compatibles | ✅ | `0006-devoluciones.sql` solo crea y añade; la `0005` no se toca | test: `migrations.test.ts` (base vacía y todas las versiones) |
| P9 Autorización en el proceso main, por rol | ✅ | Permiso nuevo `sales.return`, solo administrador | test: `access.test.ts` · e2e: `access.e2e.ts` |
| P10 Entrada validada, consultas parametrizadas | ✅ | Esquema zod estricto; SQL fijo con parámetros | lint: regla de SQL · test: `sales-channels.test.ts` |
| P11 Electron endurecido | ✅ | Una función nueva en la lista cerrada del preload | e2e: `security.e2e.ts` |
| P12 100 % offline | ✅ | Nada usa red; no hay reembolso a la tarjeta | e2e: `offline.e2e.ts` |
| P13 Dinero en centavos enteros | ✅ | El dinero a regresar sale de `lineAmount`; sin otro redondeo | test: `returns-rules.test.ts` · `money.test.ts` · lint: `toFixed` y `parseFloat` |
| P14 Existencias solo por movimientos | ✅ | Cada pieza buena inserta un movimiento `cancelacion` o `devolucion` | test: `returns-service.test.ts` · `test/repo/stock-writes.test.ts` |
| P15 Auditoría de lo que mueve dinero o inventario | ✅ | `sale.cancelled` y `sale.returned` en la misma transacción | test: `returns-service.test.ts` |
| P16 Logs locales sin datos sensibles | ✅ | Ids, tipo y nº de renglones; nunca importes ni motivo | test: `privacy.test.ts` |
| P17 Sin datos de tarjeta | ✅ | Un motivo con 13 cifras seguidas o más, aun con espacios o guiones, se rechaza | test: `returns-rules.test.ts` · `privacy.test.ts` |
| P18 Costo cero | ✅ | Sin licencias ni servicios | manual: `/review` |
| P19 Vulnerabilidades y modelo de amenazas | ✅ | Modelo abajo. `pnpm audit` del 2026-12-29: 0 altas o críticas (3 moderadas, 1 baja) | test: SCA en CI |
| P20 Contrato entre renderer y main | ✅ | Canal, tipos y esquemas solo en `src/shared` | test: `pnpm typecheck` · e2e: `security.e2e.ts` |
| P21 Accesibilidad y teclado | ✅ | Cancelar solo con teclado y devolver solo con ratón, sin teclas escritas | e2e: `returns.e2e.ts` con axe · `no-shortcuts.e2e.ts` |
| P22 La interfaz usa solo el sistema de diseño | ✅ | La primera tarea aplica los tokens de `design.md` | lint: stylelint · test: `design-tokens.test.ts` · `evaluate.mjs` |

## Cambios por módulo
| Módulo | Cambio | Riesgo |
|---|---|---|
| `docs/design/system.md`, `docs/design/system.html`, `src/renderer/styles/tokens.css` | Versión 2.3.0 | bajo |
| `migrations/0006-devoluciones.sql` (nuevo) | Devoluciones, renglones, triggers y `return_id` en los movimientos | alto: hay bases con datos |
| `src/shared/domain/money.ts` | `formatSigned`: importe con signo menos | bajo |
| `src/shared/domain/returns-rules.ts` (nuevo) | Lo que queda por devolver, dinero, motivo y estado de la venta; lo usan el servicio y la pantalla | alto |
| `src/shared/domain/stock-rules.ts`, `src/shared/schemas/stock.ts`, `src/shared/schemas/catalog.ts` | `cancelacion` y `devolucion` como tipos que se leen, no que se capturan a mano | medio |
| `src/shared/schemas/sales.ts`, `src/shared/ipc/channels.ts`, `src/shared/access/policy.ts`, `src/preload/index.ts` | Contrato, permiso y API | medio |
| `src/main/sales/returns-service.ts` (nuevo) | Cancelar y devolver | alto |
| `src/main/sales/sales-queries.ts` | Devoluciones de cada venta, lista por hora y dinero regresado | alto |
| `src/main/stock/stock-queries.ts`, `src/renderer/stock/movement-history.tsx` | «Devolución F-000124» en el historial | bajo |
| `src/main/catalog/catalog-context.ts`, `src/main/ipc/channels/sales.ts`, `src/main/bootstrap.ts` | Eventos, canal y cableado | medio |
| `src/renderer/sales/return-screen.tsx` (nuevo), `src/renderer/sales/sales-screen.tsx`, `src/renderer/app/app-shell.tsx` | Cancelar, devolver, terminado y «Ventas» | medio |
| `src/renderer/audit/audit-text.ts`, `src/renderer/backups/restore-screen.tsx` | Textos | bajo |
| `src/renderer/styles/base.css`, `src/renderer/design-preview/main.tsx` | Estilos y vistas | bajo |
| Pruebas: `e2e/returns.e2e.ts` (nuevo), `e2e/access.e2e.ts`, `e2e/security.e2e.ts`, `e2e/offline.e2e.ts`, `e2e/backups.e2e.ts`, `test/fixtures/schema-5.sqlite` (nuevo) | Flujos nuevos | medio |
| `docs/architecture.md`, `docs/security.md`, `docs/observability.md`, `docs/deployment.md`, `docs/roadmap.md` | Ver Impacto en arquitectura | bajo |

## Contratos y datos

### Migración `0006-devoluciones.sql` (expand)
```sql
CREATE TABLE sale_returns (
  seq INTEGER PRIMARY KEY CHECK (seq > 0),        -- solo orden; el folio que se ve es el de la venta
  id TEXT NOT NULL UNIQUE,                        -- lo genera la pantalla: confirmar dos veces no duplica
  sale_id TEXT NOT NULL REFERENCES sales(id),
  kind TEXT NOT NULL CHECK (kind IN ('cancelacion', 'devolucion')),
  total_cents INTEGER NOT NULL CHECK (total_cents BETWEEN 0 AND 99999999),   -- siempre en efectivo
  reason TEXT NOT NULL CHECK (length(reason) BETWEEN 3 AND 200),
  line_count INTEGER NOT NULL CHECK (line_count BETWEEN 1 AND 100),
  actor_user_id TEXT NOT NULL REFERENCES users(id),
  actor_name TEXT NOT NULL,
  occurred_at INTEGER NOT NULL
) STRICT;                                         -- + índices (sale_id) y (occurred_at)
CREATE TABLE sale_return_lines (
  return_id TEXT NOT NULL REFERENCES sale_returns(id),
  sale_id TEXT NOT NULL,
  position INTEGER NOT NULL,                      -- el renglón de la venta
  quantity_milli INTEGER NOT NULL CHECK (quantity_milli BETWEEN 1 AND 99999000),
  amount_cents INTEGER NOT NULL CHECK (amount_cents BETWEEN 0 AND 99999999),
  condition TEXT NOT NULL CHECK (condition IN ('buena', 'danada')),
  PRIMARY KEY (return_id, position),
  FOREIGN KEY (sale_id, position) REFERENCES sale_lines (sale_id, position)
) STRICT;                                         -- + índice (sale_id, position)
ALTER TABLE stock_movements ADD COLUMN return_id TEXT REFERENCES sale_returns(id);   -- + índice de los que lo llevan
```
| Trigger | Qué garantiza |
|---|---|
| al actualizar o borrar una devolución o un renglón | se rechaza: solo anexado |
| antes de insertar una devolución | `id` y `seq` no existen (cierra `INSERT OR REPLACE`); una `cancelacion` exige que la venta no tenga ninguna y que `line_count` sea el de la venta |
| antes de insertar un renglón | no existe; es de la misma venta; no hay más que `line_count`; con lo ya devuelto no pasa de lo vendido ni de lo cobrado en ese renglón, y si completa la cantidad, completa el importe; en una `cancelacion`, la cantidad es toda; el último cuadra con `total_cents` |
| antes de insertar un movimiento | `cancelacion` y `devolucion` llevan `return_id` de una devolución de ese tipo, con esa pieza buena y esa cantidad, una sola vez; ningún otro tipo lo lleva |

El trigger de la `0005` rechaza `sale_id` en un movimiento que no sea `venta`: los nuevos solo llevan `return_id`.

### Reglas de datos
- **Dinero de una devolución:** `lineAmount(devuelto hasta ahora, precio cobrado) − lo ya regresado de ese renglón`. Así las partes suman siempre lo cobrado, al centavo, sin guardar residuos.
- **Pieza buena:** un movimiento de entrada con la cantidad; el costo de la pieza no cambia. Si la existencia pasara de 99,999, se rechaza en su renglón. Vale para una pieza inactiva, que sigue inactiva.
- **Pieza dañada:** sin movimiento; queda en el renglón y en la bitácora.
- **Motivo:** se quitan espacios a los lados; 3 a 200 caracteres; con 13 cifras seguidas o más, aun con espacios o guiones, se rechaza.
- **Cancelar:** la entrada trae todos los renglones de la venta con su estado; si falta o sobra alguno, se rechaza. Las cantidades las pone el main.
- **Orden de la lista:** por hora, de la más reciente a la más antigua; con la misma hora, la devolución antes que su venta y después por `seq`. El cursor lleva los tres datos: ninguna fila se repite ni se salta.
- **Estado de la venta:** sin devoluciones, ninguno; `cancelacion`, «Cancelada»; todo devuelto, «Devuelta»; si no, «Con devolución».
- **Dinero del día:** cobrado = ventas de ese día; regresado = devoluciones de ese día, siempre del efectivo; queda = la resta, que puede ser negativa.
- **Repetido:** el mismo `id` con lo mismo responde `ok` sin guardar otra; con algo distinto, `already-saved`.

### Canales IPC
| Canal | Permiso | Entrada | Salida (`data`) |
|---|---|---|---|
| `sale:return` (nuevo) | `sales.return` | `{kind:'devolucion', id, folio, lines: [{position, quantity, condition}], reason}` o `{kind:'cancelacion', id, folio, lines: [{position, condition}], reason}` | `ok {refundCents, saleTotalCents, returnedCents}` · `invalid {fields: {reason?, lines?}, lines: [{position, problem}]}` · `has-returns` · `already-saved` |
| `sale:list` | `sales.read-all` | igual, con `before` = `{at, kind, seq}` | `entries`: ventas y devoluciones por hora (≤ 50) · `day` gana `returnedCents`, `cancellations` y `returns` |
| `sale:mine` | `sales.sell` | igual, con el mismo `before` | solo sus ventas de hoy, con lo devuelto sin motivo ni persona |

- Cada venta trae `returns: [{kind, occurredAt, totalCents, lines, reason, actorName}]`; para el empleado, `reason` y `actorName` van en `null`, y su `day` no trae lo regresado.
- Una devolución de la lista trae el folio y la fecha de su venta; «Ver la venta» busca por folio, como ya existe.
- Pantalla y main usan las mismas reglas de `returns-rules.ts`; manda el main.

### Qué ve cada rol
| Pantalla / elemento | admin | empleado | Test |
|---|---|---|---|
| «Cancelar venta» y «Devolver piezas» | ✓ | — (no está en el DOM) | e2e `access.e2e.ts` |
| Lo regresado en la lista y en el dinero del día | ✓ | — | `sales-queries.test.ts` |
| Estado y lo devuelto de su venta de hoy | ✓ | ✓ sin motivo ni persona | `sales-queries.test.ts` · e2e `returns.e2e.ts` |

### Pantallas y estados (`design.md`, c1)
| Pantalla | Estados | Accesibilidad medible |
|---|---|---|
| Devolver piezas | vacía · con piezas · con errores · pieza ya devuelta · venta con tarjeta · guardando · falla | cada campo nombra su pieza; dinero con `aria-live="polite"`; errores con `aria-describedby` y foco en el primero |
| Cancelar | piezas buenas de inicio · alguna dañada · venta con tarjeta | «No se puede deshacer» antes de confirmar |
| Terminado | parcial · completa | foco en el título, que dice el folio |
| Ventas | sin devoluciones (como hoy) · con devoluciones · devolución de otro día · «Ver más» · queda negativo | cada renglón se nombra «Venta F-…» o «Devolución de la venta F-…» |

Con algo escrito, salir de la captura pregunta «¿Descartar lo que escribiste?», con la guarda que ya existe. Al volver,
«Ventas» conserva el día o la búsqueda y deja el foco en la venta.

## Estrategia de pruebas
- **Unitarias:** `returns-rules.test.ts` (cuentas parciales con decimales, muchas partes seguidas, motivo, estado), `money.test.ts`, `audit-text.test.ts`, `policy.test.ts`.
- **Integración con `node:sqlite`:** `migrations.test.ts`, `returns-service.test.ts` (falla en cada paso → nada guardado; repetido; inactiva), `sales-queries.test.ts`, `stock-queries.test.ts`, `sales-channels.test.ts`, `access.test.ts`, `privacy.test.ts`, `restore-service.test.ts`.
- **Rendimiento:** `sales-performance.test.ts` gana 5,000 devoluciones.
- **e2e (Electron):** `returns.e2e.ts`: cancelar solo con teclado y devolver solo con ratón, con axe; dos pasadas. Se escriben antes que las pantallas.
- **Diseño:** `evaluate.mjs` con los `criterios*.json` sobre la vista de diseño.

## Modelo de amenazas
Flujo: administrador → renderer → preload → registro IPC (emisor, permiso, zod) → servicio de devoluciones → SQLite.
Actores: empleado que quiere sacar dinero; administrador que quiere ocultarlo; renderer comprometido.

| ID | Amenaza (STRIDE) | Categoría OWASP | Componente | Control | Test |
|---|---|---|---|---|---|
| TM1 | Elevación: cancelar o devolver siendo empleado o sin sesión | A01:2025 | registro IPC, `policy.ts` | Permiso `sales.return`; el intento queda en la bitácora | `access.test.ts` · e2e `access.e2e.ts` |
| TM2 | Divulgación: el empleado ve lo regresado de otros, el motivo o quién lo hizo | A01:2025 | `sale:mine` | La consulta no los devuelve | `sales-queries.test.ts` |
| TM3 | Manipulación: cambiar o borrar una devolución, o la venta | A08:2025 | base de datos | Triggers; ningún canal lo ofrece | `migrations.test.ts` |
| TM4 | Repudio: negar una devolución | A09:2025 | servicio, `audit_events` | Actor de la sesión del main; evento en la misma transacción | `returns-service.test.ts` |
| TM5 | Manipulación: devolver más de lo vendido o cobrado, o dos veces | A06:2025 | servicio, base de datos | El main calcula el dinero; `id` único; triggers por renglón | `returns-service.test.ts` · `migrations.test.ts` · e2e `returns.e2e.ts` |
| TM6 | Divulgación: nº de tarjeta en el motivo; motivo o importes en el log | A09:2025 | reglas, logger | Se rechaza y no se guarda ni se anota | `returns-rules.test.ts` · `privacy.test.ts` |
| TM7 | DoS e inyección: listas o motivos enormes, texto con instrucciones | A05:2025 | esquema, consultas | 100 renglones, tope de texto, SQL con parámetros | `sales-channels.test.ts` · `sales-performance.test.ts` |

Casos de abuso → TM1 (CA9), TM5 (CA3, CA6), TM3 (CA10), TM6 y TM7 (CA11). RS3.a y RS3.b siguen mitigadas: el canal
nuevo entra en la matriz y en `access.test.ts`.

## Trazabilidad
| Criterio de aceptación | Cambio(s) | Test(s) |
|---|---|---|
| CA1: cancelar completa | `returns-service`, `return-screen` | `returns-service.test.ts` · e2e `returns.e2e.ts` · evaluate.mjs con `criterios-cancelar.json` · verificación manual: a 1366 y 1920 px contra `c1-cancelar.html` |
| CA2: devolver piezas | `returns-rules`, `return-screen` | `returns-rules.test.ts` · e2e `returns.e2e.ts` · evaluate.mjs con `criterios.json` · verificación manual: contra `c1-devolver.html` |
| CA3: nunca más de lo vendido ni lo cobrado | `returns-rules`, `0006` | `returns-rules.test.ts` · `returns-service.test.ts` · `migrations.test.ts` |
| CA4: buena o dañada | `returns-service`, `stock-queries` | `returns-service.test.ts` · `stock-queries.test.ts` · e2e `returns.e2e.ts` |
| CA5: siempre en efectivo | `return-screen`, `sales-queries` | `sales-queries.test.ts` · e2e `returns.e2e.ts` |
| CA6: motivo y todo o nada | `returns-service`, `return-screen` | `returns-service.test.ts` · e2e `returns.e2e.ts` (doble clic y fallo al guardar) |
| CA7: dinero del día | `sales-queries`, `sales-screen` | `sales-queries.test.ts` · e2e `returns.e2e.ts` · evaluate.mjs con `criterios-ventas.json` · verificación manual: contra `c1-ventas.html` |
| CA8: lo que ve el empleado | `sale:mine`, `sales-screen` | `sales-queries.test.ts` · e2e `returns.e2e.ts` |
| CA9 (abuso): sin permiso | `policy.ts`, canal | `access.test.ts` · e2e `access.e2e.ts` |
| CA10 (abuso): no se cambia ni se deshace | triggers | `migrations.test.ts` · `sales-service.test.ts` (nº de operación de una venta cancelada) |
| CA11 (abuso): datos inválidos | esquema, `returns-rules` | `sales-channels.test.ts` · `returns-rules.test.ts` · e2e `returns.e2e.ts` |
| CA12: bitácora | `returns-service`, `audit-text` | `returns-service.test.ts` · `audit-text.test.ts` · e2e `returns.e2e.ts` |
| CA13: restaurar | `restore-screen`, `0006` | `restore-service.test.ts` · e2e `backups.e2e.ts` |
| TM1: sin permiso | `policy.ts`, canal | `access.test.ts` · e2e `access.e2e.ts` |
| TM2: datos de más al empleado | `sales-queries` | `sales-queries.test.ts` |
| TM3: registros alterados | triggers | `migrations.test.ts` |
| TM4: repudio | `returns-service` | `returns-service.test.ts` |
| TM5: devolver de más | `returns-service`, triggers | `returns-service.test.ts` · `migrations.test.ts` |
| TM6: tarjeta o motivo en registros | `returns-rules`, logger | `returns-rules.test.ts` · `privacy.test.ts` |
| TM7: volumen e instrucciones | esquema, consultas | `sales-channels.test.ts` · `sales-performance.test.ts` |
| RNF: < 300 ms y < 500 ms (p95) | índices, consultas | `sales-performance.test.ts` |
| RNF: WCAG 2.2 AA, teclado y ratón | pantallas | e2e `returns.e2e.ts` con axe · e2e `no-shortcuts.e2e.ts` |
| RNF: sin red | — | e2e `offline.e2e.ts` |
| RNF: importes exactos | `returns-rules` | `returns-rules.test.ts` |
| RNF: actualizar conserva los datos | `0006` | `migrations.test.ts` con `schema-4.sqlite` y `schema-5.sqlite` · verificación manual: instalar sobre la versión anterior (prueba de entrega) |

## Observabilidad
- **Logs nuevos** (`info`; `actorId`, `operationId`, `targetId`): `sale.cancelled` y `sale.returned` con `lines`. Rechazos (`warn`): `sale.return-rejected` con `reason` = estado, sin valores ni motivo escrito.
- **Eventos de auditoría** `sale.cancelled` y `sale.returned`, en la transacción; objetivo = la venta y su folio. Detalle: `{refundCents, saleMethod, reason, lines: [{code, name, unit, quantityMilli, condition}]}`. Test: `returns-service.test.ts` y `audit-text.test.ts`.
- **Métricas y alertas:** ninguna nueva.
- **Verificación después de entregar:** una devolución de prueba aparece en «Ventas», en el historial de la pieza y en «Bitácora», y `logs/app.log` no trae `ipc.failed`.

## Rollout
- **Feature flag:** ninguno; es una app local y se entrega con el instalador.
- **Orden:** la migración `0006` corre al abrir, con respaldo antes.
- **Compatibilidad:** la versión anterior no abre una base ya migrada. Un respaldo anterior sí se restaura en la nueva.
- **Rollback:** reinstalar la versión anterior y restaurar el respaldo hecho antes de actualizar. **Se pierde lo hecho desde entonces**: se anota antes.
- **Qué vigilar:** `db.migration.failed`, `ipc.failed` y `sale.return-rejected` en el log.
- **Versión propuesta:** 0.9.0; si la 0.8.0 aún no se entrega, el usuario puede juntarlas.

## Impacto en arquitectura
- `docs/architecture.md`: entidades de `0006`, permiso, canal y lista por hora.
- `docs/security.md`: matriz y dato «devoluciones». `docs/observability.md`: eventos y logs. `docs/deployment.md`: vuelta atrás. `docs/roadmap.md`: avance del objetivo 3.
- ADR nuevos: ninguno.

## Decisiones
| Decisión | Opciones | Elegida y motivo |
|---|---|---|
| Cancelar y devolver | dos mecanismos · uno | Uno: cancelar es devolver todo; comparte cuentas y controles |
| Estado de la venta | guardarlo · deducirlo | Deducirlo: la venta no se toca (P15) y no puede contradecirse |
| Dinero parcial | redondear cada parte · por acumulado | Por acumulado: las partes suman exacto |
| Lista de «Ventas» | dos listas · una por hora | Una: así se cuadra la caja (`design.md`) |
| Reembolso de una venta con tarjeta | elegir · siempre en efectivo | Siempre en efectivo (decisión del usuario, 2026-12-29) |
| Nº de tarjeta en el motivo | solo avisar · rechazar | Rechazar 13 cifras o más: P17 no admite guardarlo |
| Migración | editar la `0005` · una nueva | Una nueva: la `0005` ya está integrada y hay bases de prueba con ella |

## Riesgos y mitigaciones
| Riesgo | Mitigación |
|---|---|
| La migración falla con datos reales | Respaldo previo y transacción; pruebas con las bases de todas las versiones |
| Cambiar la lista de «Ventas» rompe lo ya probado de la 008 | Sus pruebas siguen sin quitar aserciones; un día sin devoluciones se ve igual |
| Alguien hace además el reembolso en la terminal | La pantalla avisa que no se haga; el dinero regresado queda en efectivo |
| Se devuelve en efectivo y no se recupera la comisión de la terminal | Se informa al usuario; es su decisión |
| Reloj de la PC mal puesto | La devolución cuenta en el día que diga la PC |
