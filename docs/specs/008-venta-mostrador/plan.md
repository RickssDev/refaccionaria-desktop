---
spec: 008-venta-mostrador
status: approved   # aprobado por el usuario 2026-12-29
constitution_version: 2.0.0
created: 2026-12-29
---

# Plan · 008 Venta de mostrador

> La constitución sigue en `draft`: este Constitution Check se hizo contra la versión 2.0.0 sin aprobar.

## Enfoque técnico
La migración `0005` añade **ventas y renglones solo anexados** y liga cada salida de existencia con su venta. Un
servicio de **ventas** en el main vuelve a leer precio, existencia y estado de cada pieza, calcula los importes y, en
una sola transacción, guarda la venta, sus movimientos y su evento: o queda todo o nada. La pantalla nunca manda
importes, solo piezas, cantidades y el precio que vio; con eso el main detecta si cambió. Cobrar a otro precio es un
canal aparte, solo del administrador, para que la guarda por rol lo rechace y lo anote. La nota sin cobrar vive en la
ventana, no en la base. Pantallas según `c1`, sin dependencias nuevas.

## Constitution Check
| Principio | Resultado | Justificación / ajuste | Cómo se verifica |
|---|---|---|---|
| P1 Ninguna implementación sin spec aprobada | ✅ | Spec 008 y `design.md` aprobados | manual: `aidd.py drift` en `/review` |
| P2 Test primero | ✅ | Cada tarea de comportamiento empieza por su test | manual: orden de tareas en `/implement` |
| P3 Dependencias verificadas y registradas | ✅ | Ninguna nueva | test: `test/repo/dependencies.test.ts` |
| P4 Secretos fuera del repositorio | ✅ | No maneja secretos | test: `gitleaks` en `/implement` y CI |
| P5 Arquitectura con ADR | ✅ | La venta ya está en `architecture.md`; la impresora queda fuera. Sin ADR nuevo | manual: `/analyze` y `/review` |
| P6 Entrega solo con aprobación humana | ➖ | Lo aplica `/release` | — |
| P7 Respaldo antes de cambiar la base | ✅ | `0005` pasa por el migrador, que respalda antes | test: `migrations.test.ts` (respaldo `esquema-4`) |
| P8 Migraciones versionadas y compatibles | ✅ | `0005-ventas.sql` solo crea y añade; las anteriores no se tocan | test: `migrations.test.ts` (base vacía y `schema-1` a `schema-4`) |
| P9 Autorización en el proceso main, por rol | ✅ | Permisos `sales.sell`, `sales.discount` y `sales.read-all`; un permiso por canal | test: `access.test.ts` · e2e: `access.e2e.ts` |
| P10 Entrada validada, consultas parametrizadas | ✅ | Esquemas zod estrictos; SQL fijo con parámetros | lint: regla de SQL · test: `sales-channels.test.ts` |
| P11 Electron endurecido | ✅ | Cinco funciones nuevas en la lista cerrada del preload | e2e: `security.e2e.ts` |
| P12 100 % offline | ✅ | Nada usa red; la terminal se teclea a mano | e2e: `offline.e2e.ts` incluye una venta |
| P13 Dinero en centavos enteros | ✅ | `lineAmount` en `money.ts`, con enteros grandes (`BigInt`) y un solo redondeo | test: `money.test.ts` · lint: `toFixed` y `parseFloat` |
| P14 Existencias solo por movimientos | ✅ | Cada renglón inserta un movimiento `venta`; los triggers de la 004 impiden que quede negativa | test: `sales-service.test.ts` · `test/repo/stock-writes.test.ts` |
| P15 Auditoría de lo que mueve dinero o inventario | ✅ | `sale.completed` en la misma transacción | test: `sales-service.test.ts` |
| P16 Logs locales sin datos sensibles | ✅ | Los logs llevan ids, forma de pago y nº de renglones; nunca importes ni nº de operación | test: `privacy.test.ts` |
| P17 Sin datos de tarjeta | ✅ | Solo nº de operación de 6 a 12 cifras; uno más largo se rechaza sin guardarse en ningún lado | test: `sales-rules.test.ts` · `privacy.test.ts` |
| P18 Costo cero | ✅ | Sin licencias ni servicios | manual: `/review` |
| P19 Vulnerabilidades y modelo de amenazas | ✅ | Modelo abajo. `pnpm audit` del 2026-12-29: 0 altas o críticas (3 moderadas, 1 baja) | test: SCA en CI |
| P20 Contrato entre renderer y main | ✅ | Canales, tipos y esquemas solo en `src/shared` | test: `pnpm typecheck` · e2e: `security.e2e.ts` |
| P21 Accesibilidad y teclado | ✅ | Venta completa solo con teclado y solo con ratón, sin teclas escritas | e2e: `sales.e2e.ts` con axe · `no-shortcuts.e2e.ts` |
| P22 La interfaz usa solo el sistema de diseño | ✅ | La primera tarea aplica los tokens de `design.md` | lint: stylelint · test: `design-tokens.test.ts` · `evaluate.mjs` |

