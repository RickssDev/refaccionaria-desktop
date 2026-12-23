---
spec: 004-existencias
plan: plan.md
status: approved
impl_base: 67dc74b
---

# Tareas · 004 Existencias

Formato:
`- [ ] T### [P] <verbo + qué> — <archivos> — hecho cuando: <criterio> — cubre: CA# — depende: T###`
- T001–T089: trabajo. T090–T099: reservadas.
- `[P]` = paralelizable con las demás `[P]` de su grupo una vez cumplidas sus dependencias (no
  comparte archivos con otra tarea abierta).
- `[-]` = obsoleta (`— obsoleta: <motivo> (AAAA-MM-DD)`): no cuenta como abierta ni como hecha.
- Bajo una tarea: `  - nota: …`, `  - bloqueo: AAAA-MM-DD — <qué falta> — <skill a ejecutar>`.
- «Esqueleto» = el módulo con sus tipos y funciones que lanzan «sin implementar», para que el test
  compile y falle en sus aserciones.
- Los tests e2e y asíncronos nuevos se ejecutan dos veces antes de marcar su tarea; los controles de
  seguridad se comprueban además rompiendo lo que protegen.

Línea base (2026-12-22): `pnpm test` 435/435 y `pnpm lint` limpio; SCA sin altas ni críticas.

## Constitution Check
Revisión del desglose contra [plan.md](plan.md) → Constitution Check (constitución 1.0.0, en `draft`).

| Principio | Resultado | Cómo lo respetan las tareas |
|---|---|---|
| P1 Spec aprobada | ✅ | Todas salen del plan aprobado; commits `feat(004): T0xx …` |
| P2 Test primero | ✅ | Fase Tests (T010–T026) antes de Implementación; cada implementación `depende:` de su test |
| P3 Dependencias verificadas | ✅ | Ninguna tarea añade dependencias |
| P4 Secretos fuera | ✅ | Ninguna tarea maneja secretos; gitleaks en T062 y CI |
| P5 ADR | ✅ | Sin decisiones de arquitectura nuevas; T090 actualiza el documento |
| P6 Entrega con aprobación | ✅ | T096 exige aprobación; T095 prueba la actualización desde 0.3.0 |
| P7 Respaldo antes de cambiar la base | ✅ | T010 comprueba el respaldo `esquema-3` antes de T030 |
| P8 Migraciones versionadas | ✅ | T002 y T010 antes de T030; solo expand |
| P9 Autorización por canal | ✅ | T013 y T019 antes de T033 y T039; T024 antes de T055 |
| P10 Entrada validada, SQL parametrizado | ✅ | T018 antes de T039; lint de SQL en cada tarea |
| P11 Electron endurecido | ✅ | T025 fija la lista cerrada antes de T034 |
| P12 Offline | ✅ | T025 amplía `offline.e2e.ts` antes de T055 |
| P13 Centavos | ✅ | T016 comprueba el costo exacto; lint de `toFixed` y `parseFloat` vigente |
| P14 Existencias por movimientos | ✅ | T010 comprueba los triggers y T026 que ningún código escriba la existencia, antes de T030 y T038 |
| P15 Auditoría | ✅ | T015 y T016 exigen el evento en la misma transacción, antes de T036 y T038 |
| P16 Logs sin datos sensibles | ✅ | T020 antes de T038 |
| P17 Sin datos de tarjeta | ➖ | Sin cobros |
| P18 Costo cero | ✅ | Sin servicios ni licencias |
| P19 Vulnerabilidades y amenazas | ✅ | Cada TM# con control y test (Cobertura); SAST y SCA en T062 |
| P20 Contrato renderer ↔ main | ✅ | T032–T034 crean el contrato antes de canales y pantallas |
| P21 Accesibilidad y teclado | ✅ | T022 y T023 (sin ratón, con axe) antes de las pantallas |
| P22 Solo tokens | ✅ | T001 va primero; stylelint en cada tarea de UI; `evaluate.mjs` en T051, T057 y T059 |

## Preparación
- [x] T001 Incorporar los «Cambios a incorporar al sistema» de `design.md`: `--col-stock`, `--col-years` a 11rem, la regla de rangos y los componentes «Renglón de pieza», «Existencia», «Cuenta del movimiento» y «Renglón de movimiento» — `docs/design/system.md`, `docs/design/system.html`, `src/renderer/styles/tokens.css` — hecho cuando: la vista muestra los componentes, `design-tokens.test.ts` pasa y falla al cambiar uno de los valores nuevos (comprobado rompiendo), `pnpm lint` limpio
  - nota: comprobado rompiendo --col-stock en tokens.css (9rem) → 1 fallo; restaurado
- [x] T002 [P] Crear la base de referencia de v0.3.0 (esquema 3) con perfiles, productos activos e inactivos, compatibilidades y eventos ficticios, generada con las migraciones 0001 a 0003 — `test/fixtures/schema-3.sqlite` — hecho cuando: se abre, `schema_migrations` tiene las versiones 1, 2 y 3 con sus checksums actuales y no contiene datos reales
  - nota: generada con node:sqlite desde schema-2 y la 0003 (idéntica a v0.3.0): 2 perfiles, 3 productos (uno inactivo), 1 moto y 5 eventos ficticios
