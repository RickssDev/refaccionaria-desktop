---
spec: 004-existencias
status: approved   # aprobado por el usuario 2026-12-22, corregido tras /analyze (ronda 1)
constitution_version: 1.0.0
created: 2026-12-22
---

# Plan · 004 Existencias

> La constitución sigue en `draft`: este Constitution Check se hizo contra la versión 1.0.0 sin aprobar.

## Enfoque técnico
La migración `0004` añade una tabla de **movimientos solo anexados** y, en cada producto, su unidad,
su mínimo y la existencia guardada. La existencia la escribe la propia base al insertar un
movimiento, y otros triggers rechazan cualquier escritura que no salga de uno, también al reemplazar
un producto: P14 se cumple aunque falle el código. Un servicio de **existencias** en el main calcula el cambio, actualiza el costo y anexa
los eventos en una sola transacción. Las cantidades son enteros en milésimas, igual que el dinero va
en centavos. Las pantallas siguen c2 y su "Pendiente del evaluador", sin dependencias nuevas. Una
prueba de concepto con 5,000 productos y 100,000 movimientos dio p95 de 2 ms al buscar
(2026-12-22).

## Constitution Check
| Principio | Resultado | Justificación / ajuste | Cómo se verifica |
|---|---|---|---|
| P1 Ninguna implementación sin spec aprobada | ✅ | Spec 004 y `design.md` aprobados; commits `feat(004): T0xx …` | manual: `python .ai/bin/aidd.py drift` en `/review` |
| P2 Test primero | ✅ | Cada tarea de comportamiento empieza por su test | manual: orden de tareas en `/implement` |
| P3 Dependencias verificadas y registradas | ✅ | Ninguna dependencia nueva | test: `test/repo/dependencies.test.ts` |
| P4 Secretos fuera del repositorio | ✅ | La spec no maneja secretos | test: `gitleaks detect` en `/implement` y CI |
| P5 Arquitectura con ADR | ✅ | «Movimiento de inventario» ya está en `architecture.md`; sin ADR nuevo | manual: `/analyze` y `/review` |
| P6 Entrega solo con aprobación humana | ➖ | Lo aplica `/release` | — |
| P7 Respaldo antes de cambiar la base | ✅ | `0004` pasa por el migrador, que respalda antes | test: `migrations.test.ts` (respaldo `esquema-3`) |
| P8 Migraciones versionadas y compatibles | ✅ | `0004-existencias.sql` solo crea y añade columnas; las anteriores no se tocan | test: `migrations.test.ts` (base vacía y `schema-1`, `schema-2` y `schema-3`) |
| P9 Autorización en el proceso main, por rol | ✅ | Permiso nuevo `stock.manage` (admin) en los canales nuevos | test: `access.test.ts` · e2e: `access.e2e.ts` |
| P10 Entrada validada, consultas parametrizadas | ✅ | Esquemas zod estrictos; SQL fijo con parámetros | lint: regla de SQL · test: `stock-channels.test.ts` |
| P11 Electron endurecido | ✅ | Dos funciones nuevas en la lista cerrada del preload | e2e: `security.e2e.ts` |
| P12 100 % offline | ✅ | Nada usa red | e2e: `offline.e2e.ts` incluye un movimiento |
| P13 Dinero en centavos enteros | ✅ | El costo usa `money.ts`; no se multiplica cantidad por costo en esta spec | test: `stock-service.test.ts` · lint: `toFixed` y `parseFloat` |
| P14 Existencias solo por movimientos | ✅ | Triggers: la existencia solo toma el valor del último movimiento, nunca negativa; ningún `UPDATE` del código la nombra | test: `migrations.test.ts` y `stock-service.test.ts` · test: `test/repo/stock-writes.test.ts` (ningún código de producción escribe la existencia ni usa `OR REPLACE`; con control positivo y negativo) |
| P15 Auditoría de lo que mueve dinero o inventario | ✅ | `stock.entry` y `stock.adjusted` con antes → después; costo en `product.price-changed`; todo en la misma transacción | test: `stock-service.test.ts` |
| P16 Logs locales sin datos sensibles | ✅ | Los logs llevan ids y tipo; nunca cantidades, costos ni notas | test: `privacy.test.ts` |
| P17 Sin datos de tarjeta | ➖ | La spec no toca cobros | — |
| P18 Costo cero | ✅ | Sin licencias ni servicios | manual: `/review` |
| P19 Vulnerabilidades y modelo de amenazas | ✅ | Modelo abajo. `pnpm audit` del 2026-12-22: ninguna alta ni crítica (3 moderadas y 1 baja en herramientas de desarrollo) | test: SCA en CI |
| P20 Contrato entre renderer y main | ✅ | Canales, tipos y esquemas solo en `src/shared` | test: `pnpm typecheck` · e2e: `security.e2e.ts` |
| P21 Accesibilidad y teclado | ✅ | Consultar, registrar y ver el historial sin ratón, con `F6`, `F7` y `F8` visibles | e2e: `stock.e2e.ts` sin ratón y con axe |
| P22 La interfaz usa solo el sistema de diseño | ✅ | La primera tarea aplica los tokens y componentes de `design.md` | lint: stylelint · test: `design-tokens.test.ts` · test: `evaluate.mjs` con los dos `criterios*.json` |

