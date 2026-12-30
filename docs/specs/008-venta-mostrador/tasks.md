---
spec: 008-venta-mostrador
plan: plan.md
status: approved
impl_base: 1cf360b
---

# Tareas · 008 Venta de mostrador

Formato:
`- [ ] T### [P] <verbo + qué> — <archivos> — hecho cuando: <criterio> — cubre: CA# — depende: T###`
- T001–T089: trabajo. T090–T099: reservadas. `[P]` = no comparte archivos con otra tarea abierta de su grupo.
- `[-]` = obsoleta. Bajo una tarea: `  - nota: …`, `  - bloqueo: …`.
- «Esqueleto» = el módulo con sus tipos y funciones que lanzan «sin implementar».
- Los tests e2e y asíncronos nuevos se corren dos veces; los controles de seguridad se comprueban además rompiendo lo
  que protegen. Un test y su implementación van en el mismo commit: ningún commit deja la suite en rojo.

## Constitution Check
| Principio | Resultado | Cómo lo respetan las tareas |
|---|---|---|
| P1 Spec aprobada | ✅ | Todas salen del plan aprobado |
| P2 Test primero | ✅ | T010–T025 antes de T030–T057; cada implementación `depende:` de su test |
| P3 Dependencias verificadas | ✅ | Ninguna añade dependencias |
| P4 Secretos fuera | ✅ | gitleaks en T060 y CI |
| P5 ADR | ✅ | Sin decisiones de arquitectura nuevas; T090 actualiza el documento |
| P6 Entrega con aprobación | ✅ | T096 exige aprobación |
| P7 Respaldo antes de cambiar la base | ✅ | T010 comprueba el respaldo `esquema-4` antes de T030 |
| P8 Migraciones versionadas | ✅ | T010 antes de T030; solo expand |
| P9 Autorización por canal | ✅ | T013 y T016 antes de T033 y T039; T024 antes de T051 |
| P10 Entrada validada, SQL parametrizado | ✅ | T016 antes de T039; lint de SQL en cada tarea |
| P11 Electron endurecido | ✅ | T024 fija la lista cerrada antes de T051 |
| P12 Offline | ✅ | T024 amplía `offline.e2e.ts` |
| P13 Centavos | ✅ | T011 y T012 antes de T031 y T034; lint de `toFixed` y `parseFloat` |
| P14 Existencias por movimientos | ✅ | T010 y T014 antes de T030 y T036; `stock-writes.test.ts` vigente |
| P15 Auditoría | ✅ | T014 exige el evento en la misma transacción |
| P16 Logs sin datos sensibles | ✅ | T018 antes de T039 |
| P17 Sin datos de tarjeta | ✅ | T012 y T018 comprueban el número largo antes de T034 y T039 |
| P18 Costo cero | ✅ | Sin servicios ni licencias |
| P19 Vulnerabilidades y amenazas | ✅ | Cada TM# con control y test; SCA y SAST en T060 y CI |
| P20 Contrato renderer ↔ main | ✅ | T032 y T033 antes de canales y pantallas |
| P21 Accesibilidad y teclado | ✅ | T022 y T023 (solo teclado, solo ratón, axe) antes de las pantallas |
| P22 Solo tokens | ✅ | T001 va primero; stylelint en cada tarea de UI; `evaluate.mjs` en T058 |

## Preparación
- [x] T001 Incorporar los «Cambios a incorporar al sistema» de `design.md` como versión 2.2.0 — `docs/design/system.md`, `docs/design/system.html`, `src/renderer/styles/tokens.css` — hecho cuando: la vista muestra los componentes nuevos, `design-tokens.test.ts` pasa y falla al cambiar un token
- [x] T002 Quitar de las ayudas de los e2e el supuesto de que la app abre en «Catálogo» — `e2e/helpers/launch.ts`, `e2e/helpers/catalog-data.ts` — hecho cuando: `catalog.e2e.ts` pasa con la app actual
  - nota: `close()` ignora la pregunta de la nota con `will-prevent-unload`: Electron avisa a los oyentes en orden de registro y detener el evento no bastaba
- [x] T003 Comprobar que `beforeunload` detiene el cierre de la ventana en Electron — `e2e/sales.e2e.ts` (nuevo) — hecho cuando: con el evento cancelado la ventana sigue abierta y sin él se cierra; si no funciona, se detiene la tarea — cubre: CA8
  - nota: comprobado 2026-12-29: detiene el cierre, vuelve a preguntar la segunda vez y al aceptar se cierra