- [x] T003 [P] Impedir que los e2e empaquetados abran la carpeta real de datos: el caso «ELECTRON_RUN_AS_NODE» usa una temporal y lo comprueba — `e2e/packaged.e2e.ts` — hecho cuando: el caso exige que la app haya escrito en su carpeta temporal, `%APPDATA%/Refaccionaria` queda idéntica (archivos, fechas y esquema) tras correrlo, y se revisó que ningún otro caso del archivo la use
  - nota: A3 y A15 — la carpeta real se comparó por lista, tamaño, fecha y hash, sin abrir la base: 75 archivos idénticos tras correr el caso dos veces. Es el único caso del archivo sin carpeta propia

## Tests (antes de implementar)
- [x] T010 [P] Test de la migración 0004: sobre base vacía y `schema-1`, `schema-2` y `schema-3`; conserva perfiles, catálogo y bitácora; respaldo `esquema-3`; productos anteriores por pieza, sin mínimo y sin contar; cada trigger de la tabla del plan, con `INSERT OR REPLACE` de movimientos por `id` y por `seq`, y de productos con movimientos por `id` y por código, y `UPDATE OR REPLACE` de su `id` y su código; un `seq` −1 se rechaza y no bloquea el siguiente; `CHECK` de rangos y de suma — `src/main/db/migrations.test.ts` — hecho cuando: falla porque `0004-existencias.sql` no existe — cubre: CA2, CA6, CA7, TM3 — depende: T002
  - nota: en rojo por falta de la 0004. Añade un caso que el plan no nombra: `UPDATE OR REPLACE` del código con las claves foráneas apagadas
- [x] T011 [P] Test de las cantidades: texto a milésimas y de vuelta, comas de miles, «2,5» rechazado, tres y cuatro decimales, «2.0» y «2.5» por pieza, negativos, cero, 99,999 y más; textos con singular y sin ceros sobrantes, con signo y precio por unidad — `src/shared/domain/quantity.test.ts`, `src/shared/domain/quantity.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA1, CA6
- [x] T012 [P] Test de las reglas del movimiento: la cuenta y los errores por campo de entrada, conteo, merma, uso y otro; conteo igual y desde «Sin contar»; salida mayor que la existencia; existencia final sobre 99,999; nota obligatoria en «Otro» y de 201 caracteres; costo inválido — `src/shared/domain/stock-rules.test.ts`, `src/shared/domain/stock-rules.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA3, CA5, CA6, CA12
- [x] T013 [P] Test de la matriz: los 2 canales nuevos con quién puede llamarlos y `stock.manage` por rol — `src/main/ipc/access.test.ts`, `src/shared/access/policy.test.ts` — hecho cuando: falla porque los canales y el permiso no existen — cubre: CA11, TM1
  - nota: también `src/main/ipc/registry.test.ts`: sí lista las fábricas de canales, en contra de lo que supuso el análisis
- [x] T014 Test de las consultas del catálogo: unidad, existencia, mínimo y último movimiento de cada pieza y en la ficha; productos con unidad, mínimo y movimientos creados con SQL en los datos de prueba, sin el servicio de productos; «por surtir» con agotado, igual y menor que el mínimo, sin mínimo y sin contar, combinado con texto, moto y categoría; `lowTotal` con y sin esos filtros — `src/main/catalog/catalog-queries.test.ts`, `src/main/catalog/test-support.ts` — hecho cuando: falla porque los datos no existen y los casos anteriores no pierden aserciones — cubre: CA1, CA9
  - nota: los eventos de los tests se leen por orden de inserción: con el reloj fijo, el id no distingue dos operaciones y un test fallaba a veces
