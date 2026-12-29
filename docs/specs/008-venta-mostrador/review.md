---
spec: 008-venta-mostrador
verdict: approved
round: 1
date: 2026-12-29
base: 1cf360b
head: 4c683b4
human_signoff: RickssDev 2026-12-29
---

# Review · 008 Venta de mostrador

## Resumen
Cumple la spec. La revisión encontró un defecto y dos pruebas que faltaban, ya resueltos (T061 y T062). La hizo quien
implementó, releyendo el diff, sin subagentes: no es una revisión independiente.
Conteo: bloqueante 0 · importante 0 abiertos (3 corregidos) · menor 1 aceptado

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` | ✅ 937 / 937 |
| `pnpm test:e2e` | ✅ 102 / 102 dos veces, por partes; tras T061 y T062, solo los 9 de `sales.e2e.ts` (los nuevos, dos veces) |
| `pnpm lint`, `pnpm typecheck`, compilación | ✅ |
| `aidd.py validate` | ✅ 0 errores |
| `evaluate.mjs` | ✅ ocho pantallas, 1366 y 1920 px |

Una medida de velocidad del respaldo (005) dio 339 ms con límite de 300 mientras la PC estaba cargada; sola, pasó tres
veces, y también en las dos suites siguientes.

## Criterios de aceptación
| CA | Test | Estado | Nota |
|---|---|---|---|
| CA1, CA2 | `e2e/sales.e2e.ts` (teclado, ratón), `sales-rules.test.ts`, `money.test.ts` | ✅ | |
| CA3 | `e2e/sales.e2e.ts` (no se vende lo que no hay), `sales-service.test.ts` | ✅ | |
| CA4, CA5 | `e2e/sales.e2e.ts`, `sales-service.test.ts` | ✅ | el largo del nº de operación falta confirmarlo con un comprobante |
| CA6 | `sales-service.test.ts`, `migrations.test.ts`, `e2e/sales.e2e.ts` (dos clics, fallo al guardar) | ✅ | R2 |
| CA7 | `e2e/sales.e2e.ts` (otro precio), `sales-service.test.ts` | ✅ | |
| CA8 | `e2e/sales.e2e.ts` (cierre, secciones, «Salir»), `e2e/backups.e2e.ts` | ✅ | |
| CA9 | `e2e/sales.e2e.ts` (ventas del día, «Ver más»), `sales-queries.test.ts` | ✅ | R1, R3 |
| CA10, CA11 | `e2e/access.e2e.ts`, `access.test.ts`, `sales-channels.test.ts` | ✅ | |
| CA12 | `migrations.test.ts`, `sales-queries.test.ts` | ✅ | |
| CA13 | `sales-channels.test.ts`, `privacy.test.ts`, `e2e/sales.e2e.ts` | ✅ | |
| CA14 | `sales-service.test.ts`, `audit-text.test.ts`, `e2e/sales.e2e.ts` | ✅ | |
| CA15 | `restore-service.test.ts`, `e2e/backups.e2e.ts` | ✅ | |

## Conformidad con el plan
- Cambios fuera del plan: pruebas que contaban migraciones o versiones (`migrator`, `backups-channels`, `support-reset`,
  `backups/test-support`); `backups-screen.tsx` y `field.tsx`, para pasar el aviso de la nota y el campo de fecha. El
  aviso de respaldos sale también en «Mostrador», por ser ahora la primera pantalla.
- Partes del plan sin implementar: ninguna.
- P2: los e2e de T022–T025 se escribieron después de las pantallas, no antes.

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P2 Test primero | ⚠ | cumplido en el main; los e2e de pantalla llegaron después (arriba) |
| P7, P8 Respaldo y migraciones | ✅ | `0005` solo añade; probada con las bases de todas las versiones |
| P9, P10 Roles, zod y SQL | ✅ | cinco canales con regla y esquema estricto; SQL fijo |
| P11, P12, P20 Electron, sin red y contrato | ✅ | `security.e2e.ts`, `offline.e2e.ts` con una venta |
| P13, P14, P15 Centavos, movimientos y auditoría | ✅ | una transacción; triggers de solo anexado |
| P16, P17 Logs y tarjeta | ✅ | `privacy.test.ts`; más de 12 cifras se rechaza y no se escribe |
| P21, P22 Teclado y sistema | ✅ | e2e solo con teclado y solo con ratón; axe; stylelint |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks | ✅ 0 en los commits de la rama |
| semgrep, osv-scanner | pendientes: corren en CI, al subir la rama |
| `pnpm audit` | ✅ 0 altas o críticas (3 moderadas, 1 baja) |

| Tema OWASP (2025) | Resultado | Evidencia |
|---|---|---|
| Control de acceso | ✅ | el empleado recibe FORBIDDEN en `sale:complete-discounted` y `sale:list`, y queda en la bitácora |
| Inyección y validación | ✅ | parámetros en todo el SQL; esquemas `strict` con topes |
| Integridad | ✅ | el main vuelve a leer precio y existencia; el `id` evita cobrar dos veces |
| Registro | ✅ | evento en la misma transacción; el log no lleva importes ni números |

## Observabilidad
- Eventos de auditoría de la spec emitidos y probados: sí (`sale.completed`, `access.denied`).
- Datos sensibles en logs del código tocado: ninguno.
- `operation_id` presente en los logs nuevos: sí.

## Hallazgos
| ID | Severidad | Archivo:línea | Hallazgo | Sugerencia |
|---|---|---|---|---|
| R1 | importante | `src/renderer/sales/sales-screen.tsx` | el título de un día de otro año no decía el año | corregido en T061 |
| R2 | importante | `e2e/sales.e2e.ts` | sin prueba en pantalla de un fallo al guardar | corregido en T062 |
| R3 | importante | `e2e/sales.e2e.ts` | «Ver más» sin prueba en pantalla | corregido en T062 |
| R4 | menor | `src/renderer/sales/sales-screen.tsx` | al borrar una parte de la fecha, el campo vuelve a hoy | aceptado |

## Preparación para release
- Rollback factible: sí, restaurando el respaldo previo; se pierden las ventas hechas después (`docs/deployment.md`).
- Migraciones compatibles con la versión anterior: la 0.7.0 no abre el esquema 5; hace falta restaurar.
- Docs actualizadas (architecture, deployment): sí.
- **Antes de liberar:** confirmar el largo del nº de operación con un comprobante real, y CI en verde.

## Tareas añadidas
- T061 ← R1 · T062 ← R2, R3

## Aceptados sin tarea
- **R4** → roadmap: al borrar una parte de la fecha en «Ventas», el campo vuelve a hoy