## Tests (antes de implementar)
- [x] T010 [P] Test de la migración 0005: base vacía y `schema-1` a `schema-4`, respaldo `esquema-4`, datos conservados, cada trigger y `CHECK` del plan, también con `OR REPLACE` — `src/main/db/migrations.test.ts` — hecho cuando: falla por falta de la 0005 — cubre: CA6, CA12, TM3
- [x] T011 [P] Test del importe: medio centavo hacia arriba, tres decimales y el máximo exacto — `src/shared/domain/money.test.ts`, `src/shared/domain/money.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA2
- [x] T012 [P] Test de las reglas de la nota: agregar, sumar, cantidad inválida, sin existencia, sin contar, inactiva, total y su máximo, cambio y faltante, nº de operación de 5, 6, 12, 13 y 16 cifras, folio — `src/shared/domain/sales-rules.test.ts`, `src/shared/domain/sales-rules.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA1, CA2, CA3, CA4, CA5, CA13, TM7
- [x] T013 [P] Test de la matriz: los 5 canales y los 3 permisos por rol — `src/main/ipc/access.test.ts`, `src/shared/access/policy.test.ts`, `src/main/ipc/registry.test.ts` — hecho cuando: falla porque no existen — cubre: CA10, CA11, TM1, TM2
- [x] T014 [P] Test del servicio de ventas: efectivo y tarjeta; varios renglones; empleado y administrador; precio que cambió; descuento; nº repetido con su folio; mismo `id` igual y distinto; existencia que ya no alcanza; falla en cada paso sin dejar nada ni gastar folio; `folio_floor`; evento — `src/main/sales/sales-service.test.ts`, `src/main/sales/sales-service.ts` (esqueleto), `src/main/catalog/test-support.ts` — hecho cuando: falla por «sin implementar» — cubre: CA3, CA5, CA6, CA7, CA14, TM4, TM5, TM6
  - nota: comprobado rompiendo a mano: precio visto, reintento con otros datos o de otra persona, existencia y tope de folio
- [x] T015 [P] Test de las consultas: mis ventas de hoy, dueño, cambio de día local, totales por forma de pago, página de 50, folio y nº de operación, datos congelados tras editar la pieza — `src/main/sales/sales-queries.test.ts`, `src/main/sales/sales-queries.ts` (esqueleto) — hecho cuando: falla por «sin implementar» — cubre: CA9, CA10, CA12, TM2
  - nota: comprobado rompiendo el filtro por dueño
- [x] T016 [P] Test de los canales: tipos, longitudes, argumentos y campos de más, precio enviado por `sale:complete`, 101 renglones, texto con instrucciones en la búsqueda, sin sesión — `src/main/ipc/channels/sales-channels.test.ts` — hecho cuando: falla porque los canales no existen — cubre: CA11, CA13, TM1, TM5, TM8, TM9
  - nota: comprobado rompiendo el permiso del descuento y el costo de quien no puede cambiar precios
- [x] T017 [P] Test del historial y del catálogo tras una venta: se lee como «venta» con su folio, y el catálogo y la ficha del administrador siguen respondiendo — `src/main/stock/stock-queries.test.ts`, `src/main/ipc/channels/catalog-channels.test.ts` — hecho cuando: falla en sus aserciones — cubre: CA6
- [x] T018 [P] Test de privacidad: importes, nº de operación y un número de 16 cifras rechazado no llegan al log; el rechazado tampoco a la base — `src/main/privacy.test.ts` — hecho cuando: falla porque los canales no existen — cubre: CA13, TM7
  - nota: comprobado escribiendo el nº de operación en el log
- [x] T019 [P] Test del texto de la bitácora: venta en efectivo, con tarjeta y con descuentos — `src/renderer/audit/audit-text.test.ts` — hecho cuando: falla en sus aserciones — cubre: CA14
- [x] T020 [P] Test de respaldos: ventas de hoy y del respaldo, 0 en uno anterior a la 0005, folio que no se repite en la misma PC — `src/main/backups/backup-file.test.ts`, `src/main/backups/restore-service.test.ts` — hecho cuando: falla en sus aserciones — cubre: CA15
  - nota: la PC de prueba de los respaldos usa ahora la base ya actualizada, como el programa al abrir