- [x] T015 Test del servicio de productos: guarda unidad y mínimo; mínimo inválido para su unidad con error en su campo; unidad fija con movimientos, también sin pasar por la pantalla; eventos con `unit` y `minimum`; editar no toca la existencia — `src/main/catalog/products-service.test.ts` — hecho cuando: falla en sus aserciones — cubre: CA2, CA13, TM5 — depende: T014
- [x] T016 Test del servicio de existencias: los cinco tipos; costo que actualiza el producto, igual, vacío y mayor que el precio (`confirm`); producto inactivo y conservación al reactivar; mismo `id` con los mismos datos (`ok`, uno solo) y con otros (`already-saved`, sin registrar); entrada y conteo de una pieza sin contar (`confirm` solo en la entrada) y salida rechazada; reglas repetidas en el main; movimiento y eventos con el actor de la sesión y el `detail` del plan; si falla el evento no hay movimiento, existencia ni costo; 500 movimientos variados con suma = existencia — `src/main/stock/stock-service.test.ts`, `src/main/stock/stock-service.ts` (esqueleto) — hecho cuando: falla por «sin implementar» — cubre: CA3, CA4, CA5, CA6, CA7, CA8, CA10, CA13, TM4, TM5, TM7 — depende: T014
- [x] T017 [P] Test del historial: orden por `seq` aunque la fecha retroceda, 50 por página, `next`, `beforeMilli` nulo en el primero, sin movimientos, solo los del producto y con todos sus datos — `src/main/stock/stock-queries.test.ts`, `src/main/stock/stock-queries.ts` (esqueleto) — hecho cuando: falla por «sin implementar» — cubre: CA8, TM8 — depende: T014
- [x] T018 [P] Test de los canales de existencias: tipos, longitudes, argumentos de más, costo en un ajuste y tipo desconocido → `INVALID_INPUT`; entre su límite y el tope → `invalid` con su campo; comillas, SQL y marcado en la nota se guardan literales — `src/main/ipc/channels/stock-channels.test.ts` — hecho cuando: falla porque los canales no existen — cubre: CA6, CA12, TM5, TM6, TM8
- [x] T019 [P] Test de los canales del catálogo: `low` (y `INVALID_INPUT` en inactivos), unidad y mínimo; `lastMovement` llega al administrador y es `null` para el empleado en `catalog:search` y `catalog:get` — `src/main/ipc/channels/catalog-channels.test.ts` — hecho cuando: falla en sus aserciones — cubre: CA2, CA11, TM2 — depende: T014
- [x] T020 [P] Test de privacidad: una entrada y un ajuste con cantidad, costo y nota marcados no los dejan en el log — `src/main/privacy.test.ts` — hecho cuando: falla porque los canales no existen — cubre: CA13, TM9
- [x] T021 [P] Test de los textos de la bitácora: entrada y cada motivo de ajuste con cantidad, antes → después, «sin contar», costo y nota; unidad y mínimo en alta y edición; los eventos anteriores sin esos datos se leen igual — `src/renderer/audit/audit-text.test.ts` — hecho cuando: falla en sus aserciones — cubre: CA13
- [x] T022 [P] Test e2e de existencias sin ratón y con axe: los cuatro estados del renglón; `F6` combinado con filtros (título y resumen con moto), vacío, para el empleado y al pasar a inactivos; entrada, conteo y salida de una pieza sin contar, con su aviso; entrada desde catálogo y desde ficha con regreso al mismo lugar; costo que se actualiza y aviso; cada ajuste con la cuenta previa; errores junto a su campo sin perder lo escrito; nota con marcado; doble `Ctrl+G`; salir con cambios; historial y «Ver más»; desactivar con existencia, inactivo sin acciones y reactivar; eventos en la bitácora — `e2e/stock.e2e.ts` — hecho cuando: falla porque las pantallas no existen — cubre: CA1, CA3, CA4, CA5, CA6, CA7, CA8, CA9, CA10, CA12, CA13, TM6, TM7
  - nota: A16 — tras `already-saved` exige el aviso, la existencia y los movimientos al día y la captura vacía; en rojo porque la pantalla no existe
- [x] T023 [P] Test e2e del alta con unidad y mínimo: pieza propuesta, mínimo con fracción según la unidad, duplicar copia ambos y no la existencia, unidad fija con su motivo al editar una pieza con movimientos — `e2e/product-form.e2e.ts` — hecho cuando: los casos nuevos fallan y los anteriores no cambian — cubre: CA2
  - nota: en rojo porque los campos no existen
- [x] T024 [P] Test e2e de acceso: el empleado ve existencias y «Por surtir», no tiene en el DOM entrada, ajuste, historial ni último movimiento; `F7` y `F8` no hacen nada; los dos canales llamados desde la consola se rechazan y quedan en la bitácora — `e2e/access.e2e.ts` — hecho cuando: los casos nuevos fallan — cubre: CA11, TM1
  - nota: en rojo porque la pantalla no muestra existencias
- [x] T025 [P] Ampliar los tests de lista cerrada y sin red: funciones del puente y canales registrados, y un movimiento en el recorrido — `e2e/security.e2e.ts`, `e2e/offline.e2e.ts` — hecho cuando: fallan solo por lo que aún no existe — cubre: CA3, CA11, TM1
  - nota: la lista cerrada pasó a verde con T034; el recorrido sin red, pendiente de T055
- [x] T026 [P] Test de repositorio: ningún archivo de producción de `src/` escribe la existencia (`UPDATE` o `INSERT` de `products` con `stock_milli`) ni usa `OR REPLACE`; las lecturas y los tests no cuentan — `test/repo/stock-writes.test.ts` — hecho cuando: detecta un `UPDATE`, un `INSERT` y un `OR REPLACE` de muestra, acepta un `SELECT` con `stock_milli = 0` y pasa sobre el código actual — cubre: CA7, TM3
  - nota: el tope de archivos revisados es 70 (hay 79)

## Implementación

### Datos y dominio
- [x] T030 Crear la migración `0004` según el plan — `migrations/0004-existencias.sql`, `src/main/db/migrator.test.ts` — hecho cuando: T010 pasa, `migrator.test.ts` espera el esquema 4 sin perder aserciones, `0001` a `0003` no cambian y quitar cada trigger hace fallar T010 (comprobado rompiendo) — cubre: CA2, CA6, CA7, TM3 — depende: T010
  - nota: 16 mutaciones de la migración, todas detectadas. Añade el trigger `products_code_free`, que cierra el caso nuevo de T010
