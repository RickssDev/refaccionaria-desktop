---
spec: 003-catalogo-compatibilidades
plan: plan.md
status: approved
impl_base: 7ad1d62
---

# Tareas · 003 Catálogo y compatibilidades

Formato:
`- [ ] T### [P] <verbo + qué> — <archivos> — hecho cuando: <criterio> — cubre: CA# — depende: T###`
- T001–T089: trabajo. T090–T099: reservadas.
- `[P]` = paralelizable con las demás `[P]` de su grupo una vez cumplidas sus dependencias (no
  comparte archivos con otra tarea abierta).
- `[-]` = obsoleta (`— obsoleta: <motivo> (AAAA-MM-DD)`): no cuenta como abierta ni como hecha.
- Bajo una tarea: `  - nota: …`, `  - bloqueo: AAAA-MM-DD — <qué falta> — <skill a ejecutar>`.
- «Esqueleto» = el módulo con sus tipos y funciones que lanzan «sin implementar», para que el test
  compile y falle en sus aserciones.
- Los tests e2e y asíncronos nuevos se ejecutan dos veces antes de marcar su tarea.

Línea base (2026-12-21): `pnpm test` 252/252, `pnpm lint` y `pnpm typecheck` limpios; SCA sin altas ni críticas (ficha 2026-12-21-chore-plist).

## Constitution Check
Revisión del desglose contra [plan.md](plan.md) → Constitution Check (constitución 1.0.0, en `draft`).

| Principio | Resultado | Cómo lo respetan las tareas |
|---|---|---|
| P1 Spec aprobada | ✅ | Todas salen del plan aprobado; commits `feat(003): T0xx …` |
| P2 Test primero | ✅ | Fase Tests (T011–T028) antes de Implementación; cada implementación `depende:` de su test |
| P3 Dependencias verificadas | ✅ | Ninguna tarea añade dependencias |
| P4 Secretos fuera | ✅ | Ninguna tarea maneja secretos; gitleaks en T062 y CI |
| P5 ADR | ✅ | Sin decisiones de arquitectura nuevas; T090 actualiza el documento |
| P6 Entrega con aprobación | ✅ | T096 exige aprobación; T095 prueba la actualización desde 0.2.0 |
| P7 Respaldo antes de cambiar la base | ✅ | T011 comprueba el respaldo `esquema-2` antes de T030 |
| P8 Migraciones versionadas | ✅ | T002 y T011 antes de T030; solo expand |
| P9 Autorización por canal | ✅ | T020 y T028 antes de T033, T040 y T038; T024 antes de T058 |
| P10 Entrada validada, SQL parametrizado | ✅ | T016 y T019 antes de T034 y T038; lint de SQL en cada tarea |
| P11 Electron endurecido | ✅ | T028 fija la lista cerrada antes de T040; `security.e2e.ts` la comprueba en T038 |
| P12 Offline | ✅ | T027 amplía `offline.e2e.ts` antes de T053 |
| P13 Centavos | ✅ | T004 (lint) y T012 antes de T031 |
| P14 Existencias por movimientos | ➖ | Sin existencias |
| P15 Auditoría | ✅ | Evento por operación en T017 y T018, antes de T035–T037 |
| P16 Logs sin datos sensibles | ✅ | T021 antes de T036 y T037 |
| P17 Sin datos de tarjeta | ➖ | Sin cobros |
| P18 Costo cero | ✅ | Sin servicios ni licencias |
| P19 Vulnerabilidades y amenazas | ✅ | Cada TM# con control y test (Cobertura); SAST y SCA en T062 |
| P20 Contrato renderer ↔ main | ✅ | T033 y T040 crean el contrato antes de canales y pantallas |
| P21 Accesibilidad y teclado | ✅ | T022, T025 y T026 (sin ratón, con axe) antes de las pantallas |
| P22 Solo tokens | ✅ | T001 va primero; stylelint en cada tarea de UI; `evaluate.mjs` en T042, T043 y T054 |

## Preparación
- [x] T001 Incorporar los «Cambios a incorporar al sistema» de `design.md`: tokens `--field-search`, anchos de columna del renglón de pieza y de los filtros; componentes «Renglón de pieza» y «Franja de búsqueda» — `docs/design/system.md`, `docs/design/system.html`, `src/renderer/styles/tokens.css` — hecho cuando: la vista muestra los dos componentes, `design-tokens.test.ts` pasa y falla al cambiar uno de los valores nuevos (comprobado rompiendo), `pnpm lint` limpio
  - nota: comprobado rompiendo --field-search en tokens.css (50px) → 1 fallo; restaurado. También design-tokens.test.ts fija dos de los valores nuevos
- [x] T002 [P] Crear la base de referencia de v0.2.0 (esquema 2) con dos perfiles y varios eventos de bitácora ficticios, generada con las migraciones 0001 y 0002 — `test/fixtures/schema-2.sqlite` — hecho cuando: se abre, `schema_migrations` tiene las versiones 1 y 2 con sus checksums actuales y no contiene datos reales
  - nota: generada con node:sqlite desde migrations/ (0002 idéntica a la de v0.2.0): 2 perfiles y 3 eventos ficticios
- [x] T003 [P] Mover `inTransaction` a su propio módulo; `auth-service` y `users-service` lo importan de ahí, y `auth-service` lo reexporta de forma temporal (deuda 002/R20) — `src/main/db/transaction.ts`, `src/main/auth/auth-service.ts`, `src/main/users/users-service.ts` — hecho cuando: sin cambio de comportamiento: los tests existentes pasan sin tocarlos
- [x] T005 Importar `inTransaction` de su módulo en el resto y quitar la reexportación — `src/main/bootstrap.ts`, `src/main/support/support-reset.ts`, `src/main/auth/auth-service.ts` — hecho cuando: ningún módulo lo importa de `auth-service` y los tests existentes pasan sin tocarlos; `pnpm typecheck` limpio — depende: T003
  - nota: hechas juntas T003 y T005: no hizo falta la reexportación temporal