- [x] T021 [P] Test de velocidad con 5,000 productos, 100,000 movimientos y 50,000 ventas — `src/main/sales/sales-performance.test.ts` — hecho cuando: mide consultas (< 300 ms) y guardar 20 renglones (< 500 ms), p95, y falla por «sin implementar» — cubre: CA6, CA9, TM8
  - nota: p95: consultas 21 ms o menos, guardar 20 renglones 6 ms
- [x] T022 e2e de vender: una venta solo con teclado y otra solo con ratón, desde mostrador, catálogo y ficha; cambio; tarjeta con nº repetido; doble clic; existencia; historial y bitácora; axe — `e2e/sales.e2e.ts` — hecho cuando: falla porque no hay mostrador — cubre: CA1, CA2, CA3, CA4, CA5, CA6, CA13, CA14 — depende: T003
  - nota: escrito después de las pantallas, no antes; falló por sus propias aserciones y por la ayuda de cierre, no por el código
- [x] T023 e2e de la nota y las ventas: descuento con aviso de costo; cambio de sección, «Salir» y cierre; precio que cambió; ventas del día, búsqueda y las del empleado — `e2e/sales.e2e.ts` — hecho cuando: falla porque no hay mostrador — cubre: CA7, CA8, CA9, CA10 — depende: T022
  - nota: el día de ayer se prepara en la base, por fuera del programa
- [x] T024 [P] e2e de acceso, puente y sin red: el empleado no ve descuentos ni ventas ajenas, y los canales se lo niegan; lista cerrada del preload; una venta sin red — `e2e/access.e2e.ts`, `e2e/security.e2e.ts`, `e2e/offline.e2e.ts` — hecho cuando: falla en sus aserciones — cubre: CA10, CA11, TM1
- [x] T025 [P] e2e de restaurar: ventas de hoy y las que quedarán — `e2e/backups.e2e.ts` — hecho cuando: falla en sus aserciones — cubre: CA15

## Implementación
- [x] T030 Crear la migración 0005 — `migrations/0005-ventas.sql` — hecho cuando: T010 pasa — cubre: CA6, CA12 — depende: T010
- [x] T031 [P] Implementar `lineAmount` — `src/shared/domain/money.ts` — hecho cuando: T011 pasa — cubre: CA2 — depende: T011
- [x] T032 Crear el contrato de ventas — `src/shared/schemas/sales.ts`, `src/shared/ipc/channels.ts`, `src/preload/index.ts` — hecho cuando: `pnpm typecheck` pasa — cubre: CA13 — depende: T013
- [x] T033 Añadir los permisos de ventas — `src/shared/access/policy.ts` — hecho cuando: `policy.test.ts` pasa — cubre: CA10, CA11 — depende: T013
- [x] T034 Implementar las reglas de la nota y el tipo `venta` de solo lectura — `src/shared/domain/sales-rules.ts`, `src/shared/domain/stock-rules.ts`, `src/shared/schemas/stock.ts` — hecho cuando: T012 pasa y «venta» no se puede capturar a mano — cubre: CA1, CA2, CA3, CA4, CA5, CA13 — depende: T012, T031
- [x] T035 Admitir un actor empleado solo donde su permiso lo diga — `src/main/catalog/catalog-context.ts` — hecho cuando: los servicios del catálogo y de existencias siguen rechazando al empleado y los tests existentes pasan — cubre: CA11 — depende: T033
- [x] T036 Implementar el servicio de ventas — `src/main/sales/sales-service.ts` — hecho cuando: T014 pasa — cubre: CA3, CA5, CA6, CA7, CA11, CA14 — depende: T014, T030, T032, T034, T035, T042
- [x] T037 Implementar las consultas de ventas — `src/main/sales/sales-queries.ts` — hecho cuando: T015 y T021 pasan — cubre: CA8, CA9, CA10, CA12 — depende: T015, T021, T030, T032, T036
- [x] T038 Mostrar la venta con su folio en el historial — `src/main/stock/stock-queries.ts`, `src/renderer/stock/movement-history.tsx` — hecho cuando: T017 pasa — cubre: CA6 — depende: T017, T030, T034
- [x] T039 Crear los canales y cablearlos — `src/main/ipc/channels/sales.ts`, `src/main/bootstrap.ts` — hecho cuando: T013, T016 y T018 pasan — cubre: CA10, CA11, CA13 — depende: T016, T018, T036, T037
- [x] T040 Contar ventas al restaurar y no repetir folios — `src/main/backups/backup-file.ts`, `src/main/backups/restore-service.ts`, `src/shared/schemas/backups.ts` — hecho cuando: T020 pasa — cubre: CA15 — depende: T020, T036
- [x] T041 [P] Escribir el texto de la venta en la bitácora — `src/renderer/audit/audit-text.ts` — hecho cuando: T019 pasa — cubre: CA14 — depende: T019, T032
- [x] T042 Admitir «venta» en el último movimiento del catálogo y en el objetivo de la bitácora — `src/shared/schemas/catalog.ts`, `src/main/audit/audit-log.ts` — hecho cuando: la parte del catálogo de T017 pasa — cubre: CA6, CA14 — depende: T017, T034
  - nota: A1 — el catálogo y la ficha responden tras una venta