- [x] T031 [P] Implementar las cantidades con enteros — `src/shared/domain/quantity.ts` — hecho cuando: T011 pasa — cubre: CA1, CA6 — depende: T011
- [x] T032 Añadir unidad y mínimo a la captura del producto y existencia, `low`, `lowTotal`, `lastMovement` y los campos de bitácora al contrato del catálogo — `src/shared/domain/catalog-rules.ts`, `src/shared/schemas/catalog.ts` — hecho cuando: los tipos cubren los contratos del plan y las reglas validan el mínimo con su unidad — cubre: CA1, CA2, CA9, CA13 — depende: T015, T019, T031
- [x] T033 Implementar las reglas del movimiento, sus esquemas zod con topes, los tipos del `detail` y el permiso `stock.manage` — `src/shared/domain/stock-rules.ts`, `src/shared/schemas/stock.ts`, `src/shared/access/policy.ts` — hecho cuando: T012 y `policy.test.ts` pasan — cubre: CA3, CA5, CA6, CA11, CA12, TM1, TM5, TM8 — depende: T012, T013, T031
  - nota: comprobado rompiendo: permiso al empleado, costo en un ajuste y tope de texto
- [x] T034 Ampliar la lista cerrada con los 2 canales y sus funciones — `src/shared/ipc/channels.ts`, `src/preload/index.ts` — hecho cuando: el preload implementa toda la `Api` sin errores de tipos propios — cubre: CA11, TM1 — depende: T025, T032, T033
- [x] T041 Completar con los campos nuevos quienes usan el contrato: valores iniciales de la captura, datos de los e2e y vista de diseño — `src/renderer/catalog/product-form.tsx`, `e2e/helpers/catalog-data.ts`, `src/renderer/design-preview/main.tsx` — hecho cuando: editar un producto conserva su unidad y su mínimo aunque aún no se vean, y no quedan errores de tipos en estos archivos — cubre: CA2 — depende: T034
- [x] T042 Completar lo que deja de compilar o de validar por los campos nuevos: nombres de unidad y mínimo en la bitácora y los productos literales de los casos existentes — `src/renderer/audit/audit-text.ts`, `src/main/privacy.test.ts`, `e2e/access.e2e.ts` — hecho cuando: los casos de la 003 conservan todas sus aserciones y no quedan errores de tipos en estos archivos — cubre: CA2, CA13 — depende: T020, T021, T024, T041
  - nota: los textos completos de T058 quedaron hechos aquí
- [x] T035 Implementar existencia, «por surtir» y último movimiento en las consultas del catálogo — `src/main/catalog/catalog-queries.ts` — hecho cuando: T014 pasa sin tocar `products-service.ts` — cubre: CA1, CA9 — depende: T014, T030, T032
  - nota: comprobado rompiendo: una pieza sin contar dentro de «Por surtir»
- [x] T036 Guardar unidad y mínimo, y rechazar el cambio de unidad con movimientos — `src/main/catalog/products-service.ts` — hecho cuando: T015 pasa — cubre: CA2, CA13, TM5 — depende: T015, T035
  - nota: comprobado rompiendo la regla de la unidad
- [x] T037 Implementar el historial paginado por `seq` — `src/main/stock/stock-queries.ts` — hecho cuando: T017 pasa — cubre: CA8, TM8 — depende: T017, T030, T033
  - nota: comprobado rompiendo el orden por `seq`
- [x] T038 Implementar el servicio de existencias en una transacción, con el contexto común ampliado a las acciones `stock.*` — `src/main/stock/stock-service.ts`, `src/main/catalog/catalog-context.ts` — hecho cuando: T016 pasa — cubre: CA3, CA4, CA5, CA6, CA7, CA8, CA10, CA12, CA13, TM4, TM5, TM6, TM7, TM9 — depende: T016, T026, T033, T036
  - nota: comprobado rompiendo: transacción, repetido con iguales y con otros datos, inactivo, avisos, reglas del main y nota o cantidad en el log
- [x] T039 Crear los canales de existencias, entregar el último movimiento solo a quien puede verlo y cablearlos — `src/main/ipc/channels/stock.ts`, `src/main/ipc/channels/catalog.ts`, `src/main/bootstrap.ts` — hecho cuando: T013, T018, T019, T020 y T025 (lista cerrada) pasan y `pnpm typecheck` queda limpio — cubre: CA11, CA12, TM1, TM2, TM6, TM8, TM9 — depende: T013, T018, T019, T020, T034, T036, T037, T038, T041, T042
  - nota: comprobado rompiendo la entrega del último movimiento al empleado
- [x] T040 Medir con 5,000 productos y 100,000 movimientos la búsqueda, «Por surtir» y el historial: p95 < 100 ms en la PC de desarrollo (en CI, 300 ms) — `src/main/catalog/catalog-performance.test.ts`, `e2e/helpers/catalog-data.ts` — hecho cuando: pasa dos veces, tarda menos de 20 s, el volumen del e2e incluye los movimientos y el resultado se anota aquí — cubre: CA8, CA9, TM8 — depende: T037, T039
  - nota: 5,000 productos y más de 100,000 movimientos: buscar p95 20 ms, «Por surtir» 20 ms, historial < 1 ms; el archivo tarda 6.6 s

