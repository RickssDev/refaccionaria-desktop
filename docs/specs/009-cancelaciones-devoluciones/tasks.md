---
spec: 009-cancelaciones-devoluciones
plan: plan.md
status: approved
impl_base: 6807699
---

# Tareas · 009 Cancelaciones y devoluciones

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
| P1 Spec aprobada | ✅ | Todas salen del plan |
| P2 Test primero | ✅ | T010–T022 antes de T030–T055; los e2e, antes que las pantallas |
| P3 Dependencias verificadas | ✅ | Ninguna añade dependencias |
| P4 Secretos fuera | ✅ | gitleaks en T061 y CI |
| P5 ADR | ✅ | Sin decisiones de arquitectura nuevas; T090 actualiza el documento |
| P6 Entrega con aprobación | ✅ | T096 exige aprobación |
| P7 Respaldo antes de cambiar la base | ✅ | T010 comprueba el respaldo antes de T030 |
| P8 Migraciones versionadas | ✅ | T010 antes de T030; solo expand |
| P9 Autorización por canal | ✅ | T013 antes de T032; T021 antes de T053 |
| P10 Entrada validada, SQL parametrizado | ✅ | T016 antes de T037; lint de SQL en cada tarea |
| P11 Electron endurecido | ✅ | T021 fija la lista cerrada antes de las pantallas |
| P12 Offline | ✅ | T021 amplía `offline.e2e.ts` |
| P13 Centavos | ✅ | T011 y T012 antes de T031 y T033 |
| P14 Existencias por movimientos | ✅ | T010 y T014 antes de T030 y T035; `stock-writes.test.ts` vigente |
| P15 Auditoría | ✅ | T014 exige el evento en la misma transacción |
| P16 Logs sin datos sensibles | ✅ | T018 antes de T037 |
| P17 Sin datos de tarjeta | ✅ | T012 y T018 prueban un número largo en el motivo |
| P18 Costo cero | ✅ | Sin servicios ni licencias |
| P19 Vulnerabilidades y amenazas | ✅ | Cada TM# con control y test; SCA y SAST en T061 y CI |
| P20 Contrato renderer ↔ main | ✅ | T032 antes del canal y las pantallas |
| P21 Accesibilidad y teclado | ✅ | T020 (solo teclado, solo ratón, axe) antes de las pantallas |
| P22 Solo tokens | ✅ | T001 va primero; stylelint en cada tarea de UI; `evaluate.mjs` en T060 |

## Preparación
- [x] T001 Incorporar los «Cambios a incorporar al sistema» de `design.md` como versión 2.3.0 — `docs/design/system.md`, `docs/design/system.html`, `src/renderer/styles/tokens.css` — hecho cuando: la vista muestra los componentes nuevos y `design-tokens.test.ts` pasa
- [x] T002 Guardar una base del esquema 5 con ventas ficticias — `test/fixtures/schema-5.sqlite` (nuevo) — hecho cuando: la abre el programa actual y `gitleaks` no encuentra nada

## Tests (antes de implementar)
- [x] T010 [P] Test de la migración 0006: base vacía y `schema-1` a `schema-5`, respaldo previo, datos conservados, cada trigger y `CHECK` del plan, también con `OR REPLACE` — `src/main/db/migrations.test.ts` — hecho cuando: falla por falta de la 0006 — cubre: CA3, CA10, TM3, TM5 — depende: T002
  - nota: comprobado quitando cada control de la 0006, uno a la vez: las 24 veces falla alguna prueba
- [x] T011 [P] Test del importe con signo — `src/shared/domain/money.test.ts`, `src/shared/domain/money.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA7
- [x] T012 [P] Test de las reglas de devolución: lo que queda; dinero de partes con decimales que suma lo cobrado; de más, cero, vacía; pieza sin elegir buena o dañada; motivo de 2, 3, 200 y 201 caracteres y con 12, 13 y 16 cifras; estado de la venta — `src/shared/domain/returns-rules.test.ts` (nuevo), `src/shared/domain/returns-rules.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA2, CA3, CA6, CA11, TM6
- [x] T013 [P] Test de la matriz: `sale:return` y `sales.return` por rol — `src/main/ipc/access.test.ts`, `src/shared/access/policy.test.ts`, `src/main/ipc/registry.test.ts` — hecho cuando: falla porque no existen — cubre: CA9, TM1
- [x] T014 [P] Test del servicio: cancelar; devolver en partes hasta completar; buena y dañada; inactiva; existencia al tope; ya cancelada; cancelar con devoluciones; mismo `id` igual y distinto; falla en cada paso sin dejar nada; evento — `src/main/sales/returns-service.test.ts` (nuevo), `src/main/sales/returns-service.ts` (esqueleto) — hecho cuando: falla por «sin implementar» — cubre: CA1, CA2, CA3, CA4, CA6, CA12, TM4, TM5
  - nota: comprobado rompiendo a mano: permiso, repetición, venta con devoluciones, pieza dañada, tope de existencia