## Cambios por módulo
| Módulo | Cambio | Riesgo |
|---|---|---|
| `docs/design/system.md`, `docs/design/system.html`, `src/renderer/styles/tokens.css` | Versión 2.2.0 | bajo |
| `migrations/0005-ventas.sql` (nuevo) | Ventas, renglones, triggers y `sale_id` en los movimientos | alto: hay bases con datos |
| `src/shared/domain/money.ts` | `lineAmount(milli, cents)` | alto |
| `src/shared/domain/sales-rules.ts` (nuevo) | Nota: agregar, sumar, cantidad, total, cambio, nº de operación, folio; la usan el servicio y la pantalla | alto |
| `src/shared/domain/stock-rules.ts`, `src/shared/schemas/stock.ts`, `src/shared/schemas/catalog.ts` | `venta` como tipo que se lee, no que se captura a mano; también en el último movimiento del catálogo | medio |
| `src/main/audit/audit-log.ts` | `venta` como tipo de objetivo del evento | bajo |
| `src/shared/schemas/sales.ts` (nuevo), `src/shared/ipc/channels.ts`, `src/shared/access/policy.ts`, `src/preload/index.ts` | Contrato, permisos y API | medio |
| `src/main/sales/sales-service.ts` (nuevo), `src/main/sales/sales-queries.ts` (nuevo) | Cobrar; leer ventas | alto |
| `src/main/catalog/catalog-context.ts` | El actor puede ser empleado si su permiso lo admite; por defecto sigue siendo solo administrador | medio |
| `src/main/stock/stock-queries.ts`, `src/renderer/stock/movement-history.tsx` | «Venta F-000124» en el historial | bajo |
| `src/main/ipc/channels/sales.ts` (nuevo), `src/main/bootstrap.ts` | Canales y cableado | medio |
| `src/main/backups/backup-file.ts`, `restore-service.ts`, `src/shared/schemas/backups.ts`, `src/renderer/backups/restore-screen.tsx` | Ventas de hoy y del respaldo; folio que no se repite; aviso si hay una nota sin cobrar | medio |
| `src/renderer/sales/` (nuevo): `use-note.ts`, `counter-screen.tsx`, `note-sheet.tsx`, `payment-panel.tsx`, `price-dialog.tsx`, `sales-screen.tsx` | Mostrador, cobro, descuento y ventas | medio |
| `src/renderer/app/app-shell.tsx`, `src/renderer/components/app-bar.tsx` | Dos secciones, inicio en «Mostrador», nota que se conserva y confirmación al salir o cerrar | medio |
| `src/renderer/catalog/catalog-screen.tsx`, `product-sheet.tsx`, `search-strip.tsx` | «Agregar a la nota»; la franja se reutiliza en el mostrador | medio |
| `src/renderer/audit/audit-text.ts` | Texto de la venta | bajo |
| `src/renderer/styles/base.css`, `src/renderer/design-preview/main.tsx` | Estilos y vistas | bajo |
| Pruebas: `e2e/sales.e2e.ts` (nuevo), `e2e/helpers/catalog-data.ts`, y los e2e que suponen que el inicio es «Catálogo» | Flujos nuevos | medio |
| `docs/architecture.md`, `docs/security.md`, `docs/observability.md`, `docs/deployment.md`, `docs/roadmap.md` | Ver Impacto en arquitectura | bajo |