## Cambios por módulo
| Módulo | Cambio | Riesgo |
|---|---|---|
| `docs/design/system.md`, `docs/design/system.html`, `src/renderer/styles/tokens.css` | `--col-stock`, `--col-years` y componentes de `design.md` | bajo |
| `migrations/0004-existencias.sql` (nuevo), `test/fixtures/schema-3.sqlite` (nuevo) | Movimientos, columnas y triggers; base de v0.3.0 con datos ficticios | alto: hay bases con datos |
| `src/shared/domain/quantity.ts` (nuevo) | Único módulo que lee y escribe cantidades: `parseQuantity`, `formatQuantity`, `quantityToInput` | medio |
| `src/shared/domain/stock-rules.ts` (nuevo) | Tipos de movimiento, validación por campo y cuenta «Hay / cambio / Quedarán»; la usan el servicio y la pantalla | alto |
| `src/shared/domain/catalog-rules.ts` | Unidad y mínimo en la captura del producto | medio |
| `src/main/stock/stock-service.ts` (nuevo), `src/main/stock/stock-queries.ts` (nuevo) | Registrar un movimiento; historial paginado | alto |
| `src/main/catalog/catalog-context.ts` | Acepta también las acciones `stock.*` (mismo actor, evento y log) | bajo |
| `src/main/catalog/catalog-queries.ts` | Existencia, unidad, mínimo, «por surtir» y último movimiento | medio |
| `src/main/catalog/products-service.ts` | Guarda unidad y mínimo; rechaza cambiar la unidad con movimientos | medio |
| `src/shared/access/policy.ts`, `src/shared/ipc/channels.ts`, `src/shared/schemas/catalog.ts`, `src/shared/schemas/stock.ts` (nuevo), `src/preload/index.ts` | Permiso, 2 canales, esquemas y API | medio |
| `src/main/ipc/channels/stock.ts` (nuevo), `src/main/ipc/channels/catalog.ts`, `src/main/bootstrap.ts` | Canales y cableado; el último movimiento solo se entrega al admin | medio |
| `src/renderer/stock/` (nuevo): `movement-screen.tsx`, `movement-history.tsx`, `stock-amount.tsx` | Captura, historial y existencia con su texto | medio |
| `src/renderer/catalog/catalog-screen.tsx`, `piece-row.tsx`, `product-sheet.tsx`, `product-form.tsx` | Columna «Hay», `F6`–`F8`, ficha con historial, unidad y mínimo, aviso al desactivar | medio |
| `src/renderer/audit/audit-text.ts` | Textos de los eventos nuevos | bajo |
| `src/renderer/styles/base.css`, `src/renderer/design-preview/main.tsx` | Estilos con tokens; vistas del catálogo y del movimiento | bajo |
| `src/main/catalog/test-support.ts`, `e2e/helpers/catalog-data.ts`; `e2e/stock.e2e.ts` (nuevo); `access`, `offline`, `catalog` y `product-form` | Datos y flujos nuevos | medio |
| `test/repo/stock-writes.test.ts` (nuevo) | Ningún código de producción escribe la existencia (P14) | bajo |
| `e2e/packaged.e2e.ts` | El caso «ELECTRON_RUN_AS_NODE» usa una carpeta temporal | medio: hoy abre la carpeta real |
| `src/main/privacy.test.ts` y el resto de tests con productos literales | Unidad y mínimo en sus datos | bajo |
| `docs/architecture.md`, `docs/security.md`, `docs/observability.md`, `docs/deployment.md`, `docs/roadmap.md` | Ver Impacto en arquitectura | bajo |