- [x] T004 [P] Añadir a ESLint la regla que rechaza `toFixed` y `parseFloat` en `src/` (P13), con su control positivo — `eslint.config.js`, `test/repo/lint-rules.test.ts` — hecho cuando: el control falla sin la regla y pasa con ella; `pnpm lint` limpio en el código actual
  - nota: el control falló sin la regla; la regla de src/ repite las de SQL porque ESLint sustituye la lista, y un test lo comprueba

## Tests (antes de implementar)
- [x] T011 [P] Test de la migración 0003: sobre base vacía, `schema-1.sqlite` y `schema-2.sqlite`; tablas, índices, `CHECK`, unicidad y claves foráneas; las seis categorías iniciales y ningún producto ni modelo; conserva perfiles y bitácora; respaldo `esquema-2`; un producto no se puede borrar; la bitácora sigue rechazando `UPDATE` y `DELETE` — `src/main/db/migrations.test.ts` — hecho cuando: falla porque `0003-catalogo.sql` no existe — cubre: CA10, CA11 — depende: T002
  - nota: falló por no existir 0003; TM5 y CA11 comprobados rompiendo: sin el CHECK de precio, sin el de años y sin el trigger de borrado → 1 fallo cada uno; restaurado
- [x] T012 [P] Test del dinero: texto a centavos y de vuelta, comas de miles bien colocadas, «12,50» y «1,23» rechazados, cero, negativos, más de dos decimales, máximo $999,999.99 y texto no numérico; «$1,234.50» — `src/shared/domain/money.test.ts`, `src/shared/domain/money.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA7
  - nota: falló por «sin implementar»
- [x] T013 [P] Test de la clave normalizada: los ejemplos de CA2, acentos, `ñ`, `×`, y textos sin letras ni números — `src/shared/domain/lookup-key.test.ts`, `src/shared/domain/lookup-key.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA2, CA5
  - nota: falló por «sin implementar»
- [x] T014 [P] Test de los rangos de años: todos, uno, rango y «en adelante»; invertidos, fuera de 1950 al año siguiente, encimados el texto que se muestra, el resumen del renglón («y N más», varios rangos, «todos los años», «Sin registrar») y la lectura de «ft150 2020» como modelo y año — `src/shared/domain/fitment.test.ts`, `src/shared/domain/fitment.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA1, CA3, CA8
  - nota: falló por «sin implementar»
- [x] T015 [P] Test de la bitácora con objeto: guarda `target_kind` y `target_id`, y los eventos de perfiles siguen igual — `src/main/audit/audit-log.test.ts` — hecho cuando: falla porque `appendAudit` no los admite — cubre: CA14, TM4 — depende: T011
  - nota: falló por no existir target_kind
- [x] T016 [P] Test de las consultas: orden, 50 por página, totales, todas las palabras, código y nº de parte exactos primero, moto con y sin año, universales al final, categoría combinada, inactivos aparte, campos de cada elemento, ficha, opciones con cuántos productos las usan; código propuesto siempre libre, con códigos de 17 a 20 cifras y claves equivalentes («00-10»); comillas, `%`, `_` e instrucciones SQL como texto literal — `src/main/catalog/catalog-queries.test.ts`, `src/main/catalog/catalog-queries.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA1, CA2, CA3, CA4, CA5, CA13, TM2 — depende: T011, T013, T014
  - nota: 12 casos en rojo por «sin implementar»; comprobado rompiendo la comparación literal (LIKE y sin normalizar, a la vez: por separado la clave normalizada ya quita los comodines) y el texto sin letras ni números. Datos de prueba compartidos en `src/main/catalog/test-support.ts` (archivo extra, solo de tests)
- [x] T017 [P] Test del servicio de productos: alta, edición, desactivar y reactivar; errores por campo, incluidos cada texto de límite + 1, los que no tienen letras ni números y universal con modelos; código repetido (también inactivo o con otra escritura); avisos que se aceptan; compatibilidades y universal; reglas repetidas en el main; un evento por operación con actor de la sesión, antes → después y el `detail` que fija el plan; sin cambios no hay evento; si falla el evento no hay cambio; rechazos registrados — `src/main/catalog/products-service.test.ts`, `src/main/catalog/products-service.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA5, CA7, CA8, CA11, CA14, TM4, TM5 — depende: T015
  - nota: en rojo por «sin implementar»; comprobado rompiendo la transacción, el actor, las reglas del main y la existencia de los modelos
- [x] T018 [P] Test del servicio de listas: crear, corregir y eliminar modelos y categorías; repetidos sin importar la escritura; marca registrada al agregar, corregida en todos sus modelos al editar, o cambio a otra marca de un solo modelo; en uso con su número de productos; límite + 1 y textos sin letras ni números con error en su campo; evento por operación y por rechazo con el `detail` del plan; sin cambios no hay evento y si falla el evento no hay cambio — `src/main/catalog/lists-service.test.ts`, `src/main/catalog/lists-service.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA7, CA9, CA10, CA13, CA14 — depende: T015
  - nota: en rojo por «sin implementar»; comprobado rompiendo la transacción
- [x] T019 Test de los canales del catálogo: tipos, longitudes, argumentos de más y topes contra abuso → `INVALID_INPUT`; un texto entre su límite y el tope → `invalid` con su campo; salidas por esquema; un empleado que pide un producto inactivo recibe `not-found` y deja `access.denied` — `src/main/ipc/channels/catalog-channels.test.ts` — hecho cuando: falla porque los canales no existen — cubre: CA12, CA13, TM1, TM2, TM5, TM6 — depende: T017, T018
  - nota: comprobado rompiendo los topes de texto, búsqueda y compatibilidades, y la ficha de un inactivo
- [x] T020 [P] Test de la matriz: los 12 canales con quién puede llamarlos, y `catalog.read` y `catalog.manage` por rol — `src/main/ipc/access.test.ts`, `src/shared/access/policy.test.ts` — hecho cuando: falla porque los canales y permisos no existen — cubre: CA12, TM1
  - nota: comprobado dando `catalog.manage` al empleado (5 fallos)