### Pantallas
- [x] T050 Crear la existencia con sus cuatro textos y ponerla en el renglón de pieza, con el detalle en una línea y los años sin partir — `src/renderer/stock/stock-amount.tsx`, `src/renderer/catalog/piece-row.tsx`, `src/renderer/styles/base.css` — hecho cuando: siguen `design.md`, el renglón se anuncia «Hay 12 piezas» y `pnpm lint` y `pnpm typecheck` quedan limpios — cubre: CA1, CA9 — depende: T001, T039
- [x] T051 Añadir «Ver por surtir» `F6` al catálogo, con su título, total y vacío, y medir la pantalla — `src/renderer/catalog/catalog-screen.tsx`, `src/renderer/design-preview/main.tsx`, `src/renderer/styles/base.css` — hecho cuando: los casos de estados y `F6` de T022 pasan y `evaluate.mjs` pasa con `design/criterios.json` — cubre: CA1, CA9 — depende: T022, T050
  - nota: `evaluate.mjs` 9/9 puertas y 7/7 KPIs con `criterios.json`
- [x] T043 Medir de la tecla al resultado, con 5,000 productos y 100,000 movimientos: buscar, cambiar de categoría y `F6` — `e2e/catalog.e2e.ts` — hecho cuando: p95 < 300 ms en cada una (en CI, el triple), pasa dos veces y el resultado se anota aquí — cubre: CA9 — depende: T040, T051
  - nota: p95 de la tecla al resultado: buscar 161 ms, categoría 54 ms, «Por surtir» 46 ms (dos pasadas). La medición se arma antes de pulsar: una sola tecla podía adelantarse
- [x] T052 Añadir «Se cuenta por» y «Mínimo (opcional)» a la captura del producto, con la unidad fija y su motivo cuando ya hay movimientos — `src/renderer/catalog/product-form.tsx`, `src/renderer/styles/base.css` — hecho cuando: T023 pasa — cubre: CA2 — depende: T023, T051
  - nota: `F2`, `F3` y `F4` ya no pierden el foco si la lista se está releyendo al volver (lo destapó este e2e). Corregida además una carrera de la 003 al volver a la lista: el foco podía caer en una pieza a punto de irse (1 de cada 3 veces en el e2e de `F6`; 18 de 18 tras el cambio). Para que «Guardar» siga a la vista, unidad, mínimo y anaquel van en un renglón, y medida y notas en otro
- [x] T053 Crear el historial, con «Ver más», vacío y lectura «había 3, quedó 2» — `src/renderer/stock/movement-history.tsx`, `src/renderer/styles/base.css` — hecho cuando: persona, costo y nota se cortan entre datos completos, las cifras van en la letra de datos y `pnpm lint` y `pnpm typecheck` quedan limpios — cubre: CA8 — depende: T052
- [x] T054 Crear la captura de un movimiento: «Qué pasó», cantidad, costo, nota, cuenta y movimientos anteriores, con sus errores y avisos y la guarda de salida — `src/renderer/stock/movement-screen.tsx`, `src/renderer/styles/base.css` — hecho cuando: sigue `design.md` y las correcciones 1 a 3 del acta; `pnpm lint` y `pnpm typecheck` limpios — cubre: CA3, CA4, CA5, CA6, CA12, TM6 — depende: T053
  - nota: A16 — tras `already-saved` se releen existencia y movimientos, la captura queda vacía con otro `id` y hay que escribir de nuevo para registrar otro
- [x] T055 Abrir la captura desde el catálogo con `F7` y `F8`, con sus botones en un grupo aparte, y volver a la misma pieza con su aviso; la vista de diseño abre la ficha y el alta por su atajo y no por posición — `src/renderer/catalog/catalog-screen.tsx`, `src/renderer/design-preview/main.tsx`, `src/renderer/styles/base.css` — hecho cuando: los casos de captura desde el catálogo de T022, T024 y T025 pasan, `evaluate.mjs` vuelve a pasar con `design/criterios.json` y las vistas de ficha y alta llegan a su pantalla · verificación manual: Catálogo a 1366 y 1920 px contra `candidatos/c2-catalogo.html` — cubre: CA3, CA5, CA7, CA11, TM1, TM7 — depende: T024, T025, T054
  - nota: `evaluate.mjs` pasa con `criterios.json`; Catálogo aprobado por el usuario a 1366 y 1920 px (2026-12-23)
- [x] T056 Mostrar en la ficha la existencia, `F7`, `F8` y el historial, y decir cuánto queda al desactivar — `src/renderer/catalog/product-sheet.tsx`, `src/renderer/catalog/catalog-screen.tsx`, `src/renderer/styles/base.css` — hecho cuando: T022 pasa salvo los textos de la bitácora — cubre: CA1, CA8, CA10 — depende: T055
- [x] T057 Añadir la vista de diseño de la captura y medirla — `src/renderer/design-preview/main.tsx`, `src/renderer/styles/base.css` — hecho cuando: `evaluate.mjs` pasa con `design/criterios-movimiento.json` y las cifras usan la letra de datos (letra calculada) · verificación manual: Captura a 1366 y 1920 px, entrada y ajuste, contra `candidatos/c2-movimiento.html` y las correcciones 1 a 3 del acta — cubre: CA3, CA4, CA5 — depende: T056
  - nota: `evaluate.mjs` pasa con `criterios-movimiento.json`; letra calculada de las cifras comprobada (Atkinson Mono). Captura aprobada por el usuario (2026-12-23), sabiendo que a 1366×768 «Guardar» queda cortado y hay que bajar, igual que en c2