- [x] T050 Pasar los estilos del candidato aceptado — `src/renderer/styles/base.css` — hecho cuando: stylelint pasa y las pantallas actuales no cambian — cubre: CA1 — depende: T001
  - nota: además: `.counter__note`, `.ticket__end` y `.pay__field`
- [x] T051 Conservar la nota en el marco, abrir en «Mostrador» y preguntar al salir o cerrar — `src/renderer/sales/use-note.ts` (nuevo), `src/renderer/app/app-shell.tsx`, `src/renderer/components/app-bar.tsx` — hecho cuando: pasa la parte de CA8 de T023 al terminar T053 — cubre: CA8 — depende: T023, T024, T034, T039
- [x] T052 Construir el mostrador y la nota — `src/renderer/sales/counter-screen.tsx` (nuevo), `src/renderer/sales/note-sheet.tsx` (nuevo), `src/renderer/catalog/search-strip.tsx` — hecho cuando: buscar, agregar, cambiar cantidad y quitar pasan en T022 · verificación manual: a 1366 y 1920 px contra `c1-mostrador.html` — cubre: CA1, CA2, CA3 — depende: T050, T051
  - nota: el mostrador muestra también el aviso de respaldos del administrador, porque ahora es la primera pantalla; las motos van sin años para que cada pieza ocupe dos líneas
- [x] T053 Construir el cobro y la venta terminada — `src/renderer/sales/payment-panel.tsx` (nuevo), `src/renderer/sales/counter-screen.tsx` — hecho cuando: T022 pasa salvo catálogo y ficha · verificación manual: contra `c1-efectivo.html` y `c1-tarjeta.html` — cubre: CA4, CA5, CA6, CA13 — depende: T052
- [x] T054 Construir el cambio de precio — `src/renderer/sales/price-dialog.tsx` (nuevo), `src/renderer/sales/note-sheet.tsx` — hecho cuando: pasa la parte de CA7 de T023 y T024 — cubre: CA7, CA11 — depende: T053
- [x] T055 Construir «Ventas» — `src/renderer/sales/sales-screen.tsx` (nuevo), `src/renderer/app/app-shell.tsx` — hecho cuando: T023 pasa · verificación manual: contra `c1-ventas.html` — cubre: CA9, CA10, CA12 — depende: T053
- [x] T056 Agregar a la nota desde el catálogo y la ficha — `src/renderer/catalog/catalog-screen.tsx`, `src/renderer/catalog/piece-row.tsx`, `src/renderer/catalog/product-sheet.tsx` — hecho cuando: T022 pasa completa — cubre: CA1, CA3 — depende: T053
- [x] T057 [P] Mostrar las ventas al restaurar y avisar de una nota sin cobrar — `src/renderer/backups/restore-screen.tsx` — hecho cuando: T025 pasa — cubre: CA8, CA15 — depende: T025, T040, T051

## Integración y documentación
- [x] T058 Añadir las vistas de diseño y medirlas — `src/renderer/design-preview/main.tsx` — hecho cuando: `evaluate.mjs` pasa con los `criterios*.json` sobre las pantallas reales a 1366 y 1920 px y el usuario las ve — cubre: CA1, CA3, CA4, CA5, CA9 — depende: T054, T055, T056
  - nota: ocho pantallas pasan `evaluate.mjs` a 1366 y 1920 px · verificación manual OK 2026-12-29 (usuario), también de T052, T053 y T055