## Contratos y datos

### Migración `0005-ventas.sql` (expand)
```sql
CREATE TABLE sales (
  seq INTEGER PRIMARY KEY CHECK (seq > 0),        -- el folio: 124 → «F-000124»
  id TEXT NOT NULL UNIQUE,                        -- lo genera la nota: confirmar dos veces no duplica
  method TEXT NOT NULL CHECK (method IN ('efectivo', 'tarjeta')),
  total_cents INTEGER NOT NULL CHECK (total_cents BETWEEN 0 AND 99999999),
  received_cents INTEGER,                         -- solo en efectivo
  operation_number TEXT UNIQUE,                   -- solo con tarjeta
  line_count INTEGER NOT NULL CHECK (line_count BETWEEN 1 AND 100),   -- cierra la venta: no admite renglones después
  actor_user_id TEXT NOT NULL REFERENCES users(id),
  actor_name TEXT NOT NULL,
  occurred_at INTEGER NOT NULL,
  CHECK ((method = 'efectivo' AND received_cents >= total_cents AND received_cents <= 99999999 AND received_cents IS NOT NULL AND operation_number IS NULL)
      OR (method = 'tarjeta' AND received_cents IS NULL AND operation_number IS NOT NULL
          AND length(operation_number) BETWEEN 6 AND 12 AND operation_number NOT GLOB '*[^0-9]*'))
) STRICT;                                         -- + índices (occurred_at) y (actor_user_id, occurred_at)
CREATE TABLE sale_lines (
  sale_id TEXT NOT NULL REFERENCES sales(id),
  position INTEGER NOT NULL CHECK (position BETWEEN 1 AND 100),
  product_id TEXT NOT NULL REFERENCES products(id),
  code TEXT NOT NULL, name TEXT NOT NULL, unit TEXT NOT NULL,   -- como eran en ese momento
  quantity_milli INTEGER NOT NULL CHECK (quantity_milli BETWEEN 1 AND 99999000),
  list_price_cents INTEGER NOT NULL CHECK (list_price_cents BETWEEN 1 AND 99999999),
  price_cents INTEGER NOT NULL CHECK (price_cents BETWEEN 1 AND 99999999),
  amount_cents INTEGER NOT NULL CHECK (amount_cents BETWEEN 0 AND 99999999),
  cost_cents INTEGER,                             -- para las ganancias del objetivo 4
  PRIMARY KEY (sale_id, position), UNIQUE (sale_id, product_id)
) STRICT;
ALTER TABLE stock_movements ADD COLUMN sale_id TEXT REFERENCES sales(id);
```
| Trigger | Qué garantiza |
|---|---|
| al actualizar o borrar una venta o un renglón | se rechaza: solo anexado |
| antes de insertar una venta | `id`, `seq` y nº de operación no existen (cierra `INSERT OR REPLACE`) |
| antes de insertar un renglón | no existe; su posición no pasa de `line_count`; y la suma de importes no pasa del total de su venta |
| antes de insertar un movimiento | `venta` lleva `sale_id` de una venta con esa pieza y esa cantidad; ningún otro tipo lo lleva |