- [x] T058 [P] Mostrar los eventos nuevos en la bitácora con textos comprensibles — `src/renderer/audit/audit-text.ts` — hecho cuando: T021 y T022 pasan completos, con eventos reales — cubre: CA13 — depende: T021, T056
  - nota: los textos se hicieron en T042; comprobados con eventos reales en `stock.e2e.ts`
- [x] T059 Medir la ficha con historial y el alta con unidad y mínimo — `src/renderer/design-preview/main.tsx`, `src/renderer/styles/base.css` — hecho cuando: `evaluate.mjs` pasa con `criterios-gestion.json` (ficha) y `criterios-alta.json` (alta) de la 003 · verificación manual: Ficha y Alta a 1366 y 1920 px contra `design.md` → Pantallas — cubre: CA1, CA2, CA8 — depende: T057
  - nota: `evaluate.mjs` pasa con `criterios-gestion.json` y `criterios-alta.json`; Ficha y Alta aprobadas por el usuario (2026-12-23)

### Correcciones de la review (ronda 1)
- [x] T063 Test de la coma decimal tras un cero: «0,500», «0,250» y «00,5000» se rechazan en cantidades e importes; «2,500» sigue siendo dos mil quinientos — `src/shared/domain/quantity.test.ts`, `src/shared/domain/money.test.ts` — hecho cuando: falla porque hoy se leen como 500 — cubre: CA6 — añadida por /review: R1
- [x] T064 Rechazar la coma decimal tras un cero — `src/shared/domain/quantity.ts`, `src/shared/domain/money.ts` — hecho cuando: T063 pasa — cubre: CA4, CA6 — depende: T063 — añadida por /review: R1
- [x] T065 Test e2e de los avisos montados, el historial sin repetir y en peso normal, la pieza inactiva sin «Por surtir», el foco tras surtir, `F6` sin catálogo, la descripción del diálogo y el nombre de la unidad fija — `e2e/stock.e2e.ts`, `e2e/product-form.e2e.ts` — hecho cuando: cada comprobación falla por su hallazgo — cubre: CA2, CA3, CA5, CA8, CA9, CA10 — añadida por /review: R2, R4, R5, R6, R7, R8, R9, R10
- [x] T066 Mantener montada la región de avisos del campo y dejar en peso normal el historial de la captura — `src/renderer/styles/base.css` — hecho cuando: sus casos de T065 pasan y `evaluate.mjs` pasa con `design/criterios-movimiento.json` — cubre: CA4, CA5 — depende: T065 — añadida por /review: R2, R9
- [x] T067 Impedir dos cargas a la vez con «Ver más» — `src/renderer/stock/movement-history.tsx` — hecho cuando: su caso de T065 pasa — cubre: CA8 — depende: T065 — añadida por /review: R4
- [x] T068 Llevar el foco a la pieza que ocupa el lugar de la que salió de la lista y desactivar `F6` sin catálogo — `src/renderer/catalog/catalog-screen.tsx` — hecho cuando: sus casos de T065 pasan — cubre: CA3, CA9 — depende: T065 — añadida por /review: R6, R7
- [x] T069 Decir «Por surtir» solo en piezas activas — `src/renderer/stock/stock-amount.tsx` — hecho cuando: su caso de T065 pasa — cubre: CA9 — depende: T065 — añadida por /review: R5
- [x] T070 Describir el diálogo de confirmación con su contenido — `src/renderer/components/dialog.tsx`, `src/renderer/components/confirm-dialog.tsx` — hecho cuando: su caso de T065 pasa — cubre: CA10 — depende: T065 — añadida por /review: R8
- [x] T071 Mostrar la unidad fija con el mismo nombre que el selector — `src/renderer/catalog/product-form.tsx` — hecho cuando: su caso de T065 pasa — cubre: CA2 — depende: T065 — añadida por /review: R10
- [x] T072 Detectar la escritura de la existencia tras un texto entre comillas o una subconsulta — `test/repo/stock-writes.test.ts` — hecho cuando: los dos casos nuevos fallan con la regla actual y pasan con la corregida — cubre: CA7 — añadida por /review: R3
- [x] T073 Repetir la suite completa: tests, lint y tipos, los e2e dos veces con la app empaquetada y `evaluate.mjs` en las cinco pantallas — `e2e/packaged.e2e.ts` — hecho cuando: todo en verde, sin omitidos, y `%APPDATA%/Refaccionaria` idéntica — cubre: CA11 — depende: T064, T066, T067, T068, T069, T070, T071, T072 — añadida por /review
  - nota: 577 tests, lint y tipos; e2e 65/65 dos veces con la app empaquetada; `evaluate.mjs` en las cinco pantallas; carpeta real idéntica por lista, tamaño, fecha y hash (A15). Una primera pasada falló en «ajustes: cada motivo…» (4 de 20 al repetirlo): era R17, corregido en T074 y T075; después, 10 de 10