## Contratos y datos

### Migración `0004-existencias.sql` (expand)
```sql
ALTER TABLE products ADD COLUMN unit TEXT NOT NULL DEFAULT 'pieza' CHECK (unit IN ('pieza','litro','metro'));
ALTER TABLE products ADD COLUMN min_milli INTEGER CHECK (min_milli BETWEEN 1 AND 99999000);      -- NULL = sin mínimo
ALTER TABLE products ADD COLUMN stock_milli INTEGER CHECK (stock_milli BETWEEN 0 AND 99999000);  -- NULL = «Sin contar»

CREATE TABLE stock_movements (
  seq INTEGER PRIMARY KEY AUTOINCREMENT CHECK (seq > 0),   -- orden real, aunque cambie el reloj de la PC
  id TEXT NOT NULL UNIQUE,                   -- lo genera la captura: confirmar dos veces no duplica (CA7)
  product_id TEXT NOT NULL REFERENCES products(id),
  kind TEXT NOT NULL,                        -- entrada | conteo | merma | uso | otro; el objetivo 3 añade más
  change_milli INTEGER NOT NULL,
  before_milli INTEGER NOT NULL,
  after_milli INTEGER NOT NULL CHECK (after_milli BETWEEN 0 AND 99999000),
  cost_cents INTEGER CHECK (cost_cents BETWEEN 0 AND 99999999),
  note TEXT,
  actor_user_id TEXT NOT NULL REFERENCES users(id),
  actor_name TEXT NOT NULL,                  -- nombre en ese momento
  occurred_at INTEGER NOT NULL,
  CHECK (after_milli = before_milli + change_milli)
) STRICT;                                    -- + índice (product_id, seq DESC)
```
| Trigger | Qué garantiza |
|---|---|
| antes de insertar un movimiento | el `id` y el `seq` no existen (cierra `INSERT OR REPLACE`, que se salta el trigger de borrado); `before_milli` es la existencia actual (0 si «Sin contar»); sin fracciones por pieza |
| después de insertar un movimiento | escribe `stock_milli = after_milli` en el producto |
| al actualizar o borrar un movimiento | se rechaza: solo anexado |
| al actualizar `stock_milli` | solo admite el valor del último movimiento |
| al insertar un producto | se rechaza si trae existencia, o si reemplazaría (por `id` o por código) a uno con movimientos |
| al cambiar el `id` de un producto | se rechaza |
| al cambiar `unit` con existencia ya contada | se rechaza |

Todos se comprobaron con las pruebas de concepto del 2026-12-22 (la segunda, tras A1 y A11), también que los productos anteriores
quedan por pieza, sin mínimo y «Sin contar». `kind` no lleva `CHECK`: SQLite no permite ampliarlo
sin rehacer la tabla; lo limitan zod y el servicio.

