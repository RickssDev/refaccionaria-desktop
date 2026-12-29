---
spec: 009-cancelaciones-devoluciones
verdict: approved
round: 1
date: 2026-12-29
base: 6807699
head: 1a45dec
human_signoff: pending
---

# Review · 009 Cancelaciones y devoluciones

## Resumen
Cumple la spec, sin bloqueantes ni importantes. La hizo quien implementó, releyendo el código y las pruebas, sin
subagentes: no es una revisión independiente. Semgrep y osv-scanner no están en esta PC y corren en CI.
Conteo: bloqueante 0 · importante 0 · menor 1

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` | ✅ 992 / 992 |
| `playwright test`, por partes | ✅ 104 / 104; los 4 de `returns.e2e.ts`, dos veces. Sin `packaged.e2e.ts`: necesita el instalador |
| `pnpm lint`, `pnpm typecheck`, compilación | ✅ |
| `aidd.py validate` | ✅ 0 errores |
| `evaluate.mjs` | ✅ nueve vistas, todas las puertas y KPIs a 1366 y 1920 px |

## Criterios de aceptación
| CA | Test | Estado | Nota |
|---|---|---|---|
| CA1 | `returns-service.test.ts`, `migrations.test.ts`, `e2e/returns.e2e.ts` (teclado) | ✅ | |
| CA2, CA3 | `returns-rules.test.ts`, `returns-service.test.ts`, `migrations.test.ts`, `e2e/returns.e2e.ts` (ratón) | ✅ | las partes suman lo cobrado, al centavo |
| CA4 | `returns-service.test.ts`, `catalog-channels.test.ts`, `stock-queries.test.ts`, `e2e/returns.e2e.ts` | ✅ | también con una pieza inactiva |
| CA5 | `sales-queries.test.ts`, `e2e/returns.e2e.ts` | ✅ | |
| CA6 | `returns-service.test.ts` (falla en cada tabla; repetido), `e2e/returns.e2e.ts` | ✅ | |
| CA7, CA8 | `sales-queries.test.ts`, `e2e/returns.e2e.ts` (venta de ayer; empleado) | ✅ | R1 |
| CA9 | `access.test.ts`, `sales-channels.test.ts`, `e2e/access.e2e.ts` | ✅ | |
| CA10 | `migrations.test.ts`, `sales-service.test.ts` | ✅ | |
| CA11 | `sales-channels.test.ts`, `returns-rules.test.ts`, `e2e/returns.e2e.ts` | ✅ | |
| CA12 | `returns-service.test.ts`, `audit-text.test.ts`, `e2e/returns.e2e.ts` | ✅ | |
| CA13 | `restore-service.test.ts`, `e2e/backups.e2e.ts` | ✅ | |

Requisitos no funcionales: `sales-performance.test.ts` (50,000 ventas y 5,000 devoluciones), axe en `returns.e2e.ts` y
`offline.e2e.ts`.

## Conformidad con el plan
- Cambios fuera del plan: `backup-file`, `migrator`, `stock-channels` y `support-reset` (`*.test.ts`), que cuentan
  migraciones o versiones; `use-note.ts` solo exporta los nombres cortos de las unidades.
- Partes del plan sin implementar: ninguna. `day` lleva lo regresado agrupado en `returned`, no en tres campos sueltos.

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P7, P8 Respaldo y migraciones | ✅ | `0006` solo añade; probada con la base del esquema 5 y las anteriores |
| P9, P10 Roles, zod y SQL | ✅ | `sales.return` solo administrador, también en el servicio; esquema estricto; SQL fijo |
| P11, P12, P20 Electron, sin red y contrato | ✅ | `security.e2e.ts`; `offline.e2e.ts` con una cancelación |
| P13, P14, P15 Centavos, movimientos y auditoría | ✅ | una transacción; triggers de solo anexado; la venta no se toca |
| P16, P17 Logs y tarjeta | ✅ | `privacy.test.ts`; 13 cifras o más en el motivo se rechazan |
| P21, P22 Teclado y sistema | ✅ | e2e solo con teclado y solo con ratón; stylelint |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks | ✅ 0 en los commits de la 009 |
| semgrep, osv-scanner | pendientes: corren en CI, al subir la rama |
| `pnpm audit --prod` | ✅ 0; sin dependencias nuevas |

| Tema OWASP (2025) | Resultado | Evidencia |
|---|---|---|
| Control de acceso | ✅ | FORBIDDEN en `sale:return` y evento `access.denied`; el empleado no recibe motivo ni quién (TM1, TM2) |
| Inyección y validación | ✅ | parámetros en todo el SQL; topes de renglones y de texto (TM7) |
| Diseño e integridad | ✅ | el dinero lo calcula el main; triggers por renglón; `id` único (TM3, TM5) |
| Registro | ✅ | evento en la misma transacción, con la persona de la sesión (TM4, TM6) |

Al implementar se rompieron a propósito 24 controles de la migración y 14 de los demás: las pruebas detectaron todos.

## Observabilidad
- Eventos de auditoría de la spec emitidos y probados: sí (`sale.cancelled`, `sale.returned`, `access.denied`).
- Datos sensibles en logs del código tocado: ninguno.
- `operation_id` presente en los logs nuevos: sí.

## Hallazgos
| ID | Severidad | Archivo:línea | Hallazgo | Sugerencia |
|---|---|---|---|---|
| R1 | menor | `src/renderer/sales/sales-screen.tsx` (`onFinish`, `onBack`) | si la devolución se guarda pero falla la lectura de la lista al volver, se ve el error con la lista de antes, y la venta aún ofrece cancelar. El main rechaza cancelarla o devolver más de lo que queda | volver a leer la lista también al salir de la captura |

## Preparación para release
- Rollback factible: sí, restaurando el respaldo previo; se pierde lo hecho después (`docs/deployment.md`).
- Migraciones compatibles con la versión anterior: la anterior no abre el esquema 6; hace falta restaurar.
- Docs actualizadas (architecture, deployment): sí.
- **Antes de liberar:** CI en verde, y confirmar el largo del nº de operación con un comprobante real (008).

## Tareas añadidas
Ninguna.

## Aceptados sin tarea
- **R1** → roadmap: volver a leer «Ventas» al salir de cancelar o devolver (propuesto; falta la firma del usuario)