- [x] T074 Test e2e de la tecla que llega en el mismo instante en que reaparece el catálogo — `e2e/stock.e2e.ts` — hecho cuando: falla siempre, no al azar — cubre: CA3 — añadida por /review: R17
- [x] T075 Conectar los atajos y el foco de la lista a la vez que se dibuja la pantalla — `src/renderer/components/use-shortcuts.ts`, `src/renderer/catalog/catalog-screen.tsx` — hecho cuando: T074 pasa y T073 se repite en verde — cubre: CA3 — depende: T074 — añadida por /review: R17
  - nota: guardando y pulsando `F8` seguido, de 15 teclas perdidas en 192 vueltas a 0 en 522

## Integración y documentación
- [x] T060 Actualizar `docs/security.md` (existencias en la clasificación; RS3.a y RS3.b siguen mitigadas con los canales nuevos) y `docs/roadmap.md` (pendiente: `INSERT OR REPLACE` se salta el borrado protegido de la bitácora y de los productos sin movimientos; atendido: el e2e que abría la carpeta real) — `docs/security.md`, `docs/roadmap.md` — hecho cuando: los estados cambian por corrección y `python .ai/bin/aidd.py validate` no añade errores — depende: T059
- [x] T061 Correr la suite completa: tests, lint y tipos a la vez, los e2e dos veces y los de la app empaquetada sobre un build actual con otro nombre de instalador, sin ejecutarlo — `e2e/packaged.e2e.ts` — hecho cuando: todo en verde, ninguno omitido, el instalador 0.3.0 sigue intacto y `%APPDATA%/Refaccionaria` queda idéntica (archivos, fechas y esquema) — cubre: CA11 — depende: T003, T043, T058, T059
  - nota: 565 tests con lint y tipos a la vez; e2e 61/61 dos veces, ninguno omitido, con los empaquetados sobre un build de hoy; instaladores y `%APPDATA%/Refaccionaria` idénticos. A15: carpeta comparada por lista, tamaño, fecha y hash, sin abrir la base. El test de claves privadas agotó sus 5 s con la PC cargada (002/R35): ahora tiene 20 s
- [x] T062 Correr gitleaks, semgrep y SCA sobre lo tocado — `.ai/inspect/004-seguridad.md` — hecho cuando: sin hallazgos nuevos ni vulnerabilidades altas; lo que no esté instalado en local se anota y queda para el CI — depende: T058, T059
  - nota: `pnpm audit` sin altas; gitleaks, semgrep y osv-scanner no están en esta PC y quedan para el CI
- [x] T090 Actualizar `docs/architecture.md` según «Impacto en arquitectura» del plan — depende: T059
- [x] T091 Actualizar `docs/deployment.md` (rollback de 0.4.0 a 0.3.0) y `docs/observability.md` (eventos nuevos y aviso de existencia baja en uso) — depende: T059
- [x] T092 Marcar spec como `implemented`

## Despliegue (lo ejecuta `/release`)
- [x] T095 Desplegar a staging y verificar criterios de aceptación — la PC de prueba con Windows
  - Instalar sobre v0.3.0 con perfiles, productos y bitácora: se conservan, existe el respaldo `esquema-3` y las piezas dicen «Sin contar».
  - Contar una pieza, registrar una entrada con otro costo y ver los tres eventos en «Bitácora».
  - nota: prueba de entrega OK 2026-12-23 (agente, autorizada por el usuario) en esta PC, con `Refaccionaria Setup 0.4.0.exe` (SHA-256 bed2c995…0e72e, commit 95ae7c5) sobre `Refaccionaria Setup 0.3.0.exe` (c4f6e3b4…6f767), con la carpeta de datos real apartada antes y restaurada después:
  - 0.3.0 con un administrador y un producto ficticios → 0.4.0 encima: respaldo `…-esquema-3.sqlite`, `db.migration.applied` versión 4; se conservan el perfil, su contraseña, el producto y la bitácora, y la pieza dice «Sin contar».
  - Conteo de 12, «0,500» rechazado, entrada de 6 con otro costo: quedan 18 y el costo pasa de $120.00 a $130.00; los tres eventos en Bitácora.
  - Log sin errores ni avisos, y sin nombres, contraseñas, piezas, costos ni notas.
  - Rollback de ensayo: 0.4.0 desinstalada, 0.3.0 instalada y el respaldo copiado → entra el mismo administrador y sigue su producto.
  - Desinstalación: borra solo `%LOCALAPPDATA%/Programs/Refaccionaria`; repos intactos y datos reales idénticos (lista, tamaño, fecha y hash).
  - Método: teclado y UI Automation de Windows. Prueba **con red**; en el taller se prueba sin red (T097).
- [x] T096 Aprobación humana para producción
  - aprobado por RickssDev el 2026-12-23 11:31 para v0.4.0 («desplegar v0.4.0 a produccion»)