### Reglas de datos
- **Importe:** `redondeo(milésimas × centavos ÷ 1000)`, medio centavo hacia arriba, con `BigInt`: el máximo posible no cabe exacto en un número normal. El total es la suma de importes ya redondeados; más de $999,999.99 se rechaza.
- **Nota:** hasta 100 piezas distintas. Agregar suma 1 a su renglón. Vacía no se cobra.
- **Folio:** el mayor entre las ventas y `app_meta.folio_floor`, más 1, dentro de la transacción. Al restaurar en la misma PC, `folio_floor` conserva el mayor folio usado; en una PC nueva sigue el del respaldo.
- **Precio que cambió:** la pantalla envía el del catálogo que vio. Si ya es otro, o la pieza se desactivó o ya no alcanza, responde `changed` con los datos actuales de todas las piezas y no guarda nada; la nota se actualiza y dice qué cambió, con las mismas reglas. El precio que fijó el administrador se respeta; debe ser mayor que cero, como en el catálogo.
- **Día:** el de la PC (medianoche a medianoche, hora local), calculado en el main.
- **Nº de operación:** se quitan espacios a los lados; después, solo 6 a 12 cifras. El valor rechazado no va al log ni a la bitácora.
- **Repetido:** el mismo `id` con lo mismo responde `ok` con su folio, sin guardar otra; con algo distinto, `already-saved`.

### Canales IPC
| Canal | Permiso | Entrada | Salida (`data`) |
|---|---|---|---|
| `sale:quote` | `sales.sell` | `{productIds (≤ 100)}` | por pieza: código, nombre, unidad, existencia, activa y precio; el costo, solo con `sales.discount` |
| `sale:complete` | `sales.sell` | `{id, lines: [{productId, quantity, seenPriceCents}], payment}`; `payment` = `{method:'efectivo', received}` o `{method:'tarjeta', operationNumber}` | `ok {folio, totalCents, changeCents}` · `invalid {fields, lines}` · `changed {products}` · `operation-used {folio}` · `already-saved` |
| `sale:complete-discounted` | `sales.discount` | igual, con `priceCents` opcional por renglón | igual |
| `sale:mine` | `sales.sell` | `{before?}` | mis ventas de hoy (≤ 50, con sus renglones), `next`, totales del día |
| `sale:list` | `sales.read-all` | `{day, before?}` o `{search}` | ventas (≤ 50, con sus renglones), `next`, totales del día |

- `sale:complete` no admite un precio distinto: es entrada inválida. El intento por el canal de descuento queda en la bitácora como acceso denegado (CA11).
- `operation-used` devuelve solo el folio, que un empleado puede dar al administrador; nada más de esa venta.
- Un empleado que abre «Ventas» usa `sale:mine`; no hay parámetro para pedir las de otra persona o de otro día (CA10).
- `backup:open` y `setup:open-backup`: `brings` y `now` ganan `sales`. Un respaldo anterior a `0005` trae 0.

### Qué ve cada rol
| Pantalla / elemento | admin | empleado | Test |
|---|---|---|---|
| Mostrador, cobro y venta terminada | ✓ | ✓ | e2e `sales.e2e.ts` |
| Cambiar el precio en la nota y ver el aviso de costo | ✓ | — (no está en el DOM) | e2e `access.e2e.ts` |
| «Ventas»: todas, por día y con búsqueda | ✓ | — | e2e `access.e2e.ts` |
| «Mis ventas de hoy» | — | ✓ | e2e `sales.e2e.ts` |

### Pantallas y estados (`design.md`, c1)
| Pantalla | Estados | Accesibilidad medible |
|---|---|---|
| Mostrador | vacía · con piezas · problema de existencia · precio que cambió · más de 8 renglones | «Agregar» nombra su pieza y anuncia «Balatas delanteras: 2 en la nota. Total $378.00»; al quitar, el foco va al renglón siguiente |
| Cobro | efectivo · falta · tarjeta · error · nº ya usado · guardando · falla | foco inicial en el importe o el nº; cambio con `aria-live="polite"`; errores con `aria-describedby` |
| Venta terminada | con cambio · exacto · tarjeta | foco en el título, que dice el folio; «Nueva nota» lleva a buscar |
| Ventas | hoy · otro día · sin ventas · búsqueda sin resultado · «Ver más» | renglones como radios en `fieldset`; totales en una lista de definiciones |

**Nota sin cobrar (CA8):** vive en el marco de la app y sobrevive al cambio de sección. Al volver y al pulsar «Cobrar»
se pide `sale:quote`. «Salir» y cerrar la ventana preguntan «¿Descartar la nota sin cobrar?»; el cierre se detiene con
`beforeunload`, sin canal nuevo. La pantalla «Restaurar» avisa si hay una nota sin cobrar. Con el cobro en curso no se
cambia de sección. Si Windows se apaga, la nota se pierde; la venta ya guardada no.