### Reglas de datos
- **Cantidad escrita:** dígitos, punto decimal con hasta tres cifras y comas de miles bien colocadas. «2,5» se rechaza: «Usa punto para los decimales: 2.5». Por pieza, «2.0» vale 2 y «2.5» se rechaza. Máximo 99,999.
- **Máximo de existencia:** el mismo, 99,999; una entrada que lo pase se rechaza en su campo.
- **Cantidad mostrada:** sin ceros sobrantes y con singular: «1 pieza», «12 piezas», «3.5 litros», «0.25 metros».
- **Mínimo:** vacío o mayor que cero, con las reglas de la unidad elegida. «Por surtir» = agotado, o existencia ≤ mínimo; «Sin contar» nunca cuenta.
- **Conteo:** cambio = contado − existencia; con «Sin contar», la existencia previa es 0. Puede ser 0 y también se registra.
- **Merma, uso y otro:** salidas mayores que cero y hasta lo que hay. Sin contar no hay de dónde sacar: «Esta pieza no se ha contado. Haz primero un conteo.»
- **Entrada de una pieza «Sin contar»:** `confirm` con «Esta pieza no se ha contado: quedará en 6 piezas. Si ya había más, haz primero un conteo.»; un segundo «Guardar» sin cambios la acepta.
- **Primer movimiento:** en la captura «Hay» dice «Sin contar»; en el historial y la bitácora se lee «sin contar → 12». La base guarda 0 como existencia previa.
- **Nota:** hasta 200 caracteres; obligatoria en «Otro». El costo solo se admite en una entrada: con otro tipo, `INVALID_INPUT`.
- **Costo:** si viene y es distinto, actualiza el del producto y deja además `product.price-changed`. Si supera el precio, `confirm`, como en el alta (003). Si coinciden los dos avisos, se muestran juntos.
- **Textos largos:** la pantalla no recorta; avisa en su campo con las mismas reglas que el servicio. zod es solo el tope contra abuso (1,000 caracteres).

### Canales IPC
| Canal | Permiso | Entrada | Salida (`data`) |
|---|---|---|---|
| `stock:save-movement` (nuevo) | `stock.manage` | `{id, productId, accepted, movement}`; `movement` = `{kind:'entrada', quantity, cost, note}` o `{kind:'conteo'\|'merma'\|'uso'\|'otro', quantity, note}` | `ok {stockMilli}` · `invalid {fields}` · `confirm {warnings}` (`cost-above-price`, `not-counted`) · `inactive` · `already-saved` |
| `stock:history` (nuevo) | `stock.manage` | `{productId, before?}` | `{movements (≤ 50), next}` |
| `catalog:search` | `catalog.read` | + `low?: boolean` | cada pieza + `unit, stockMilli, minMilli, lastMovement`; + `lowTotal` |
| `catalog:search-inactive` | `catalog.manage` | sin `low`: enviarlo es `INVALID_INPUT` | igual que `catalog:search` |
| `catalog:get` | `catalog.read` | igual | producto + los mismos campos |
| `catalog:create-product`, `catalog:update-product` | `catalog.manage` | `product` + `unit, minimum` (texto) | igual; `fields` + `unit, minimum` |

- **Repetido:** si `id` ya existe con el mismo producto, tipo, cantidad, costo y nota, responde `ok` con la existencia actual sin registrar nada. Si algo difiere, `already-saved`, también sin registrar: «Ese movimiento ya se había guardado con otros datos. Revísalo en Movimientos; si está mal, registra un ajuste.» La captura genera el `id` (UUID aleatorio de la ventana, validado por zod) al abrirse y otro tras cada respuesta que cierre el guardado; el orden lo da `seq`, no el `id`.
- `lowTotal` respeta el texto, la moto y la categoría, con `low` o sin él: es cuántas de las piezas buscadas están por surtir.
- `lastMovement` (`{kind, at}`) llega como `null` a quien no tiene `stock.manage`: es parte del historial (CA11).
- `before` y `next` son el `seq` del último movimiento visto. En el historial, `beforeMilli` es `null` en el primer movimiento del producto.

### Qué ve cada rol
| Pantalla / elemento | admin | empleado | Test |
|---|---|---|---|
| «Hay», «Agotado», «Sin contar», «Por surtir», `F6`, mínimo y precio por unidad | ✓ | ✓ | e2e `stock.e2e.ts` |
| «Entrada» `F7`, «Ajuste» `F8`, historial y último movimiento | ✓ | — (no están en el DOM; el atajo no hace nada) | e2e `access.e2e.ts` |
| Unidad y mínimo en alta y edición | ✓ | — (no abre esas pantallas) | e2e `access.e2e.ts` |
| Llamar los canales de `stock.manage` desde la consola | permitido | `FORBIDDEN` y bitácora | e2e `access.e2e.ts` |