- [x] T015 [P] Test de las consultas: lista por hora con ventas y devoluciones; devolución de una venta de otro día; el día pasado no cambia; dinero regresado del efectivo, también negativo; página de 50 con empates de hora; empleado sin motivo ni persona ni lo ajeno; nº de operación de una cancelada sigue usado — `src/main/sales/sales-queries.test.ts`, `src/main/sales/sales-service.test.ts` — hecho cuando: falla en sus aserciones — cubre: CA5, CA7, CA8, CA10, TM2
  - nota: A4 — comprobado quitando el control del número de operación: falla la prueba de la venta cancelada
  - nota: comprobado rompiendo lo que no ve el empleado: motivo, quién, ventas ajenas y total regresado
- [x] T016 [P] Test del canal: tipos, longitudes, campos de más, posición repetida, 101 renglones, cantidad en una cancelación, texto con instrucciones en el motivo — `src/main/ipc/channels/sales-channels.test.ts` — hecho cuando: falla porque el canal no existe — cubre: CA11, TM7
- [x] T017 [P] Test del historial y del catálogo: «cancelación» y «devolución» con el folio de la venta — `src/main/stock/stock-queries.test.ts`, `src/main/ipc/channels/catalog-channels.test.ts` — hecho cuando: falla en sus aserciones — cubre: CA4
- [x] T018 [P] Test de privacidad: importes, motivo y un número de 16 cifras rechazado no llegan al log; el rechazado tampoco a la base — `src/main/privacy.test.ts` — hecho cuando: falla porque el canal no existe — cubre: CA11, TM6
  - nota: comprobado dejando pasar el número de tarjeta y escribiendo el motivo en el log: falla
- [x] T019 [P] Test de los textos y del respaldo: bitácora de cancelación y devolución; restaurar uno con devoluciones y uno del esquema 5 — `src/renderer/audit/audit-text.test.ts`, `src/main/backups/restore-service.test.ts` — hecho cuando: falla en sus aserciones — cubre: CA12, CA13
- [x] T020 e2e de cancelar solo con teclado y devolver solo con ratón: errores, venta con tarjeta, doble clic, fallo al guardar, salir con algo escrito, dinero del día, venta de otro día, historial, bitácora y lo que ve el empleado; axe — `e2e/returns.e2e.ts` (nuevo) — hecho cuando: falla porque no hay acciones en «Ventas» — cubre: CA1, CA2, CA4, CA5, CA6, CA7, CA8, CA11, CA12
  - nota: dos vueltas en verde; encontró que «Ver la venta» no la dejaba abierta, corregido
- [x] T021 [P] e2e de acceso, puente y sin red: el empleado no ve las acciones y el canal se lo niega y lo anota; lista cerrada del preload; una devolución sin red — `e2e/access.e2e.ts`, `e2e/security.e2e.ts`, `e2e/offline.e2e.ts` — hecho cuando: falla en sus aserciones — cubre: CA9, TM1
- [x] T022 [P] e2e del aviso al restaurar y velocidad con 5,000 devoluciones — `e2e/backups.e2e.ts`, `src/main/sales/sales-performance.test.ts` — hecho cuando: fallan en sus aserciones; abrir un día < 300 ms y guardar 20 renglones < 500 ms, p95 — cubre: CA7, CA13, TM7

## Implementación
- [x] T030 Crear la migración 0006 — `migrations/0006-devoluciones.sql` (nuevo) — hecho cuando: T010 pasa — cubre: CA3, CA10 — depende: T010
- [x] T031 [P] Implementar el importe con signo — `src/shared/domain/money.ts` — hecho cuando: T011 pasa — cubre: CA7 — depende: T011
- [x] T032 Crear el contrato y el permiso — `src/shared/schemas/sales.ts`, `src/shared/ipc/channels.ts`, `src/shared/access/policy.ts` — hecho cuando: `policy.test.ts` pasa — cubre: CA9, CA11 — depende: T013
- [x] T033 Implementar las reglas de devolución — `src/shared/domain/returns-rules.ts` — hecho cuando: T012 pasa — cubre: CA2, CA3, CA6, CA11 — depende: T012
- [x] T034 Admitir los dos tipos de movimiento, solo de lectura, y los eventos nuevos — `src/shared/domain/stock-rules.ts`, `src/shared/schemas/catalog.ts`, `src/main/catalog/catalog-context.ts` — hecho cuando: no se pueden capturar a mano y la parte del catálogo de T017 pasa — cubre: CA4, CA12 — depende: T017, T030, T032
- [x] T035 Implementar el servicio — `src/main/sales/returns-service.ts` — hecho cuando: T014 pasa — cubre: CA1, CA2, CA3, CA4, CA6, CA12 — depende: T014, T030, T033, T034
- [x] T036 Leer ventas y devoluciones por hora — `src/main/sales/sales-queries.ts` — hecho cuando: T015 y la velocidad de T022 pasan — cubre: CA5, CA7, CA8 — depende: T015, T022, T035
  - nota: A1 — contrato, consultas, pantalla y vista de diseño van en el mismo commit