## Estrategia de pruebas
- **Unitarias:** `money.test.ts` (redondeo y máximos), `sales-rules.test.ts`, `audit-text.test.ts`, `policy.test.ts`.
- **Integración con `node:sqlite`:** `migrations.test.ts`, `sales-service.test.ts` (falla en cada paso → nada guardado; folio; repetido), `sales-queries.test.ts` (cambio de día, dueño, búsqueda), `sales-channels.test.ts`, `access.test.ts`, `privacy.test.ts`, `backup-file.test.ts`, `restore-service.test.ts`.
- **Rendimiento:** `sales-performance.test.ts` con 5,000 productos, 100,000 movimientos y 50,000 ventas; en CI, el triple, como en la 003.
- **e2e (Electron):** `sales.e2e.ts`: venta solo con teclado y venta solo con ratón, con axe; dos pasadas; carpeta de datos propia.
- **Diseño:** `evaluate.mjs` con los `criterios*.json` sobre la vista de diseño.

## Modelo de amenazas
Flujo: usuario → renderer → preload → registro IPC (emisor, permiso, zod) → servicio de ventas → SQLite. Actores:
empleado que quiere quedarse dinero; administrador que quiere ocultar una venta; renderer comprometido.

| ID | Amenaza (STRIDE) | Categoría OWASP | Componente | Control | Test |
|---|---|---|---|---|---|
| TM1 | Elevación: vender sin sesión, o a otro precio siendo empleado | A01:2025 | registro IPC, `policy.ts` | Permiso por canal; el precio lo pone el main; el intento queda en la bitácora | `access.test.ts` · `sales-channels.test.ts` · e2e `access.e2e.ts` |
| TM2 | Divulgación: el empleado ve ventas ajenas o de otro día | A01:2025 | `sale:mine`, `sale:list` | `sale:mine` no recibe persona ni fecha; `sale:list` solo admin | `sales-queries.test.ts` · `access.test.ts` |
| TM3 | Manipulación: cambiar, borrar o reemplazar una venta | A08:2025 | base de datos | Triggers; ningún canal lo ofrece | `migrations.test.ts` |
| TM4 | Repudio: negar una venta o un descuento | A09:2025 | servicio, `audit_events` | Actor de la sesión del main; venta y evento en la misma transacción | `sales-service.test.ts` |
| TM5 | Manipulación: importes o cantidades falsos desde la pantalla | A06:2025 | esquemas, servicio | El main lee precio y existencia y calcula todo; `CHECK` en la base | `sales-service.test.ts` · `sales-channels.test.ts` |
| TM6 | Manipulación: repetir un cobro | A08:2025 | `sale:complete` | `id` único por nota | `sales-service.test.ts` · e2e `sales.e2e.ts` |
| TM7 | Divulgación: nº de tarjeta escrito como nº de operación, o importes en el log | A09:2025 | reglas, logger | Máximo 12 cifras; lo rechazado no se guarda ni se anota | `sales-rules.test.ts` · `privacy.test.ts` |
| TM8 | DoS: notas enormes o listas sin límite | A06:2025 | esquemas, consultas | 100 renglones y 50 ventas por página | `sales-channels.test.ts` · `sales-performance.test.ts` |
| TM9 | Inyección: texto con instrucciones en la búsqueda de ventas | A05:2025 | consultas, pantallas | SQL con parámetros; solo folio o cifras | `sales-channels.test.ts` |

Casos de abuso → TM1 (CA11), TM2 (CA10), TM3 (CA12), TM5, TM7 y TM8 (CA13). RS3.a y RS3.b siguen mitigadas: los
canales nuevos entran en la matriz y en `access.test.ts`.