### Pantallas y estados (`design.md`, c2)
| Pantalla | Estados | Accesibilidad medible |
|---|---|---|
| Catálogo | normal · por surtir · agotado · sin contar · filtro «Por surtir» (y vacío) · inactivos (sin `F6`) | «Hay 12 piezas» en la descripción del renglón; total en `role="status"`; `F6` conserva texto, moto y categoría y lleva el foco a buscar |
| Captura | entrada · conteo · salida · errores · aviso de costo · guardando · producto inactivo | radios en `fieldset`; foco inicial en la cantidad; «Quedarán» con `aria-live="polite"`; errores con `aria-describedby`; al cambiar «Qué pasó» se conserva lo escrito |
| Ficha | con y sin movimientos · «Ver más» · inactiva (historial sin acciones) | historial como lista con título `h2`; «3 → 2» se lee «había 3, quedó 2» |
| Alta y edición | unidad editable · unidad fija con su motivo | motivo asociado al campo |

**«Por surtir» con otros filtros:** el título es siempre «Por surtir»; con moto, el resumen la nombra
(«3 productos por surtir para Italika FT150 2020») y se conservan «Quitar moto» y el grupo
«Universal». Pasar a inactivos (`Alt+I`) quita el filtro; en inactivos no hay `F6`.

Al guardar se vuelve al lugar de partida con el foco en la pieza y el aviso «Entrada guardada: Llanta
trasera. Hay 8 piezas.» Si la pieza ya no cumple el filtro, el foco va a buscar. Salir con cambios
pregunta con la misma guarda de la 003 (`LeaveGuard`).

## Estrategia de pruebas
- **Unitarias:** `quantity.test.ts` (ida y vuelta, comas, decimales, máximos, singular), `stock-rules.test.ts` (cada tipo y sus límites), `catalog-rules` por `products-service.test.ts`, `audit-text.test.ts`, `policy.test.ts`.
- **Integración con `node:sqlite`:** `migrations.test.ts`, `stock-service.test.ts` (incluye una secuencia larga de movimientos variados: suma = existencia), `stock-queries.test.ts`, `catalog-queries.test.ts`, `products-service.test.ts`, `stock-channels.test.ts`, `catalog-channels.test.ts`, `access.test.ts`, `privacy.test.ts`.
- **Rendimiento:** `catalog-performance.test.ts` suma 100,000 movimientos y mide también «Por surtir» y el historial: p95 < 100 ms en el main. `catalog.e2e.ts` mide con esa base, de la tecla al resultado, buscar, cambiar de categoría y `F6`: p95 < 300 ms cada uno. En CI, el triple, como en la 003.
- **e2e (Electron):** `stock.e2e.ts`, sin ratón y con axe, dos pasadas, con carpeta de datos propia.
- **Carpeta real de datos:** ningún e2e la abre. El caso empaquetado que la usaba pasa a una carpeta temporal, y la suite empaquetada se corre comparando la real antes y después.
- **Diseño:** `evaluate.mjs` sobre la vista de diseño: catálogo con `criterios.json`, captura con `criterios-movimiento.json` y ficha y alta con los de la 003.

## Modelo de amenazas
Flujo: usuario → renderer → preload → registro IPC (emisor, permiso, zod) → servicio de existencias →
SQLite. Límite de confianza: renderer → main. Actores: empleado que oculta un faltante; administrador
que quiere reescribir el historial; renderer comprometido.