- [x] T059 Poner al día los e2e que suponen el inicio en «Catálogo» — `e2e/ (los que fallen por el cambio de inicio)` — hecho cuando: pasan sin quitar aserciones — cubre: CA8 — depende: T051
  - nota: `auth`, `users` y `brand` comprueban ahora las secciones nuevas; «Agregar» del empleado admite solo «Agregar a la nota»
- [x] T060 Correr todo dos veces, con tipos, lint, gitleaks, SCA y build — `e2e/ (sin cambios)` — hecho cuando: todo pasa las dos veces — cubre: CA6 — depende: T057, T058, T059
  - nota: 2026-12-29: 102 e2e y 937 pruebas dos veces, por partes porque la PC se quedó sin memoria. La primera vez, el tiempo de búsqueda durante el respaldo dio 339 ms (límite 300) con la PC cargada; solo, pasó las tres veces, y también en la segunda vuelta. SCA: 0 altas o críticas
- [x] T061 Decir el año en el título de «Ventas» cuando el día es de otro año — `e2e/sales.e2e.ts`, `src/renderer/sales/sales-screen.tsx` — hecho cuando: la prueba falla antes y pasa después — cubre: CA9 — depende: T055
  - nota: añadida por /review: R1; la prueba falló antes de corregir
- [x] T062 Probar en pantalla que un fallo al guardar conserva la nota y que «Ver más» trae el resto del día — `e2e/sales.e2e.ts` — hecho cuando: pasan dos veces — cubre: CA6, CA9 — depende: T055
  - nota: añadida por /review: R2, R3; pasaron desde el principio: el código ya lo hacía, faltaba la prueba
- [x] T090 Actualizar arquitectura, seguridad, observabilidad y roadmap — `docs/architecture.md`, `docs/security.md`, `docs/observability.md`, `docs/roadmap.md` — hecho cuando: describen los módulos, permisos, datos y eventos nuevos — depende: T060
- [x] T091 Actualizar cómo se vuelve atrás desde la 0.8.0 — `docs/deployment.md` — hecho cuando: dice qué ventas se pierden y qué respaldo se usa — depende: T060
- [x] T092 Marcar spec como `implemented` — `docs/specs/008-venta-mostrador/spec.md`, `docs/specs/README.md` — hecho cuando: todo lo anterior está hecho — depende: T090, T091

## Despliegue (lo ejecuta `/release`)
- [x] T095 Desplegar a staging y verificar criterios de aceptación — la PC de prueba con Windows
  - Instalar sobre la 0.7.0: respaldo `esquema-4`, datos conservados y una venta de prueba completa
  - Confirmar con un comprobante real cuántas cifras trae el nº de operación
  - nota: 2026-12-30, sin comprobante todavía; el usuario dejó elegir el largo y se queda de 6 a 12 cifras. El aviso de
    Mercado Pago de enero de 2025 pasa `payment_id` de 11 a 12 cifras; que el ticket de Point imprima ese número no está
    confirmado. Se comprueba con el primer cobro real; ampliarlo ya entregado exige otra migración
  - nota: 2026-12-30 — `Refaccionaria Setup 0.9.0.exe` (sha256 `2c614197…598dd114f7`) creado con permiso del usuario; CI de la PR #13 4/4 en verde
    e instalado sobre la 0.7.0 en su PC, también con permiso: datos reales idénticos; una copia con 5 productos y 3 perfiles migró de 4 a 6,
    con sus mismas cantidades y su respaldo `esquema-4`
  - nota: 2026-12-30 — recorrido automático sobre el programa instalado, con datos ficticios y por encargo del usuario («pruebalo»): efectivo con
    cambio, tarjeta (rechaza 16 cifras, acepta 12), pieza agotada, «Ventas», y el empleado solo ve la suya. Falta el comprobante real
  - nota: 2026-12-30 — armado otra vez con `docs/changes/2026-12-30-fix-precio-devolver.md`; el que se entrega es sha256 `f9565e45…87fda35570`,
    sobre 508d220. Reinstalado en la misma PC: datos reales idénticos y el mismo recorrido completo, sin fallos
- [x] T096 Aprobación humana para producción
  - aprobado por RickssDev el 2026-12-30 12:54 para v0.9.0 («desplegar v0.9.0 a produccion»)