## Trazabilidad
| Criterio de aceptación | Cambio(s) | Test(s) |
|---|---|---|
| CA1: buscar y agregar | `counter-screen`, `sales-rules`, catálogo y ficha | `sales-rules.test.ts` · e2e `sales.e2e.ts` · evaluate.mjs con `criterios.json` · verificación manual: Mostrador a 1366 y 1920 px contra `c1-mostrador.html` |
| CA2: importes y total exactos | `money`, `sales-rules` | `money.test.ts` · `sales-rules.test.ts` · e2e `sales.e2e.ts` |
| CA3: sin existencia no se vende | `sales-rules`, `sales-service` | `sales-service.test.ts` · e2e `sales.e2e.ts` · evaluate.mjs con `criterios-problema.json` |
| CA4: efectivo y cambio | `sales-rules`, `payment-panel` | `sales-rules.test.ts` · e2e `sales.e2e.ts` · evaluate.mjs con `criterios-efectivo.json` · verificación manual: contra `c1-efectivo.html` |
| CA5: tarjeta y nº de operación | `sales-service`, `payment-panel` | `sales-service.test.ts` · e2e `sales.e2e.ts` · evaluate.mjs con `criterios-tarjeta.json` · verificación manual: contra `c1-tarjeta.html` |
| CA6: folio, existencia y todo o nada | `0005`, `sales-service`, `stock-queries` | `sales-service.test.ts` · `stock-queries.test.ts` · e2e `sales.e2e.ts` (doble clic) |
| CA7: descuento del administrador | `price-dialog`, `sales-service` | `sales-service.test.ts` · e2e `sales.e2e.ts` |
| CA8: la nota se conserva | `use-note`, `app-shell` | e2e `sales.e2e.ts` (sección, «Salir», cerrar y precio que cambió) |
| CA9: ventas del día | `sales-queries`, `sales-screen` | `sales-queries.test.ts` · e2e `sales.e2e.ts` · verificación manual: contra `c1-ventas.html` |
| CA10 (abuso): solo las suyas de hoy | `sale:mine`, `policy.ts` | `sales-queries.test.ts` · `access.test.ts` · e2e `access.e2e.ts` |
| CA11 (abuso): precio distinto o sin sesión | `policy.ts`, canales | `access.test.ts` · `sales-channels.test.ts` · e2e `access.e2e.ts` |
| CA12 (abuso): la venta no cambia | triggers, copia de datos | `migrations.test.ts` · `sales-queries.test.ts` (tras renombrar y cambiar precio) |
| CA13 (abuso): datos inválidos | esquemas, `sales-rules` | `sales-channels.test.ts` · `sales-rules.test.ts` · `privacy.test.ts` · e2e `sales.e2e.ts` |
| CA14: bitácora | `sales-service`, `audit-text` | `sales-service.test.ts` (si falla el evento no hay venta) · `audit-text.test.ts` · e2e `sales.e2e.ts` |
| CA15: ventas al restaurar | `backup-file`, `restore-service`, `restore-screen` | `backup-file.test.ts` · `restore-service.test.ts` · e2e `backups.e2e.ts` |
| TM1: sin permiso | `policy.ts`, canales | `access.test.ts` · e2e `access.e2e.ts` |
| TM2: ventas ajenas | `sales-queries` | `sales-queries.test.ts` |
| TM3: ventas alteradas | triggers | `migrations.test.ts` |
| TM4: repudio | `sales-service` | `sales-service.test.ts` |
| TM5: importes falsos | `sales-service` | `sales-service.test.ts` · `sales-channels.test.ts` |
| TM6: cobro repetido | `sales-service` | `sales-service.test.ts` |
| TM7: tarjeta o importes en registros | `sales-rules`, logger | `sales-rules.test.ts` · `privacy.test.ts` |
| TM8: volumen | esquemas, consultas | `sales-channels.test.ts` · `sales-performance.test.ts` |
| TM9: instrucciones en la búsqueda | `sales-queries` | `sales-channels.test.ts` |
| RNF: < 300 ms y < 500 ms (p95) | índices, consultas | `sales-performance.test.ts` |
| RNF: WCAG 2.2 AA, teclado y ratón | pantallas | e2e `sales.e2e.ts` con axe · e2e `no-shortcuts.e2e.ts` |
| RNF: sin red | — | e2e `offline.e2e.ts` |
| RNF: importes exactos | `money` | `money.test.ts` |
| RNF: actualizar desde v0.7.0 conserva los datos | `0005` | `migrations.test.ts` con `schema-4.sqlite` · verificación manual: instalar sobre v0.7.0 (prueba de entrega) |