| ID | Amenaza (STRIDE) | Categoría OWASP | Componente | Control | Test |
|---|---|---|---|---|---|
| TM1 | Elevación: un empleado o alguien sin sesión registra movimientos | A01:2025 | registro IPC, `policy.ts` | Permiso por canal, denegar por defecto, con registro | `access.test.ts` · e2e `access.e2e.ts` |
| TM2 | Divulgación: el empleado lee el historial por otro canal | A01:2025 | `stock:history`, `catalog:search`, `catalog:get` | Canal solo admin; `lastMovement` nulo sin permiso | `catalog-channels.test.ts` · `access.test.ts` |
| TM3 | Manipulación: cambiar la existencia sin movimiento, o editar, borrar o reemplazar uno | A08:2025 | base de datos | Triggers, también contra reemplazar el producto; ningún canal lo ofrece | `migrations.test.ts` · `stock-writes.test.ts` |
| TM4 | Repudio: negar o atribuir a otro un ajuste | A09:2025 | servicio, `audit_events` | Actor de la sesión del main; movimiento y evento en la misma transacción | `stock-service.test.ts` |
| TM5 | Manipulación: cantidades negativas, enormes, con fracción o costo en un ajuste, sin pasar por la pantalla | A06:2025 | esquemas, servicio, `CHECK` | El main repite las reglas; la base rechaza lo que se escape | `stock-service.test.ts` · `stock-channels.test.ts` |
| TM6 | Manipulación: instrucciones de base de datos o marcado en la nota | A05:2025 | servicio, pantallas | SQL con parámetros; React escapa; CSP estricta | `stock-channels.test.ts` · e2e `stock.e2e.ts` |
| TM7 | Manipulación: repetir un guardado para duplicar una entrada | A08:2025 | `stock:save-movement` | `id` único por captura | `stock-service.test.ts` · e2e `stock.e2e.ts` |
| TM8 | DoS: textos enormes o historiales sin límite | A06:2025 | esquemas, consultas | Topes de longitud; 50 por página | `stock-channels.test.ts` · `catalog-performance.test.ts` |
| TM9 | Divulgación: cantidades, costos o notas en el log | A09:2025 | servicio, logger | Los logs solo llevan ids y tipo | `privacy.test.ts` |

Casos de abuso de la spec → TM1 y TM2 (CA11), TM3 y TM7 (CA7), TM5, TM6 y TM8 (CA6, CA12). Quien
copie o edite el archivo de la base fuera de la app queda fuera de este modelo (la base sin cifrar es un riesgo conocido en `docs/security.md`).
RS3.a y RS3.b siguen mitigadas: los canales nuevos entran en la matriz y en `access.test.ts`.

