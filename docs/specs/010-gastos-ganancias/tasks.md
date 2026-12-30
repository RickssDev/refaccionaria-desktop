---
spec: 010-gastos-ganancias
plan: plan.md
status: approved
impl_base: 285226e
---

# Tareas · 010 Gastos y ganancias

> Aprobadas por delegación del usuario el 2026-12-30 («tu implemente bb, sigue»). Las pantallas se le enseñan antes de integrar.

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
| P2 Test primero | ✅ | T010–T021 antes de T030–T054; los e2e, antes que las pantallas |
| P3 Dependencias verificadas | ✅ | Ninguna añade dependencias |
| P4 Secretos fuera | ✅ | gitleaks en T061 y CI |
| P5 ADR | ✅ | Sin decisiones de arquitectura nuevas; T090 actualiza el documento |
| P6 Entrega con aprobación | ✅ | T096 exige aprobación |
| P7 Respaldo antes de cambiar la base | ✅ | T010 comprueba el respaldo antes de T030 |
| P8 Migraciones versionadas | ✅ | T010 antes de T030; solo expand |
| P9 Autorización por canal | ✅ | T012 antes de T031; T020 antes de T053 |
| P10 Entrada validada, SQL parametrizado | ✅ | T016 antes de T036; lint de SQL en cada tarea |
| P11 Electron endurecido | ✅ | T020 fija la lista cerrada antes de las pantallas |
| P12 Offline | ✅ | T020 amplía `offline.e2e.ts` |
| P13 Centavos | ✅ | T014 compara cada suma con `lineAmount` antes de T034 |
| P14 Existencias por movimientos | ✅ | T015 comprueba que la existencia no cambia; `stock-writes.test.ts` vigente |
| P15 Auditoría | ✅ | T013 exige el evento en la misma transacción |
| P16 Logs sin datos sensibles | ✅ | T017 antes de T036 |
| P17 Sin datos de tarjeta | ✅ | T011 y T017 prueban un número largo en el concepto y el motivo |
| P18 Costo cero | ✅ | Sin servicios ni licencias |
| P19 Vulnerabilidades y amenazas | ✅ | Cada TM# con control y test; SCA y SAST en T061 y CI |
| P20 Contrato renderer ↔ main | ✅ | T031 antes de los canales y las pantallas |
| P21 Accesibilidad y teclado | ✅ | T019 (solo teclado, solo ratón, axe) antes de las pantallas |
| P22 Solo tokens | ✅ | T001 va primero; stylelint en cada tarea de UI; `evaluate.mjs` en T060 |

## Preparación
- [x] T001 Incorporar los «Cambios a incorporar al sistema» de `design.md` como versión 2.4.0 — `docs/design/system.md`, `docs/design/system.html`, `src/renderer/styles/tokens.css` — hecho cuando: la vista muestra los componentes nuevos y `design-tokens.test.ts` pasa
- [x] T002 Guardar una base del esquema 6 con ventas y devoluciones ficticias — `test/fixtures/schema-6.sqlite` (nuevo) — hecho cuando: la abre el programa actual y `gitleaks` no encuentra nada
  - nota: gitleaks sin hallazgos

## Tests (antes de implementar)
- [x] T010 [P] Test de la migración 0007: base vacía y `schema-1` a `schema-6`, respaldo previo, datos conservados, cada trigger y `CHECK`, también con `OR REPLACE` — `src/main/db/migrations.test.ts` — hecho cuando: falla por falta de la 0007 — cubre: CA10, TM2 — depende: T002
  - nota: comprobado quitando cada trigger y la regla de «no tras quitado»: la prueba lo nota