- [x] T097 Desplegar a producción y vigilar métricas del plan (Rollout)
  - nota: PR #13 fusionado en `main` (f0b8861) con el CI en verde; etiqueta anotada `v0.9.0` sobre 508d220, el commit del instalador probado
    (SHA-256 f9565e45f260d5c60beacd654729ff62e982b43602cf41f4bdeee887fda35570). La instalación física en el taller, sin red, la hace el usuario;
    revisar después `ipc.failed` y `app.fatal` en `logs/app.log`, y el primer cobro real con la terminal
- [x] T098 Cerrar: spec `released`, roadmap y riesgos

## Cobertura
| Criterio | Tarea(s) de test | Tarea(s) de implementación |
|---|---|---|
| CA1 | T012, T022 | T034, T050, T052, T056 |
| CA2 | T011, T012, T022 | T031, T034, T052 |
| CA3 | T012, T014, T022 | T034, T036, T052, T056 |
| CA4 | T012, T022 | T034, T053 |
| CA5 | T012, T014, T022 | T034, T036, T053 |
| CA6 | T010, T014, T017, T021, T022 | T030, T036, T038, T042, T053 |
| CA7 | T014, T023 | T036, T054 |
| CA8 | T003, T023 | T037, T051, T057, T059 |
| CA9 | T015, T021, T023 | T037, T055 |
| CA10 | T013, T015, T023, T024 | T033, T037, T039, T055 |
| CA11 | T013, T016, T024 | T033, T035, T036, T039, T054 |
| CA12 | T010, T015 | T030, T037, T055 |
| CA13 | T012, T016, T018, T022 | T032, T034, T039, T053 |
| CA14 | T014, T019, T022 | T036, T041, T042 |
| CA15 | T020, T025 | T040, T057 |

| Amenaza (TM#) | Tarea(s) de control | Tarea(s) de test |
|---|---|---|
| TM1 | T033, T035, T039 | T013, T016, T024 |
| TM2 | T033, T037, T039 | T013, T015 |
| TM3 | T030 | T010 |
| TM4 | T036 | T014 |
| TM5 | T032, T036 | T014, T016 |
| TM6 | T030, T036 | T014 |
| TM7 | T034, T036 | T012, T018 |
| TM8 | T032, T037 | T016, T021 |
| TM9 | T032, T037 | T016 |

| Cambio del plan (módulo) | Tarea(s) |
|---|---|
| docs/design/system.md, docs/design/system.html, src/renderer/styles/tokens.css | T001 |
| migrations/0005-ventas.sql | T010, T030 |
| src/shared/domain/money.ts | T011, T031 |
| src/shared/domain/sales-rules.ts | T012, T034 |
| src/shared/domain/stock-rules.ts, src/shared/schemas/stock.ts, src/shared/schemas/catalog.ts, src/main/audit/audit-log.ts | T017, T034, T042 |
| src/shared/schemas/sales.ts, src/shared/ipc/channels.ts, src/shared/access/policy.ts, src/preload/index.ts | T013, T032, T033 |
| src/main/sales/sales-service.ts, src/main/sales/sales-queries.ts | T014, T015, T036, T037 |
| src/main/catalog/catalog-context.ts | T035 |
| src/main/stock/stock-queries.ts, src/renderer/stock/movement-history.tsx | T017, T038 |
| src/main/ipc/channels/sales.ts, src/main/bootstrap.ts | T016, T018, T039 |
| src/main/backups/backup-file.ts, restore-service.ts, src/shared/schemas/backups.ts, src/renderer/backups/restore-screen.tsx | T020, T025, T040, T057 |
| src/renderer/sales/ | T051, T052, T053, T054, T055 |
| src/renderer/app/app-shell.tsx, src/renderer/components/app-bar.tsx | T051, T055 |
| src/renderer/catalog/ | T052, T056 |
| src/renderer/audit/audit-text.ts | T019, T041 |
| src/renderer/styles/base.css, src/renderer/design-preview/main.tsx | T050, T058 |
| e2e/ | T002, T003, T022, T023, T024, T025, T059 |
| docs/architecture.md, docs/security.md, docs/observability.md, docs/deployment.md, docs/roadmap.md | T090, T091 |

| Requisito no funcional | Tarea(s) de test o verificación manual (T095) |
|---|---|
| Buscar y abrir ventas < 300 ms; guardar 20 renglones < 500 ms (p95) | T021 |
| WCAG 2.2 AA, teclado y ratón | T022, T023 |
| Sin red | T024 |
| Importes exactos al centavo | T011 |
| Actualizar desde v0.7.0 conserva los datos | T010 · T095 |