## Trazabilidad
| Criterio de aceptación | Cambio(s) | Test(s) |
|---|---|---|
| CA1: existencia y precio por unidad a la vista | `catalog-queries`, `stock-amount`, `piece-row`, `product-sheet` | `catalog-queries.test.ts` · `quantity.test.ts` · e2e `stock.e2e.ts` · evaluate.mjs con `criterios.json` · verificación manual: Catálogo a 1366 y 1920 px contra `candidatos/c2-catalogo.html` |
| CA2: unidad y mínimo; duplicar; unidad fija | `catalog-rules`, `products-service`, `product-form`, trigger | `products-service.test.ts` · `migrations.test.ts` · e2e `product-form.e2e.ts` |
| CA3: entrada y vuelta al mismo lugar | `stock-service`, `movement-screen`, `catalog-screen` | `stock-service.test.ts` · e2e `stock.e2e.ts` (desde catálogo y ficha) · evaluate.mjs con `criterios-movimiento.json` · verificación manual: Captura a 1366 y 1920 px contra `candidatos/c2-movimiento.html` y las correcciones del acta |
| CA4: el costo pasa a ser el último; aviso | `stock-service`, `movement-screen` | `stock-service.test.ts` · e2e `stock.e2e.ts` |
| CA5: ajustes con motivo y resultado previo | `stock-rules`, `stock-service`, `movement-screen` | `stock-rules.test.ts` · `stock-service.test.ts` · e2e `stock.e2e.ts` |
| CA6: cantidades inválidas y exactas | `quantity`, `stock-rules`, `CHECK` | `quantity.test.ts` · `stock-rules.test.ts` · `stock-service.test.ts` · e2e `stock.e2e.ts` |
| CA7 (abuso): inmutable y sin duplicados | triggers, `stock-service`, `use-single-run` | `migrations.test.ts` · `stock-service.test.ts` · e2e `stock.e2e.ts` (doble `Ctrl+G`) |
| CA8: historial completo que cuadra | `stock-queries`, `movement-history` | `stock-queries.test.ts` · `stock-service.test.ts` (suma = existencia) · e2e `stock.e2e.ts` |
| CA9: «Por surtir» | `catalog-queries`, `catalog-screen` | `catalog-queries.test.ts` · e2e `stock.e2e.ts` |
| CA10: desactivar con existencia | `product-sheet`, `stock-service` | `stock-service.test.ts` (`inactive`; se conserva al reactivar) · e2e `stock.e2e.ts` |
| CA11 (abuso): solo el admin mueve y ve el historial | `policy.ts`, canales | `access.test.ts` · `catalog-channels.test.ts` · e2e `access.e2e.ts` |
| CA12 (abuso): nota literal o rechazada | esquemas, `stock-rules`, pantallas | `stock-channels.test.ts` · e2e `stock.e2e.ts` |
| CA13: bitácora de cada movimiento | `stock-service`, `products-service`, `audit-text` | `stock-service.test.ts` (si falla el evento no hay movimiento) · `products-service.test.ts` · `audit-text.test.ts` · e2e `stock.e2e.ts` |
| TM1: mover sin permiso | `policy.ts`, canales | `access.test.ts` · e2e `access.e2e.ts` |
| TM2: historial por otro canal | canales del catálogo | `catalog-channels.test.ts` |
| TM3: existencia o movimientos alterados | triggers | `migrations.test.ts` · `test/repo/stock-writes.test.ts` |
| TM4: repudio | `stock-service` | `stock-service.test.ts` |
| TM5: datos incoherentes | `stock-service`, `CHECK` | `stock-service.test.ts` · `stock-channels.test.ts` |
| TM6: instrucciones o marcado | servicio, pantallas | `stock-channels.test.ts` · e2e `stock.e2e.ts` |
| TM7: guardado repetido | `stock-service` | `stock-service.test.ts` · e2e `stock.e2e.ts` |
| TM8: volumen | esquemas, consultas | `stock-channels.test.ts` · `catalog-performance.test.ts` |
| TM9: datos en el log | `stock-service` | `privacy.test.ts` |
| RNF: < 300 ms (p95) con 5,000 productos y 100,000 movimientos | consultas | `catalog-performance.test.ts` · e2e `catalog.e2e.ts` |
| RNF: WCAG 2.2 AA y teclado completo | pantallas | e2e `stock.e2e.ts` con axe y sin ratón |
| RNF: sin red | — | e2e `offline.e2e.ts` |
| RNF: costos exactos | `money` | `stock-service.test.ts` |
| RNF: actualizar desde v0.3.0 conserva los datos | `0004` | `migrations.test.ts` con `schema-3.sqlite` · verificación manual: instalar sobre v0.3.0 (prueba de entrega) |

## Observabilidad
- **Logs nuevos** (`info`; `actorId`, `operationId`, `targetId` y `kind`): `stock.entry`, `stock.adjusted`.
- **Eventos de auditoría**, en la transacción del movimiento (tipos en `src/shared/schemas/stock.ts`; `target_name` = «código · nombre»). Un error de captura no genera evento:
  - `stock.entry`: `{unit, changeMilli, beforeMilli, afterMilli, costCents?, note?}`.
  - `stock.adjusted`: `{reason: 'conteo' | 'merma' | 'uso' | 'otro', unit, changeMilli, beforeMilli, afterMilli, note?}`.
  - `beforeMilli` es `null` si estaba «Sin contar»: la bitácora lee «sin contar → 12 piezas».
  - `product.price-changed` si la entrada cambió el costo.
  - `product.updated` con los campos `unit` o `minimum`; `product.created` gana `unit` y `minMilli`. Los eventos anteriores, sin esos datos, se siguen leyendo igual.
  - Tests en la fila CA13.