- [x] T097 Desplegar a producción y vigilar métricas del plan (Rollout)
  - nota: PR #5 fusionado en `main` (fcd34d2) con el CI en verde; etiqueta anotada `v0.4.0` sobre 95ae7c5, el commit del instalador probado (SHA-256 bed2c995f8633a5aaa1dadb9203831f917314e93b7db932e66f1a4ae95c0e72e). La instalación física en el taller (sin red; revisar después `db.migration.failed`, `ipc.failed` y `app.fatal` en `logs/app.log`) la hace el usuario
- [x] T098 Marcar spec como `released`

## Cobertura
| Criterio | Tarea(s) de test | Tarea(s) de implementación |
|---|---|---|
| CA1 | T011, T014, T022 | T031, T032, T035, T050, T051, T056, T059 |
| CA2 | T010, T015, T019, T023, T065 | T030, T032, T041, T042, T036, T052, T059, T071 |
| CA3 | T012, T016, T022, T025, T065, T074 | T033, T038, T054, T055, T057, T068, T075 |
| CA4 | T016, T022, T063 | T038, T054, T057, T064, T066 |
| CA5 | T012, T016, T022, T065 | T033, T038, T054, T055, T057, T066 |
| CA6 | T010, T011, T012, T016, T018, T022, T063 | T030, T031, T033, T038, T054, T064 |
| CA7 | T010, T016, T022, T026, T072 | T030, T038, T055 |
| CA8 | T016, T017, T022, T040, T065 | T037, T038, T053, T056, T059, T067 |
| CA9 | T014, T022, T040, T043, T065 | T032, T035, T050, T051, T068, T069 |
| CA10 | T016, T022, T065 | T038, T056, T070 |
| CA11 | T013, T019, T024, T025, T061, T073 | T033, T034, T039, T055 |
| CA12 | T012, T018, T022 | T033, T038, T039, T054 |
| CA13 | T015, T016, T020, T021, T022 | T032, T042, T036, T038, T058 |

| Amenaza (TM#) | Tarea(s) de control | Tarea(s) de test |
|---|---|---|
| TM1 | T033, T034, T039, T055 | T013, T024, T025 |
| TM2 | T039 | T019 |
| TM3 | T030 | T010, T026 |
| TM4 | T038 | T016 |
| TM5 | T033, T036, T038 | T015, T016, T018 |
| TM6 | T038, T039, T054 | T018, T022 |
| TM7 | T038, T055 | T016, T022 |
| TM8 | T033, T037, T039 | T017, T018, T040 |
| TM9 | T038, T039 | T020 |

| Cambio del plan (módulo) | Tarea(s) |
|---|---|
| docs/design/system.md, docs/design/system.html, src/renderer/styles/tokens.css | T001 |
| migrations/0004-existencias.sql, test/fixtures/schema-3.sqlite | T002, T010, T030 |
| src/shared/domain/quantity.ts | T011, T031, T063, T064 |
| src/shared/domain/stock-rules.ts | T012, T033 |
| src/shared/domain/catalog-rules.ts | T015, T032 |
| src/main/stock/stock-service.ts, src/main/stock/stock-queries.ts | T016, T017, T037, T038 |
| src/main/catalog/catalog-context.ts | T038 |
| src/main/catalog/catalog-queries.ts | T014, T035, T040 |
| src/main/catalog/products-service.ts | T015, T036 |
| src/shared/access/policy.ts, src/shared/ipc/channels.ts, src/shared/schemas/catalog.ts, src/shared/schemas/stock.ts, src/preload/index.ts | T013, T025, T032, T033, T034 |
| src/main/ipc/channels/stock.ts, src/main/ipc/channels/catalog.ts, src/main/bootstrap.ts | T018, T019, T020, T039 |
| src/renderer/stock/ | T050, T053, T054, T067, T069 |
| src/renderer/catalog/ | T041, T050, T051, T052, T055, T056, T068, T071, T075 |
| src/renderer/audit/audit-text.ts | T021, T042, T058 |
| test/repo/stock-writes.test.ts | T026, T072 |
| e2e/packaged.e2e.ts | T003, T061, T073 |
| src/main/privacy.test.ts | T020, T042 |
| src/renderer/styles/base.css, src/renderer/design-preview/main.tsx | T041, T050, T051, T052, T053, T054, T055, T056, T057, T059, T066 |
| src/main/catalog/test-support.ts, e2e/ (nuevos y existentes) | T014, T022, T023, T024, T025, T040, T041, T042, T043, T065 |
| docs/architecture.md, docs/security.md, docs/observability.md, docs/deployment.md, docs/roadmap.md | T060, T090, T091 |

| Requisito no funcional | Tarea(s) de test o verificación manual (T095) |
|---|---|
| Resultados en < 300 ms (p95) con 5,000 productos y 100,000 movimientos | T040, T043 |
| WCAG 2.2 AA y teclado completo | T022, T023 |
| Sin red | T025 |
| Costos exactos al centavo | T016 |
| Actualizar desde v0.3.0 conserva perfiles, catálogo y bitácora | T010 · T095 |