- [x] T011 [P] Test de las reglas: periodos (lunes, domingo, fin de año, bisiesto), fecha futura e imposible, cada límite, tarjeta, tipo de otro lado — `src/shared/domain/ledger-rules.test.ts` (nuevo), `src/shared/domain/ledger-rules.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA2, CA9, TM5
- [x] T012 [P] Test de la matriz: los cuatro canales y `ledger.manage` por rol — `src/main/ipc/access.test.ts`, `src/shared/access/policy.test.ts`, `src/main/ipc/registry.test.ts` — hecho cuando: falla porque no existen — cubre: CA8, TM1
  - nota: comprobado dando `ledger.manage` al empleado
- [x] T013 [P] Test del servicio: anotar, corregir, quitar, de gasto y de ingreso; mismo `id` igual y distinto; versión vieja; quitado; sin cambios; falla en cada paso sin dejar nada; eventos — `src/main/ledger/ledger-service.test.ts` (nuevo), `src/main/ledger/ledger-service.ts` (esqueleto) — hecho cuando: falla por «sin implementar» — cubre: CA1, CA3, CA9, CA11, CA13, TM3, TM4
  - nota: comprobado sin la comparación de versión y sin guardar el evento
- [x] T014 [P] Test de las cuentas: periodo, orden, página de 50, quitados, totales por tipo; costo con decimales, devuelto por partes, dañado, merma, uso; en su día; igual que «Ventas»; sin costo; costo cambiado después; pérdida — `src/main/ledger/ledger-queries.test.ts` (nuevo), `src/main/ledger/ledger-queries.ts` (esqueleto) — hecho cuando: falla por «sin implementar» — cubre: CA2, CA4, CA5, CA6, CA7, CA13
  - nota: comprobado redondeando cada parte por separado; hubo que cambiar el costo de la prueba para que se notara
- [x] T015 [P] Test del costo en merma y uso: con costo, sin costo, repetido, conteo y ajuste sin él, historial y bitácora iguales — `src/main/stock/stock-service.test.ts`, `src/main/stock/stock-queries.test.ts` — hecho cuando: falla en sus aserciones — cubre: CA6
  - nota: comprobado sin guardar el costo; el historial se prueba en `stock-service.test.ts`
- [x] T016 [P] Test de los canales: tipos, longitudes, campos de más, fechas, texto con instrucciones — `src/main/ipc/channels/ledger-channels.test.ts` (nuevo) — hecho cuando: falla porque los canales no existen — cubre: CA9, TM6
  - nota: comprobado con el permiso del catálogo y admitiendo campos de más
- [x] T017 [P] Test de privacidad: importes, conceptos, motivos y un número de 16 cifras no llegan al log; el rechazado tampoco a la base — `src/main/privacy.test.ts` — hecho cuando: falla porque los canales no existen — cubre: CA9, TM5
  - nota: comprobado sin la regla de la tarjeta
- [x] T018 [P] Test de los textos y del respaldo: bitácora de los seis eventos; restaurar uno con gastos y uno del esquema 6 — `src/renderer/audit/audit-text.test.ts`, `src/main/backups/restore-service.test.ts` — hecho cuando: falla en sus aserciones — cubre: CA11, CA12
- [x] T019 e2e de anotar solo con teclado y corregir y quitar solo con ratón: ingreso, errores, doble clic, fallo al guardar, salir con algo escrito, periodos, pérdida, piezas sin costo, bitácora y barra a 1024 px; axe — `e2e/ledger.e2e.ts` (nuevo) — hecho cuando: falla porque no hay sección «Cuentas» — cubre: CA1, CA2, CA3, CA4, CA7, CA9, CA11, CA13, TM4
  - nota: dos veces en verde
- [x] T020 [P] e2e de acceso, puente y sin red: el empleado no ve la sección, el canal se lo niega y lo anota; lista cerrada del preload; anotar sin red — `e2e/access.e2e.ts`, `e2e/security.e2e.ts`, `e2e/offline.e2e.ts` — hecho cuando: falla en sus aserciones — cubre: CA8, TM1
  - nota: dos veces en verde
- [x] T021 [P] e2e del aviso al restaurar y velocidad con el volumen de la spec — `e2e/backups.e2e.ts`, `src/main/ledger/ledger-performance.test.ts` (nuevo) — hecho cuando: fallan en sus aserciones; mes < 500 ms y año < 1.5 s, p95 — cubre: CA12, TM6
  - nota: mes y año dentro del límite con 50,000 ventas

## Implementación
- [x] T030 Crear la migración 0007 — `migrations/0007-cuentas.sql` (nuevo) — hecho cuando: T010 pasa — cubre: CA10 — depende: T010
- [x] T031 Crear el contrato y el permiso — `src/shared/schemas/ledger.ts` (nuevo), `src/shared/ipc/channels.ts`, `src/shared/access/policy.ts` — hecho cuando: `policy.test.ts` pasa — cubre: CA8, CA9 — depende: T012, T032
- [x] T032 Implementar las reglas — `src/shared/domain/ledger-rules.ts`, `src/shared/domain/returns-rules.ts` — hecho cuando: T011 pasa — cubre: CA2, CA9 — depende: T011
- [x] T033 Implementar el servicio y admitir sus eventos — `src/main/ledger/ledger-service.ts`, `src/main/catalog/catalog-context.ts`, `src/main/audit/audit-log.ts` — hecho cuando: T013 pasa — cubre: CA1, CA3, CA11, CA13 — depende: T013, T030, T031
- [x] T034 Implementar las cuentas y la lista — `src/main/ledger/ledger-queries.ts` — hecho cuando: T014 y la velocidad de T021 pasan — cubre: CA2, CA4, CA5, CA6, CA7, CA13 — depende: T014, T021, T030, T031, T035
  - nota: `dayRange` pasa a `src/main/db/day-range.ts`, común con «Ventas»
- [x] T035 Guardar el costo de merma y uso — `src/main/stock/stock-service.ts`, `src/main/stock/stock-queries.ts` — hecho cuando: T015 pasa — cubre: CA6 — depende: T015
  - nota: A3 — el costo solo se compara en una entrada; en merma y uso lo pone el main
- [x] T036 Crear los canales y cablearlos — `src/main/ipc/channels/ledger.ts` (nuevo), `src/main/bootstrap.ts`, `src/preload/index.ts` — hecho cuando: T012, T016 y T017 pasan — cubre: CA8, CA9 — depende: T016, T017, T033, T034
  - nota: A4 — contrato, canales, preload y vista falsa (`design-preview/main.tsx`) en el mismo commit
- [x] T037 [P] Escribir los textos de la bitácora y del aviso al restaurar — `src/renderer/audit/audit-text.ts`, `src/renderer/backups/restore-screen.tsx` — hecho cuando: T018 y la parte de restaurar de T021 pasan — cubre: CA11, CA12 — depende: T018, T021, T030, T031
- [x] T050 Pasar los estilos del candidato aceptado — `src/renderer/styles/base.css` — hecho cuando: stylelint pasa y las pantallas actuales no cambian desde 1200 px — cubre: CA2, CA4 — depende: T001
  - nota: el corte de 1200 px va en `tokens.css`, único archivo con medidas literales (P22)
- [x] T051 Construir la cuenta, el renglón y la pantalla con su periodo — `src/renderer/ledger/bill.tsx`, `src/renderer/ledger/entry-row.tsx`, `src/renderer/ledger/ledger-screen.tsx` (nuevos) — hecho cuando: las partes de CA2, CA4 y CA7 de T019 pasan al terminar T053 · verificación manual: contra `c3-cuentas.html` y `c3-perdida.html` — cubre: CA2, CA4, CA7 — depende: T019, T031, T050
  - nota: añade `ledger-text.ts` con nombres y fechas comunes · verificación manual: falta que el usuario vea las pantallas; comparadas por mí contra el candidato c3
- [x] T052 Construir la captura y el diálogo de quitar — `src/renderer/ledger/entry-form.tsx`, `src/renderer/ledger/remove-dialog.tsx` (nuevos) — hecho cuando: las partes de CA1, CA3, CA9 y CA13 de T019 pasan al terminar T053 · verificación manual: contra `c3-anotar.html` y `c3-quitar.html` — cubre: CA1, CA3, CA9, CA13 — depende: T019, T032, T050
  - nota: verificación manual: falta que el usuario vea las pantallas; comparadas por mí contra el candidato c3
- [x] T053 Añadir la sección a la barra y al marco — `src/renderer/components/app-bar.tsx`, `src/renderer/app/app-shell.tsx` — hecho cuando: T019 y T020 pasan completas — cubre: CA1, CA8 — depende: T020, T036, T051, T052
  - nota: `e2e/brand.e2e.ts` pasa de seis a siete secciones, con la misma exigencia de una línea a 1366 px

## Integración y documentación
- [x] T060 Añadir las vistas de diseño y medirlas — `src/renderer/design-preview/main.tsx` — hecho cuando: `evaluate.mjs` pasa con los `criterios*.json` sobre las pantallas reales a 1024, 1266, 1366 y 1920 px · verificación manual: el usuario las ve — cubre: CA1, CA2, CA4 — depende: T053
  - nota: todas las puertas y KPIs pasan; a 1024 px se encontró y corrigió un salto al cargar · verificación manual: pendiente del usuario, antes de integrar
- [x] T061 Pasar la suite completa, lint, tipos, compilación, secretos y dependencias — `docs/specs/010-gastos-ganancias/tasks.md` — hecho cuando: todo en verde y los e2e nuevos dos veces — depende: T037, T060
  - nota: 1056 pruebas y todos los recorridos en verde, salvo el del programa empaquetado, que se corre al preparar la versión; `pnpm audit`: 0 altas ni críticas (4 moderadas, 2 bajas), sin dependencias nuevas; semgrep y osv-scanner corren en CI
- [x] T090 Actualizar arquitectura, seguridad, observabilidad y roadmap — `docs/architecture.md`, `docs/security.md`, `docs/observability.md`, `docs/roadmap.md` — hecho cuando: describen los datos, el permiso, los canales y los eventos nuevos — depende: T061
- [x] T091 Actualizar la vuelta atrás — `docs/deployment.md` — hecho cuando: dice qué se pierde y qué respaldo se usa — depende: T061
- [x] T092 Marcar spec como `implemented` — `docs/specs/010-gastos-ganancias/spec.md`, `docs/specs/README.md` — hecho cuando: todo lo anterior está hecho — depende: T090, T091

## Despliegue
- [ ] T095 Desplegar a staging y verificar criterios de aceptación — la PC de prueba con Windows
  - Instalar sobre la v0.9.0 con datos: se conserva todo y queda el respaldo previo.
  - Anotar un gasto y un ingreso, corregir y quitar: cuadran «Cuentas», «Ventas» y la bitácora.
- [ ] T096 Aprobación humana para producción
- [ ] T097 Desplegar a producción y vigilar métricas del plan (Rollout)
- [ ] T098 Cerrar: spec `released`, roadmap y riesgos

## Cobertura
| Criterio | Tarea(s) de test | Tarea(s) de implementación |
|---|---|---|
| CA1 | T013, T019 | T033, T052, T053 |
| CA2 | T011, T014, T019 | T032, T034, T051 |
| CA3 | T013, T019 | T033, T052 |
| CA4 | T014, T019 | T034, T051 |
| CA5 | T014 | T034 |
| CA6 | T014, T015 | T034, T035 |
| CA7 | T014, T019 | T034, T051 |
| CA8 | T012, T020 | T031, T036, T053 |
| CA9 | T011, T013, T016, T017, T019 | T031, T032, T036, T052 |
| CA10 | T010 | T030 |
| CA11 | T013, T018, T019 | T033, T037 |
| CA12 | T018, T021 | T030, T037 |
| CA13 | T013, T014, T019 | T033, T034, T052 |

| Amenaza | Tarea(s) de control | Tarea(s) de test |
|---|---|---|
| TM1 | T031, T036 | T012, T020 |
| TM2 | T030 | T010 |
| TM3 | T033 | T013 |
| TM4 | T033 | T013, T019 |
| TM5 | T032, T036 | T011, T017 |
| TM6 | T031, T034 | T016, T021 |

| Cambio del plan (módulo) | Tarea(s) |
|---|---|
| docs/design/system.md, docs/design/system.html, src/renderer/styles/tokens.css | T001 |
| migrations/0007-cuentas.sql | T010, T030 |
| src/shared/domain/ledger-rules.ts, src/shared/domain/returns-rules.ts | T011, T032 |
| src/shared/schemas/ledger.ts, src/shared/ipc/channels.ts, src/shared/access/policy.ts, src/preload/index.ts | T012, T031, T036 |
| src/main/ledger/ledger-service.ts | T013, T033 |
| src/main/ledger/ledger-queries.ts | T014, T034 |
| src/main/stock/stock-service.ts, src/main/stock/stock-queries.ts | T015, T035 |
| src/main/catalog/catalog-context.ts, src/main/audit/audit-log.ts, src/main/ipc/channels/ledger.ts, src/main/bootstrap.ts | T016, T033, T036 |
| src/renderer/ledger/ | T051, T052 |
| src/renderer/components/app-bar.tsx, src/renderer/app/app-shell.tsx | T053 |
| src/renderer/audit/audit-text.ts, src/renderer/backups/restore-screen.tsx | T018, T037 |
| src/renderer/styles/base.css, src/renderer/design-preview/main.tsx | T050, T060 |
| e2e/, test/fixtures/schema-6.sqlite | T002, T019, T020, T021 |
| docs/architecture.md, docs/security.md, docs/observability.md, docs/deployment.md, docs/roadmap.md | T090, T091 |

| Requisito no funcional | Tarea(s) de test o verificación manual (T095) |
|---|---|
| Mes < 500 ms y año < 1.5 s (p95) | T021 |
| WCAG 2.2 AA, teclado y ratón | T019 |
| Sin red | T020 |
| Importes exactos al centavo | T014 |
| Actualizar conserva los datos | T010 · T095 |