- **Métricas y alertas:** el aviso «Existencia baja» de `docs/observability.md` queda en uso con «N por surtir» en el Catálogo.
- **Verificación tras la entrega:** contar una pieza, registrar una entrada con otro costo y ver los tres eventos en «Bitácora».

## Rollout
- Feature flag: no aplica; un solo equipo y una versión completa.
- Orden de despliegue: un instalador (v0.4.0); al arrancar, respaldo → migración `0004` → app.
- Compatibilidad: no conviven versiones. v0.3.0 no conoce el esquema 4.
- Rollback: reinstalar v0.3.0 y restaurar `backups/refaccionaria-…-esquema-3.sqlite`; se pierde lo hecho después con 0.4.0. Se añade a `docs/deployment.md`.
- Métricas a vigilar tras el deploy: `db.migration.failed`, `ipc.failed` y `app.fatal` en el log local.

## Decisiones (→ ADR si son arquitectónicas)
- **Existencia guardada en el producto y escrita por la base**, frente a sumarla en cada búsqueda (100,000 filas por consulta) o escribirla desde el servicio (un descuido la descuadra). Comprobado con una prueba de concepto el 2026-12-22.
- **Milésimas enteras** para toda cantidad, también por pieza: una sola aritmética.
- **`seq` ordena el historial**, no la fecha: el reloj de una PC sin red puede atrasarse.
- **Identificador de la captura** contra duplicados, frente a comparar la existencia vista: un conteo igual no la cambia y se colaría dos veces.
- **Un canal para entradas y ajustes:** misma transacción y mismas reglas; el tipo decide.
- **Avisar del costo con `confirm`**, como el alta de la 003, para que valga aunque la pantalla falle.
- **Entrada de una pieza sin contar:** se avisa y se puede guardar (decisión del usuario, 2026-12-22; A7).
- **Mismo `id` con otros datos:** se avisa en lugar de perder la corrección (A12).
- **Criterios de la 003 que también se amplían:** CA9 amplía 003 CA3 (un filtro más) y CA13 amplía 003 CA14 (unidad y mínimo en la bitácora) (A14). La spec aprobada no cambia.
- **Límite de existencia de 99,999**, igual que el de cada cantidad: supuesto de este plan.
- **Una sola spec y un solo plan**, aunque pase de 10 criterios (decisión del usuario, 2026-12-22).
- Sin ADR nuevos.

## Impacto en arquitectura
- `docs/architecture.md`: módulo Main · existencias, `quantity.ts` y `stock-rules.ts` en Dominio, entidad `stock_movements`, columnas de `products`, canales (25 → 27) y atajos.
- `docs/security.md`: existencias en la clasificación de datos; RS3 sigue mitigado con los canales nuevos.
- `docs/observability.md`: eventos y aviso en uso. `.ai/project.yaml` ya tiene `stock_movement`.
- `docs/deployment.md`: rollback de 0.4.0 a 0.3.0.
- `docs/roadmap.md` → Pendientes: `INSERT OR REPLACE` también se salta el trigger de borrado de `audit_events` y de los productos sin movimientos. Ningún código lo usa y `stock-writes.test.ts` lo vigila; se corrige aparte. Se cierra el pendiente del e2e que abre la carpeta real.

## Riesgos y mitigaciones
- **Migrar bases con datos:** solo crea y añade columnas; respaldo previo y test sobre una base de v0.3.0.
- **El objetivo 3 dependerá de esta tabla:** `kind` admite tipos nuevos y una columna de referencia se añade sin rehacerla.
- **`product` gana campos obligatorios:** se actualizan en la misma tarea los datos de prueba, los e2e y la vista de diseño.
- **`F6` a `F8` podrían tener función propia en Chromium:** el e2e los pulsa de verdad; si alguno falla, se cambia con `/design-spec 004 --fix`.
- **Tamaño:** cerca de 40 archivos; las tareas van de datos a pantallas y cada bloque deja los tests en verde.