- [x] T037 Crear el canal y cablearlo — `src/main/ipc/channels/sales.ts`, `src/main/bootstrap.ts`, `src/preload/index.ts` — hecho cuando: T013, T016 y T018 pasan — cubre: CA9, CA11 — depende: T016, T018, T035, T036
- [x] T038 Mostrar la devolución con su folio en el historial — `src/main/stock/stock-queries.ts`, `src/renderer/stock/movement-history.tsx`, `src/shared/schemas/stock.ts` — hecho cuando: T017 pasa — cubre: CA4 — depende: T017, T034, T035
- [x] T039 [P] Escribir los textos de la bitácora y del aviso al restaurar — `src/renderer/audit/audit-text.ts`, `src/renderer/backups/restore-screen.tsx` — hecho cuando: T019 y la parte de restaurar de T022 pasan — cubre: CA12, CA13 — depende: T019, T022, T030, T032
- [x] T050 Pasar los estilos del candidato aceptado — `src/renderer/styles/base.css` — hecho cuando: stylelint pasa y las pantallas actuales no cambian — cubre: CA2, CA7 — depende: T001
- [x] T051 Poner en «Ventas» lo regresado, los estados y el dinero que queda — `src/renderer/sales/sales-screen.tsx` — hecho cuando: `sales.e2e.ts` pasa sin quitar aserciones y las partes de CA7 y CA8 de T020 pasan · verificación manual: a 1366 y 1920 px contra `c1-ventas.html` — cubre: CA5, CA7, CA8 — depende: T020, T031, T036, T037, T050
  - nota: A1 — mismo commit que T036
- [x] T052 Construir la captura para devolver y cancelar — `src/renderer/sales/return-screen.tsx` (nuevo) — hecho cuando: las partes de CA1, CA2, CA5 y CA11 de T020 pasan al terminar T053 · verificación manual: contra `c1-devolver.html` y `c1-cancelar.html` — cubre: CA1, CA2, CA3, CA4, CA5, CA6, CA11 — depende: T033, T050
- [x] T053 Abrir la captura desde «Ventas», terminar y volver al mismo lugar; preguntar al salir con algo escrito — `src/renderer/sales/sales-screen.tsx`, `src/renderer/sales/return-screen.tsx`, `src/renderer/app/app-shell.tsx` — hecho cuando: T020 y T021 pasan completas — cubre: CA1, CA2, CA6, CA9 — depende: T021, T051, T052

## Integración y documentación
- [x] T060 Añadir las vistas de diseño y medirlas — `src/renderer/design-preview/main.tsx` — hecho cuando: `evaluate.mjs` pasa con los `criterios*.json` sobre las pantallas reales a 1366 y 1920 px · verificación manual: el usuario las ve — cubre: CA1, CA2, CA7 — depende: T053
  - nota: las 9 vistas pasan puertas y KPIs a 1366 y 1920 px
  - nota: verificación manual OK 2026-12-29 (usuario)
- [x] T061 Pasar la suite completa, lint, tipos, compilación, secretos y dependencias — `docs/specs/009-cancelaciones-devoluciones/tasks.md` — hecho cuando: todo en verde y los e2e nuevos dos veces — depende: T038, T039, T060
  - nota: 2026-12-29: 992 pruebas, lint y tipos en verde; 104 e2e en verde (sin `packaged.e2e.ts`, que necesita el instalador); `pnpm audit`: sin altas ni críticas
- [x] T090 Actualizar arquitectura, seguridad, observabilidad y roadmap — `docs/architecture.md`, `docs/security.md`, `docs/observability.md`, `docs/roadmap.md` — hecho cuando: describen los datos, el permiso, el canal y los eventos nuevos — depende: T061
- [x] T091 Actualizar la vuelta atrás — `docs/deployment.md` — hecho cuando: dice qué se pierde y qué respaldo se usa — depende: T061
- [x] T092 Marcar spec como `implemented` — `docs/specs/009-cancelaciones-devoluciones/spec.md`, `docs/specs/README.md` — hecho cuando: todo lo anterior está hecho — depende: T090, T091