- [x] T021 [P] Test de privacidad: crear, buscar y cambiar precio con textos e importes marcados no los deja en el log — `src/main/privacy.test.ts` — hecho cuando: falla porque los canales no existen — cubre: CA14, TM7
  - nota: comprobado escribiendo el nombre en el log
- [x] T022 [P] Test de los atajos: `Ctrl+Shift+G` distinto de `Ctrl+G`, sin repetición ni composición, y `AltGr` no dispara `Ctrl` ni `Alt` (deuda 002/R31) — `src/renderer/components/use-shortcuts.test.ts` — hecho cuando: falla con el código actual — cubre: CA5
- [x] T023 [P] Test de los textos de la bitácora: cada evento nuevo, precio antes → después en pesos, compatibilidades, marca corregida en varios modelos y rechazos, con el `detail` del plan; los de la 002 no cambian — `src/renderer/audit/audit-text.test.ts`, `src/renderer/audit/audit-text.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA14
- [x] T024 [P] Test e2e de acceso: el empleado no tiene en el DOM las acciones de administrador, sus atajos no hacen nada y los canales llamados desde la consola se rechazan y quedan en la bitácora; los casos anteriores pasan a esperar «Catálogo» al entrar, sin quitar aserciones — `e2e/access.e2e.ts` — hecho cuando: fallan solo por la pantalla inicial y el catálogo — cubre: CA12, TM1
  - nota: en rojo por la pantalla inicial y el catálogo; el caso nuevo se comprueba completo en T058
- [x] T025 [P] Test e2e del catálogo sin ratón, con axe: pantalla inicial de los dos roles, vacío, buscar, búsqueda de 101 caracteres con su mensaje, moto con y sin año escritos en `F3`, moto no registrada, quitar moto, categoría, sin resultados, ver más, ficha y regreso al renglón, desactivar y reactivar, motos y categorías con sus eventos en la bitácora, corregir una marca (número de modelos antes de guardar y cambio en todos) y pasar un modelo a otra marca registrada (cambia solo ese); y de la tecla al resultado, p95 de 30 búsquedas < 300 ms con 5,000 productos (en CI, 900 ms) — `e2e/catalog.e2e.ts`, `e2e/helpers/catalog-data.ts` (nuevo) — hecho cuando: falla porque no existe el catálogo — cubre: CA1, CA2, CA3, CA4, CA9, CA10, CA11, CA13, CA14
  - nota: en rojo porque no existe el catálogo; el p95 se mide dentro de la ventana, de la última tecla al renglón dibujado
- [x] T026 [P] Test e2e del alta sin ratón, con axe: obligatorios primero, código propuesto, errores anunciados junto a su campo (también al pegar más de 1,000 caracteres, sin perder lo escrito), avisos que se aceptan, compatibilidades, universal con modelos (confirmar y cancelar), modelo nuevo sin perder lo escrito, guardar y capturar otro, duplicar sin guardar, salir con cambios por `Esc`, `Alt+T`, `Alt+C`, la barra y `Ctrl+Q` (descartar y seguir) y sin cambios, marcado mostrado como texto y alta, cambio de precio, cambio de compatibilidad y código repetido visibles en la bitácora con sus textos — `e2e/product-form.e2e.ts` — hecho cuando: falla porque no existe el alta — cubre: CA5, CA6, CA7, CA8, CA9, CA13, CA14, TM3
  - nota: en rojo porque no existe el alta
- [x] T027 [P] Ampliar los e2e sin red y de la entrada: el recorrido incluye el catálogo y la pantalla inicial es «Catálogo» para los dos roles — `e2e/offline.e2e.ts`, `e2e/auth.e2e.ts`, `e2e/users.e2e.ts` — hecho cuando: fallan solo por la pantalla inicial y el catálogo — cubre: CA1
- [x] T028 [P] Ampliar los tests que fijan la lista cerrada: funciones del puente y canales registrados — `e2e/security.e2e.ts`, `src/main/ipc/registry.test.ts` — hecho cuando: fallan solo porque faltan las funciones y los canales del catálogo — cubre: CA12, TM1

## Implementación

### Datos y dominio
- [x] T030 Crear la migración `0003` según el plan — `migrations/0003-catalogo.sql`, `src/main/db/migrator.test.ts` — hecho cuando: T011 pasa, `migrator.test.ts` espera el esquema 3 sin perder ninguna aserción y `0001` y `0002` no cambian — cubre: CA10, CA11, TM5 — depende: T011
- [x] T031 [P] Implementar `parseCents` y `formatCents` con enteros — `src/shared/domain/money.ts` — hecho cuando: T012 pasa — cubre: CA7 — depende: T004, T012
  - nota: ida y vuelta comprobada en 200,000 importes; incluye centsToInput para rellenar el campo al editar
- [x] T032 [P] Implementar la clave normalizada y los rangos de años, el resumen del renglón y la lectura de modelo y año — `src/shared/domain/lookup-key.ts`, `src/shared/domain/fitment.ts` — hecho cuando: T013 y T014 pasan — cubre: CA1, CA2, CA3, CA5, CA8 — depende: T013, T014
- [x] T033 Crear los esquemas zod con sus topes, los tipos del `detail` de cada evento y los permisos `catalog.read` y `catalog.manage` — `src/shared/schemas/catalog.ts`, `src/shared/access/policy.ts` — hecho cuando: `policy.test.ts` pasa y los tipos nuevos son los que usan los esqueletos — cubre: CA12, CA13, CA14, TM1, TM6 — depende: T020
  - nota: las reglas y límites que comparten el main y las pantallas van en `src/shared/domain/catalog-rules.ts` (archivo extra): zod no puede ejecutarse en el renderer por la CSP
- [x] T034 Implementar las consultas: SQL fijo con parámetros y comparación literal, sin `LIKE` — `src/main/catalog/catalog-queries.ts` — hecho cuando: T016 pasa — cubre: CA1, CA2, CA3, CA4, CA5, CA13, TM2 — depende: T016, T030, T032, T033
- [x] T035 Añadir tipo e id del objeto a la bitácora — `src/main/audit/audit-log.ts` — hecho cuando: T015 pasa — cubre: CA14, TM4 — depende: T015, T030
- [x] T036 Implementar el servicio de productos: reglas, errores por campo, avisos, auditoría y logs solo con ids — `src/main/catalog/products-service.ts` — hecho cuando: T017 pasa — cubre: CA5, CA7, CA8, CA11, CA13, CA14, TM4, TM5, TM7 — depende: T005, T017, T031, T034, T035
  - nota: actor, eventos y logs comunes a los dos servicios en `src/main/catalog/catalog-context.ts` (archivo extra)
- [x] T037 Implementar el servicio de modelos y categorías, con la corrección de marca — `src/main/catalog/lists-service.ts` — hecho cuando: T018 pasa — cubre: CA7, CA9, CA10, CA13, CA14, TM7 — depende: T005, T018, T032, T035
- [x] T040 Ampliar el contrato con los 12 canales y sus funciones, y completar quienes lo implementan: el preload y la vista de diseño con datos de ejemplo — `src/shared/ipc/channels.ts`, `src/preload/index.ts`, `src/renderer/design-preview/main.tsx` — hecho cuando: preload y vista de diseño implementan toda la `Api` sin errores de tipos — cubre: CA12, TM1 — depende: T028, T033
- [x] T038 Crear los canales y cablearlos — `src/main/ipc/channels/catalog.ts`, `src/main/bootstrap.ts` — hecho cuando: T019, T020, T021 y T028 pasan (con `security.e2e.ts` en verde) y `pnpm typecheck` queda limpio — cubre: CA12, CA13, TM1, TM6, TM7 — depende: T019, T020, T021, T028, T036, T037, T040
  - nota: `security.e2e.ts` 8/8 dos veces
- [x] T039 Medir la búsqueda con 5,000 productos, 300 modelos y 20,000 compatibilidades: 200 consultas variadas, p95 < 100 ms en la PC de desarrollo (en CI, 300 ms) — `src/main/catalog/catalog-performance.test.ts` — hecho cuando: pasa dos veces, tarda menos de 20 s y su resultado se anota aquí — cubre: CA2, CA3, TM6 — depende: T034
  - nota: p50 7–9 ms · p95 12 y 14 ms · máx 18 ms (límite 100 ms), 3 s de test; con toda la suite y lint a la vez, p95 hasta 52 ms. El test declara los 20 s del plan: el tope de 5 s de Vitest cortaba la medición con la PC ocupada

### Componentes y pantallas
- [x] T050 Corregir los atajos: `Shift`, repetición, composición y `AltGr` — `src/renderer/components/use-shortcuts.ts` — hecho cuando: T022 pasa y no falla ningún test que antes pasaba; los e2e de la 002 se comprueban completos al cerrar T053 — cubre: CA5 — depende: T022
  - nota: `runShortcut` queda exportada para probarla sin navegador
- [x] T051 [P] Ampliar el campo (tecla visible, mono, aviso) y crear el desplegable del sistema — `src/renderer/components/field.tsx`, `src/renderer/components/select-field.tsx`, `src/renderer/styles/base.css` — hecho cuando: los formularios de la 002 usan el campo sin cambios en su código, `pnpm lint` y `pnpm typecheck` limpios; sus e2e se comprueban al cerrar T053 — cubre: CA7 — depende: T001, T038
- [x] T052 Crear la franja de búsqueda, con moto y año en un solo campo, y el renglón de pieza — `src/renderer/catalog/search-strip.tsx`, `src/renderer/catalog/piece-row.tsx`, `src/renderer/styles/base.css` — hecho cuando: siguen `design.md` con el buscador destacado y las acciones con menos peso, solo con tokens; `pnpm lint` y `pnpm typecheck` limpios — cubre: CA1, CA2, CA3 — depende: T032, T038, T051
  - nota: el campo de moto va en `src/renderer/catalog/vehicle-field.tsx` (archivo extra): lo reutiliza el editor de compatibilidades
- [x] T053 Crear la pantalla del catálogo con sus estados, espera de 120 ms, descarte de respuestas viejas y mensaje de búsqueda larga, y ponerla como «Catálogo» `Alt+T` en la barra e inicial de los dos roles — `src/renderer/catalog/catalog-screen.tsx`, `src/renderer/components/app-bar.tsx`, `src/renderer/app/app-shell.tsx` — hecho cuando: T027 pasa y los demás e2e de la 002 siguen en verde (en `access.e2e.ts`, sus casos anteriores) — cubre: CA1, CA2, CA3, CA11, CA13 — depende: T027, T050, T052
  - nota: T027 y los e2e de la 002 en verde dos veces; de la tecla al resultado con 5,000 productos, p95 175 ms. El e2e encontró que «Ver más» movía el foco antes de dibujar las piezas: corregido
- [x] T054 Dar al catálogo su aspecto final y su vista de diseño dentro del marco; quitar el texto provisional de «Mi contraseña» — `src/renderer/styles/base.css`, `src/renderer/design-preview/main.tsx`, `src/renderer/account/my-password-screen.tsx` — hecho cuando: `evaluate.mjs` pasa con `design/criterios.json` sobre la vista de diseño · verificación manual: Catálogo a 1366 y 1920 px contra `candidatos/c2-catalogo.html` y las correcciones 3 y 4 del acta — cubre: CA1, CA2, CA3 — depende: T053
  - nota: `evaluate.mjs` 9/9 puertas y 8/8 KPIs. La barra se junta un paso para caber en una línea a 1366 px · verificación manual OK 2026-12-22 (usuario)
- [x] T055 Crear la ficha con desactivar (confirmado) y reactivar — `src/renderer/catalog/product-sheet.tsx`, `src/renderer/catalog/catalog-screen.tsx`, `src/renderer/styles/base.css` — hecho cuando: los casos de lista, búsqueda, ficha e inactivos de T025 pasan · verificación manual: Ficha a 1366 y 1920 px contra `design.md` → Pantallas — cubre: CA4, CA11 — depende: T054
  - nota: confirmación reutilizable en `src/renderer/components/confirm-dialog.tsx` (archivo extra); la vista de diseño de la ficha se adelantó de T043 para poder revisarla · e2e dos veces · verificación manual OK 2026-12-22 (usuario)
- [x] T056 Crear el editor de compatibilidades y el diálogo de modelo nuevo — `src/renderer/catalog/fitments-editor.tsx`, `src/renderer/catalog/model-dialog.tsx`, `src/renderer/styles/base.css` — hecho cuando: agregar, quitar y universal tienen su tecla visible, universal con modelos pide confirmar y el foco vuelve a la captura; `pnpm lint` y `pnpm typecheck` limpios — cubre: CA8, CA9 — depende: T051, T038
  - nota: la acción sin repetir (doble `Enter`) va en `src/renderer/components/use-single-run.ts` (archivo extra); `field.tsx` admite un error común a varios campos (Desde y Hasta)
- [x] T057 Crear el alta, la edición y el duplicado, con el largo comprobado en la pantalla — `src/renderer/catalog/product-form.tsx`, `src/renderer/catalog/catalog-screen.tsx`, `src/renderer/styles/base.css` — hecho cuando: T026 pasa salvo salir por la barra o los atajos y los textos de la bitácora — cubre: CA5, CA6, CA7, CA8, CA9, CA13, TM3 — depende: T026, T055, T056
  - nota: T026 completo en verde dos veces. La captura no es un `<form>`: Chromium no entrega el `submit` de un diálogo anidado en otro formulario (lo encontró el e2e). TM3 comprobado rompiendo el texto del título de la ficha (HTML en lugar de texto): el e2e falla. Guardar con una moto elegida sin agregar lo señala en vez de perderla
- [x] T041 Preguntar antes de dejar una captura con cambios al cambiar de sección o cerrar sesión — `src/renderer/app/app-shell.tsx`, `src/renderer/catalog/product-form.tsx`, `src/renderer/catalog/catalog-screen.tsx` — hecho cuando: los casos de salir de T026 pasan — cubre: CA5 — depende: T057
  - nota: comprobado rompiendo la pregunta en `app-shell.tsx`: el e2e de salir falla
- [x] T042 Añadir la vista de diseño del alta y medirla — `src/renderer/design-preview/main.tsx`, `src/renderer/styles/base.css` — hecho cuando: `evaluate.mjs` pasa con `design/criterios-alta.json` · verificación manual: Alta a 1366 y 1920 px contra `candidatos/c2-alta.html` y las correcciones 1, 2 y 4 del acta — cubre: CA5, CA7, CA8 — depende: T041
  - nota: verificación manual OK 2026-12-22 (usuario)
  - nota: `evaluate.mjs` 9/9 puertas y 6/6 KPIs con `criterios-alta.json`. Corregida una regresión de T051: los radios de los formularios (también en Usuarios) salían enormes
- [x] T058 Crear la pantalla de motos y categorías, que antes de guardar dice cuántos modelos cambian al corregir una marca y comprueba el largo de los textos — `src/renderer/catalog/lists-screen.tsx`, `src/renderer/catalog/catalog-screen.tsx`, `src/renderer/styles/base.css` — hecho cuando: T024 y T025 pasan salvo los textos de la bitácora · verificación manual: a 1366 y 1920 px contra `design.md` → Pantallas — cubre: CA9, CA10, CA12 — depende: T024, T025, T042
  - nota: el diálogo de categoría va en `src/renderer/catalog/category-dialog.tsx` (archivo extra) y `selectable-row.tsx` gana `onFocus`: el e2e encontró que Supr y Editar podían actuar sobre el renglón de la otra lista; ahora el enfocado es siempre el elegido. T024 y T025 en verde dos veces; T024 comprobado mostrando las acciones al empleado: falla · verificación manual OK 2026-12-22 (usuario)
- [x] T043 Añadir las vistas de diseño de la Ficha y de Motos y categorías, y medir sus puertas — `src/renderer/design-preview/main.tsx`, `docs/specs/003-catalogo-compatibilidades/design/criterios-gestion.json`, `src/renderer/styles/base.css` — hecho cuando: `evaluate.mjs` pasa todas las puertas de las dos pantallas a 1366 y 1920 px — cubre: CA4, CA9, CA10 — depende: T058
  - nota: `evaluate.mjs` 9/9 puertas y 4/4 KPIs en las dos pantallas con `criterios-gestion.json`
- [x] T059 Mostrar los eventos nuevos en la bitácora con textos comprensibles — `src/renderer/audit/audit-text.ts`, `src/renderer/audit/audit-screen.tsx` — hecho cuando: T023, T025 y T026 pasan completos, con eventos reales de los servicios leídos en la bitácora — cubre: CA14 — depende: T023, T043
  - nota: textos hechos en T023; T025 y T026 los leen en la bitácora con eventos reales, dos veces

## Integración y documentación
- [x] T060 Actualizar `docs/security.md` (el empleado también lee el costo, riesgo aceptado; RS3.a y RS3.b siguen mitigadas con los canales nuevos) y `docs/roadmap.md` (002/R20 y 002/R31 atendidas) — `docs/security.md`, `docs/roadmap.md` — hecho cuando: los estados cambian por corrección y `python .ai/bin/aidd.py validate` no da errores — depende: T043
  - nota: RS3.a y RS3.b siguen mitigadas; costo visible para el empleado anotado como riesgo aceptado
- [x] T061 Correr la suite completa: tests, lint y tipos a la vez, los e2e dos veces y los de la app empaquetada sobre un build actual (`pnpm build:win`, sin ejecutar el instalador) — `e2e/packaged.e2e.ts` — hecho cuando: todo en verde y los e2e empaquetados ejecutados, ninguno omitido — cubre: CA12 — depende: T059
  - nota: 435 tests, lint y tipos en verde; 48/48 e2e dos veces, los 4 empaquetados sobre un build de hoy, ninguno omitido; p95 de la tecla al resultado 174–175 ms. El instalador se generó con otro nombre para no sobrescribir el 0.2.0 liberado (la versión sube en /release) y no se ejecutó
- [x] T062 Correr gitleaks, semgrep y SCA sobre lo tocado — `.ai/inspect/003-seguridad.md` — hecho cuando: sin hallazgos nuevos ni vulnerabilidades altas; lo que no esté instalado en local se anota y queda para el CI — depende: T059
  - nota: pnpm audit sin altas (3 moderadas y 1 baja, transitivas de desarrollo). gitleaks, semgrep y osv-scanner no están instalados en local: quedan para el CI. Informe en .ai/inspect/003-seguridad.md (no versionado)
- [x] T063 Escribir el e2e de salir mientras se guarda: con `Esc`, `Alt+T` y `Ctrl+Q` en el mismo instante que `Ctrl+G` se ve la ficha guardada sin pregunta; tras un código repetido, salir vuelve a preguntar — `e2e/product-form.e2e.ts` — hecho cuando: falla porque el diálogo queda sobre el producto guardado — cubre: CA5
  - nota: añadida durante /release (2026-12-22): el e2e de la bitácora fallaba 3 de 6 veces y destapó el defecto
- [x] T064 Ignorar la salida durante un guardado y poner el foco inicial en el mismo dibujo — `src/renderer/catalog/product-form.tsx`, `src/renderer/app/app-shell.tsx`, `src/renderer/components/use-single-run.ts` — hecho cuando: T063 pasa y `product-form.e2e.ts` repetido no falla — cubre: CA5 — depende: T063
  - nota: 28/28 con repetición y dos grupos a la vez. El foco inicial llegaba después del dibujo y un tecleo inmediato podía caer en Nombre
- [x] T065 Dejar en verde el CI del PR #4: huellas exactas de los dos falsos positivos de gitleaks y prueba de la matriz de acceso sin esperar al disco — `.gitleaksignore`, `src/main/ipc/access.test.ts` — hecho cuando: gitleaks 8.30.1 no encuentra fugas y la prueba termina muy por debajo de 5 s — cubre: CA12
  - nota: añadida durante /release (2026-12-22). Los dos hallazgos son `Temporal-2026`, contraseña inventada de los e2e. La matriz pasó de 13 a 25 canales; no se quitó ninguna comprobación ni se amplió el tope
## Correcciones de `/review` (ronda 1, 2026-12-23)
- [x] T066 Test de la edición con antes → después: un caso por cada campo (código, nombre, categoría, nº de parte, marca, medida, anaquel, notas, unidad y mínimo) que edita solo ese y comprueba que se guardó y su evento, y sus textos en la Bitácora; un evento anterior, sin valores, se lee como hoy — `src/main/catalog/products-service.test.ts`, `src/renderer/audit/audit-text.test.ts` — hecho cuando: fallan porque el evento solo nombra los campos — cubre: CA14 — añadida por /review: R1, R10
- [x] T067 Guardar el valor anterior y el nuevo de cada campo editado y mostrarlos en la Bitácora — `src/main/catalog/products-service.ts`, `src/shared/schemas/catalog.ts`, `src/renderer/audit/audit-text.ts` — hecho cuando: T066 pasa y `privacy.test.ts` sigue en verde — cubre: CA14 — depende: T066 — añadida por /review: R1
  - nota: los eventos de versiones anteriores se leen igual; el log sigue llevando solo nombres de campo
- [x] T068 Probar los años extremos en la consulta y la búsqueda por el valor nuevo, y no por el viejo, tras editar — `src/main/catalog/catalog-queries.test.ts`, `src/main/catalog/products-service.test.ts` — hecho cuando: pasan, y fallan al cambiar `<=` por `<`, `>=` por `>` o al no reescribir `search_key` — cubre: CA2, CA3 — añadida por /review: R8, R9
  - nota: cada rotura (`<`, `>`, `search_key` sin reescribir) hace fallar un caso
- [x] T069 Test de los textos del catálogo por combinación de filtros — `src/renderer/catalog/catalog-text.test.ts` — hecho cuando: falla porque con moto y categoría solo se nombra la moto — cubre: CA3, CA11 — añadida por /review: R4
- [x] T070 Nombrar todos los filtros puestos cuando no hay piezas — `src/renderer/catalog/catalog-text.ts`, `src/renderer/catalog/catalog-screen.tsx` — hecho cuando: T069 pasa — cubre: CA3, CA11 — depende: T069 — añadida por /review: R4
- [x] T071 Tests e2e del clic en la última moto de una lista larga, la región de avisos montada, el regreso con más de 100 caracteres, `Enter` a la primera pieza tras otra búsqueda, el aviso de motos y categorías que no se borra, la opción activa a la vista y anunciada, y la ficha del empleado con sus datos — `e2e/catalog.e2e.ts`, `e2e/access.e2e.ts` — hecho cuando: cada comprobación falla por su hallazgo, salvo la del empleado, que pasa hoy — cubre: CA2, CA3, CA4, CA13 — añadida por /review: R2, R5, R6, R7, R11, R13, R17, R18
  - nota: el caso de R11 se escribió con la corrección ya hecha: no se vio fallar antes
- [x] T072 Test e2e de la moto escrita sin confirmar: `Ctrl+G` la señala y no guarda, salir pregunta, borrarla basta para guardar; agregar y quitar se anuncian — `e2e/product-form.e2e.ts` — hecho cuando: falla porque hoy se guarda sin la moto — cubre: CA5, CA8 — añadida por /review: R3, R12, R19
- [x] T073 Aislar la capa de cada renglón y mantener montada la región de lista vacía — `src/renderer/styles/base.css` — hecho cuando: sus casos de T071 pasan y `evaluate.mjs` pasa con `design/criterios.json` — cubre: CA1, CA3 — depende: T071 — añadida por /review: R2, R6
- [x] T074 Releer con la última consulta válida, ir a la primera pieza tras otra búsqueda y dar aviso propio al fallo de motos y categorías — `src/renderer/catalog/catalog-screen.tsx`, `src/renderer/catalog/lists-screen.tsx` — hecho cuando: sus casos de T071 pasan — cubre: CA2, CA9, CA13 — depende: T071 — añadida por /review: R5, R11, R13
- [x] T075 Contar como pendiente la moto sin confirmar, limpiar su error al borrarla, y anunciar coincidencias y cambios — `src/renderer/catalog/vehicle-field.tsx`, `src/renderer/catalog/fitments-editor.tsx`, `src/shared/domain/fitment.ts` — hecho cuando: T072 y sus casos de T071 pasan — cubre: CA3, CA8 — depende: T071, T072 — añadida por /review: R3, R12, R17, R18, R19
  - nota: la vista de diseño (`design-preview/main.tsx`) enfoca el campo antes de escribir, como una persona
- [x] T076 Aclarar en la spec la escritura del código (CA5) y el antes → después de las ediciones (CA14), y actualizar observabilidad y la deuda 004/R12 — `docs/specs/003-catalogo-compatibilidades/spec.md`, `docs/observability.md`, `docs/roadmap.md` — hecho cuando: `python .ai/bin/aidd.py validate` no da errores en la 003 fuera de la review pendiente — cubre: CA5, CA14 — depende: T067 — añadida por /review: R1, R25
- [x] T077 Tests e2e de la categoría del filtro eliminada, `Enter` tras cambiar de moto, los avisos de «Motos y categorías» si no se puede releer, y la marca en la ficha del empleado y del administrador — `e2e/catalog.e2e.ts`, `e2e/access.e2e.ts`, `e2e/helpers/catalog-data.ts` — hecho cuando: los tres primeros fallan por su hallazgo; el de la marca pasa hoy — cubre: CA2, CA3, CA4, CA9, CA10 — añadida por /review: R27, R28, R29, R30
- [x] T078 Quitar del filtro una categoría que ya no existe, olvidar la pieza elegida con cualquier cambio de filtro y decir qué se guardó cuando falla la relectura — `src/renderer/catalog/catalog-screen.tsx`, `src/renderer/catalog/lists-screen.tsx` — hecho cuando: T077 pasa — cubre: CA2, CA3, CA9, CA10 — depende: T077 — añadida por /review: R27, R28, R29

- [x] T090 Actualizar `docs/architecture.md` según «Impacto en arquitectura» del plan — depende: T043
- [x] T091 Actualizar `docs/deployment.md` (rollback de 0.3.0 a 0.2.0), `docs/observability.md` (eventos nuevos) y `.ai/project.yaml` (`catalog_list_write`) — depende: T059
  - nota: de paso, el resumen de observability.md decía que la auditoría era «propuesta»: está en uso desde la 002
- [x] T092 Marcar spec como `implemented`

## Despliegue (lo ejecuta `/release`)

> `/review` omitida por decisión del usuario el 2026-12-22 («no hagas la review, libera la 0.3.0»): no hubo revisión independiente del código.

- [x] T095 Desplegar a staging y verificar criterios de aceptación — la PC de prueba con Windows
  - Instalar sobre v0.2.0 con perfiles y bitácora: se conservan, existe el respaldo `esquema-2` y el catálogo abre vacío con sus seis categorías.
  - Alta de un producto, cambio de precio y los dos eventos en «Bitácora».
  - nota: prueba de entrega OK 2026-12-22 (agente, autorizada por el usuario) en esta PC, con `Refaccionaria Setup 0.3.0.exe` (SHA-256 c4f6e3b4…6f767, commit c8d76cb) sobre `Refaccionaria Setup 0.2.0.exe`, con la carpeta de datos real apartada antes y restaurada después:
  - 0.2.0 con un administrador ficticio → 0.3.0 encima: respaldo `…-esquema-2.sqlite`, `db.migration.applied` versión 3; se conservan el perfil, su contraseña y su evento.
  - El Catálogo abre vacío («Aún no hay productos») con las seis categorías. Alta de «Balata de prueba» a $185.00 y cambio a $199.90: los dos eventos en Bitácora con antes → después.
  - Log sin errores ni avisos, y sin nombres, contraseñas ni piezas.
  - Rollback de ensayo: 0.2.0 reinstalada y el respaldo copiado → entra el mismo administrador.
  - Desinstalación: borra solo `%LOCALAPPDATA%/Programs/Refaccionaria`; repos y datos intactos.
  - Método: la ventana instalada se manejó por UI Automation de Windows. Prueba **con red**; en el taller se prueba sin red (T097).
- [x] T096 Aprobación humana para producción
  - aprobado por RickssDev el 2026-12-22 14:37 para v0.3.0 («desplegar v0.3.0 a produccion»)
- [x] T097 Desplegar a producción y vigilar métricas del plan (Rollout)
  - nota: PR #4 fusionado en `main` (02d0245) con el CI en verde; etiqueta anotada `v0.3.0` sobre c8d76cb, el commit del instalador probado (SHA-256 c4f6e3b4a080535ef314b794fdc145120689626bc555adff66052d00eef6f767). La instalación física en el taller (sin red; revisar después `db.migration.failed`, `ipc.failed` y `app.fatal` en `logs/app.log`) la hace el usuario
- [x] T098 Marcar spec como `released`

### Segunda entrega: v0.4.1, correcciones de la review
- Prueba de entrega OK 2026-12-23 (agente, autorizada por el usuario) en esta PC, con `Refaccionaria Setup 0.4.1.exe` (SHA-256 258efd99…3abb5, commit 3c94c3d) sobre `Refaccionaria Setup 0.4.0.exe` (bed2c995…0e72e), con la carpeta de datos real apartada antes y restaurada después:
  - 0.4.0 con un administrador y un producto ficticios, renombrado → 0.4.1 encima: se conservan el perfil, su contraseña, el producto y la bitácora; sin migración ni respaldo nuevo, como corresponde.
  - Renombrarlo en 0.4.1 deja «nombre «Balata vieja» → «Balata nueva»»; el evento de 0.4.0 se sigue leyendo «cambió: nombre». Una moto escrita sin confirmar se señala y no deja guardar; al borrarla, guarda.
  - Log sin errores ni avisos, y sin nombres, contraseñas, piezas ni precios.
  - Rollback de ensayo: 0.4.0 instalada encima → entra el mismo administrador, sigue el producto y los eventos nuevos se leen con el nombre del campo.
  - Desinstalación: borra solo `%LOCALAPPDATA%/Programs/Refaccionaria`; repos intactos y datos reales idénticos.
  - Método: teclado y UI Automation de Windows, **con red**. El clic en la lista de motos se probó en los e2e, no aquí.
- Aprobado por RickssDev el 2026-12-23 12:53 para v0.4.1 («desplegar v0.4.1 a produccion»)
- PR #6 fusionado en `main` (6eb0ae6) con el CI en verde; etiqueta anotada `v0.4.1` sobre 3c94c3d, el commit del instalador probado (SHA-256 258efd9984c2945cff5686c4ad633858d8958b30f0b73cc821b28064c303abb5). La instalación física en el taller (sin red; revisar después `ipc.failed` y `app.fatal` en `logs/app.log`) la hace el usuario

## Cobertura
| Criterio | Tarea(s) de test | Tarea(s) de implementación |
|---|---|---|
| CA1 | T014, T016, T025, T027 | T032, T034, T052, T053, T054, T073 |
| CA2 | T013, T016, T025, T039, T068, T071, T077 | T032, T034, T052, T053, T054, T074, T078 |
| CA3 | T014, T016, T025, T039, T068, T069, T071, T077 | T032, T034, T052, T053, T054, T070, T073, T075, T078 |
| CA4 | T016, T025, T071, T077 | T034, T043, T055 |
| CA5 | T013, T016, T017, T022, T026, T063, T072 | T032, T034, T036, T041, T042, T050, T057, T064, T076 |
| CA6 | T026 | T057 |
| CA7 | T012, T017, T018, T026 | T031, T036, T037, T042, T051, T057 |
| CA8 | T014, T017, T026, T072 | T032, T036, T042, T056, T057, T075 |
| CA9 | T018, T025, T026, T077 | T037, T043, T056, T057, T058, T074, T078 |
| CA10 | T011, T018, T025, T077 | T030, T037, T043, T058, T078 |
| CA11 | T011, T017, T025, T069 | T030, T036, T053, T055, T070 |
| CA12 | T019, T020, T024, T028, T061 | T033, T038, T040, T058 |
| CA13 | T016, T018, T019, T025, T026, T071 | T033, T034, T036, T037, T038, T053, T057, T074 |
| CA14 | T015, T017, T018, T021, T023, T025, T026, T066 | T033, T035, T036, T037, T059, T067, T076 |

| Amenaza (TM#) | Tarea(s) de control | Tarea(s) de test |
|---|---|---|
| TM1 | T033, T038, T040 | T019, T020, T024, T028 |
| TM2 | T034 | T016, T019 |
| TM3 | T057 | T026 |
| TM4 | T035, T036 | T015, T017 |
| TM5 | T030, T036 | T017, T019 |
| TM6 | T033, T038 | T019, T039 |
| TM7 | T036, T037, T038 | T021 |

| Cambio del plan (módulo) | Tarea(s) |
|---|---|
| docs/design/system.md, docs/design/system.html, src/renderer/styles/tokens.css | T001 |
| migrations/0003-catalogo.sql, test/fixtures/schema-2.sqlite | T002, T011, T030 |
| src/main/db/transaction.ts | T003, T005 |
| src/shared/domain/money.ts | T012, T031 |
| src/shared/domain/lookup-key.ts | T013, T032 |
| src/shared/domain/fitment.ts | T014, T032 |
| src/main/catalog/catalog-queries.ts | T016, T034, T039 |
| src/main/catalog/products-service.ts | T017, T036 |
| src/main/catalog/lists-service.ts | T018, T037 |
| src/main/audit/audit-log.ts | T015, T035 |
| src/main/ipc/channels/catalog.ts, src/main/bootstrap.ts | T019, T021, T038 |
| src/shared/access/policy.ts, src/shared/ipc/channels.ts, src/shared/schemas/catalog.ts, src/preload/index.ts | T020, T028, T033, T040 |
| src/renderer/components/use-shortcuts.ts | T022, T050 |
| src/renderer/components/app-bar.tsx, src/renderer/app/app-shell.tsx | T027, T041, T053 |
| src/renderer/components/field.tsx, src/renderer/components/select-field.tsx | T051 |
| src/renderer/catalog/ | T041, T052, T053, T055, T056, T057, T058, T064 |
| src/renderer/audit/audit-screen.tsx, src/renderer/audit/audit-text.ts | T023, T059 |
| src/renderer/account/my-password-screen.tsx | T054 |
| src/renderer/styles/base.css, src/renderer/design-preview/main.tsx | T040, T042, T043, T051, T052, T054, T055, T056, T057, T058 |
| eslint.config.js | T004 |
| e2e/ (nuevos y existentes) | T024, T025, T026, T027, T028, T061 |
| docs/architecture.md, docs/security.md, docs/observability.md, docs/deployment.md, .ai/project.yaml, docs/roadmap.md | T060, T090, T091 |

| Requisito no funcional | Tarea(s) de test o verificación manual (T095) |
|---|---|
| Resultados en < 300 ms (p95) con 5,000 productos | T025, T039 |
| WCAG 2.2 AA y teclado completo | T025, T026 |
| Sin red | T027 |
| Importes exactos al centavo | T004, T012 |
| Actualizar desde v0.2.0 conserva perfiles y bitácora | T011 · T095 |