## Observabilidad
- **Logs nuevos** (`info`; `actorId`, `operationId`, `targetId`): `sale.completed` con `method` y `lines`. Rechazos (`warn`): `sale.rejected` con `reason`, sin valores.
- **Evento de auditoría** `sale.completed`, en la transacción; `target_name` = folio. Detalle: `{totalCents, method, operationNumber?, lines, discounts?: [{code, name, from, to}]}`. Test: `sales-service.test.ts` y `audit-text.test.ts`.
- **Métricas y alertas:** ninguna nueva; «Por surtir» se actualiza solo al bajar la existencia.
- **Verificación después de entregar:** una venta de prueba aparece en «Ventas», en el historial de la pieza y en «Bitácora», y `logs/app.log` no trae `ipc.failed`.

## Rollout
- **Feature flag:** ninguno; es una app local y se entrega con el instalador.
- **Orden:** la migración `0005` corre al abrir, con respaldo `esquema-4` antes.
- **Compatibilidad:** la 0.7.0 no abre una base ya migrada. Un respaldo de la 0.7.0 o anterior sí se restaura en la nueva.
- **Rollback:** reinstalar 0.7.0 y restaurar el respaldo `esquema-4`. **Se pierden las ventas hechas desde la actualización**: se anotan antes. Más vale corregir hacia adelante.
- **Qué vigilar:** `db.migration.failed`, `ipc.failed` y `sale.rejected` en el log.
- **Versión propuesta:** 0.8.0.

## Impacto en arquitectura
- `docs/architecture.md`: módulos `sales`, entidades de `0005`, permisos, canales y nota en memoria.
- `docs/security.md`: matriz y dato «ventas». `docs/observability.md`: evento y logs. `docs/deployment.md`: volver de 0.8.0 a 0.7.0. `docs/roadmap.md`: Barra replanteada.
- ADR nuevos: ninguno.

## Decisiones
| Decisión | Opciones | Elegida y motivo |
|---|---|---|
| Dónde vive la nota sin cobrar | en la base · en la ventana | En la ventana: la spec la descarta al cerrar, y la base solo guarda ventas reales |
| Descuento | un canal con precio opcional · dos canales | Dos: la guarda por rol lo rechaza y lo anota sin código propio (como `catalog:search-inactive`) |
| Folio | contador aparte · mayor + 1 | Mayor + 1 en la transacción: un fallo no lo gasta; `folio_floor` evita repetirlo al restaurar |
| Movimiento de la venta | tabla aparte · `sale_id` en el movimiento | `sale_id`: el historial sigue siendo uno y suma igual |
| Datos de la pieza | leerlos del catálogo · copiarlos al renglón | Copiarlos: la venta no cambia después (CA12) |
| Cierre de la ventana | canal nuevo · `beforeunload` | `beforeunload`; se comprueba con un e2e al principio y, si no basta, se detiene la tarea |
| Ventas en «Restaurar» | dejarlo · mostrarlas | Mostrarlas (decisión del usuario, 2026-12-29) |

## Riesgos y mitigaciones
| Riesgo | Mitigación |
|---|---|
| La migración falla con datos reales | Respaldo previo y transacción; pruebas con las bases de todas las versiones |
| Existencias sin contar el primer día: no se puede vender | Se avisa en la entrega y en el CHANGELOG: contar antes de empezar |
| El nº de operación real tiene otro largo | Confirmarlo con un comprobante antes de entregar; el límite está en un solo módulo y en un `CHECK` de la migración, así que debe confirmarse **antes** de liberar `0005` |
| Los e2e suponen que el inicio es «Catálogo» | Ajustar la ayuda común de los e2e antes que las pantallas |
| Reloj de la PC mal puesto | La venta queda en el día que diga la PC; el folio conserva el orden real |