## Despliegue
- [x] T095 Desplegar a staging y verificar criterios de aceptación — la PC de prueba con Windows
  - Instalar sobre la versión anterior con datos: se conserva todo y queda el respaldo previo.
  - Cancelar una venta y devolver una pieza buena y una dañada: cuadran «Ventas», el historial y la bitácora.
  - nota: 2026-12-30 — `Refaccionaria Setup 0.9.0.exe` (sha256 `2c614197…598dd114f7`) creado con permiso del usuario; CI de la PR #13 4/4 en verde
    e instalado sobre la 0.7.0 en su PC, también con permiso: datos reales idénticos; una copia con 5 productos y 3 perfiles migró de 4 a 6,
    con sus mismas cantidades y su respaldo `esquema-4`
  - nota: 2026-12-30 — en el mismo recorrido: una venta cancelada (pieza buena) y una devuelta (dañada, pagada con tarjeta): cuadran «Ventas»,
    las existencias y la bitácora; el empleado no ve esas acciones. El historial de la pieza se comprueba en `e2e/returns.e2e.ts`. Sin probar: volver de 0.9.0 a 0.7.0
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
| CA1 | T014, T020 | T035, T052, T053 |
| CA2 | T012, T014, T020 | T033, T035, T052, T053 |
| CA3 | T010, T012, T014 | T030, T033, T035 |
| CA4 | T014, T017, T020 | T034, T035, T038 |
| CA5 | T015, T020 | T036, T051, T052 |
| CA6 | T012, T014, T020 | T033, T035, T052, T053 |
| CA7 | T011, T015, T020, T022 | T031, T036, T051 |
| CA8 | T015, T020 | T036, T051 |
| CA9 | T013, T021 | T032, T037, T053 |
| CA10 | T010, T015 | T030 |
| CA11 | T012, T016, T018, T020 | T032, T033, T037, T052 |
| CA12 | T014, T019, T020 | T034, T035, T039 |
| CA13 | T019, T022 | T030, T039 |

| Amenaza | Tarea(s) de control | Tarea(s) de test |
|---|---|---|
| TM1 | T032, T037 | T013, T021 |
| TM2 | T036 | T015 |
| TM3 | T030 | T010 |
| TM4 | T035 | T014 |
| TM5 | T030, T035 | T010, T014 |
| TM6 | T033, T037 | T012, T018 |
| TM7 | T032, T036 | T016, T022 |

| Cambio del plan (módulo) | Tarea(s) |
|---|---|
| docs/design/system.md, docs/design/system.html, src/renderer/styles/tokens.css | T001 |
| migrations/0006-devoluciones.sql | T010, T030 |
| src/shared/domain/money.ts | T011, T031 |
| src/shared/domain/returns-rules.ts | T012, T033 |
| src/shared/domain/stock-rules.ts, src/shared/schemas/stock.ts, src/shared/schemas/catalog.ts | T017, T034, T038 |
| src/shared/schemas/sales.ts, src/shared/ipc/channels.ts, src/shared/access/policy.ts, src/preload/index.ts | T013, T032, T037 |
| src/main/sales/returns-service.ts | T014, T035 |
| src/main/sales/sales-queries.ts | T015, T036 |
| src/main/stock/stock-queries.ts, src/renderer/stock/movement-history.tsx | T017, T038 |
| src/main/catalog/catalog-context.ts, src/main/ipc/channels/sales.ts, src/main/bootstrap.ts | T016, T034, T037 |
| src/renderer/sales/return-screen.tsx, src/renderer/sales/sales-screen.tsx, src/renderer/app/app-shell.tsx | T051, T052, T053 |
| src/renderer/audit/audit-text.ts, src/renderer/backups/restore-screen.tsx | T019, T039 |
| src/renderer/styles/base.css, src/renderer/design-preview/main.tsx | T050, T060 |
| e2e/, test/fixtures/schema-5.sqlite | T002, T020, T021, T022 |
| docs/architecture.md, docs/security.md, docs/observability.md, docs/deployment.md, docs/roadmap.md | T090, T091 |

| Requisito no funcional | Tarea(s) de test o verificación manual (T095) |
|---|---|
| Abrir un día < 300 ms; guardar 20 piezas < 500 ms (p95) | T022 |
| WCAG 2.2 AA, teclado y ratón | T020 |
| Sin red | T021 |
| Importes exactos al centavo | T012 |
| Actualizar conserva los datos | T010 · T095 |
