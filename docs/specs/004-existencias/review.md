---
spec: 004-existencias
verdict: approved
round: 2
date: 2026-12-23
base: 67dc74b
head: b0c6fd5
human_signoff: RickssDev 2026-12-23
---

# Review · 004 Existencias

## Resumen
Los 3 hallazgos importantes y los 8 menores que se iban a corregir están resueltos, cada uno con un test
que fallaba antes. Quedan 6 menores aceptados por el usuario. Sin hallazgos nuevos.
Conteo abierto: bloqueante 0 · importante 0 · menor 6 (aceptados)

Ronda 1: [history/review.r1.md](history/review.r1.md). Esta ronda revisa solo `f57d06a..b0c6fd5` (25 KB),
sin subagentes, como indica el flujo para un diff pequeño: la hizo la misma sesión que corrigió.

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` · `pnpm lint` · `pnpm typecheck`, a la vez | ✅ 577/577, sin errores |
| `pnpm build` y empaquetado | ✅ |
| e2e, dos pasadas con la app empaquetada | ✅ 65/65 y 65/65, sin omitidos |
| Caso intermitente de R17, 10 repeticiones | ✅ 10/10 |
| `evaluate.mjs` en las cinco pantallas | ✅ todas las puertas y KPIs |
| Importes y cantidades escritos y vueltos a leer | ✅ 200,601 valores, 0 fallos |
| `aidd.py validate docs/specs/004-existencias` | ✅ |

## Criterios de aceptación
| CA | Test | Estado | Nota |
|---|---|---|---|
| CA1 | `stock.e2e.ts` › el renglón dice cuánto hay… · `quantity.test.ts` | ✅ | |
| CA2 | `product-form.e2e.ts` › unidad y mínimo… · `products-service.test.ts` | ✅ | |
| CA3 | `stock.e2e.ts` › entrada desde el catálogo… · `stock-service.test.ts` | ✅ | R6 y R17 corregidos |
| CA4 | `stock-service.test.ts` › con otro costo… · › un costo mayor que el precio avisa… | ✅ | |
| CA5 | `stock-rules.test.ts` · `stock.e2e.ts` › ajustes… | ✅ | |
| CA6 | `quantity.test.ts` · `stock-rules.test.ts` · `migrations.test.ts` | ✅ | R1 corregido |
| CA7 | `migrations.test.ts` · `stock-service.test.ts` · `stock-writes.test.ts` | ✅ | R3 corregido |
| CA8 | `stock-queries.test.ts` · `stock.e2e.ts` › historial en la ficha… | ✅ | R4 corregido; R14 aceptado |
| CA9 | `catalog-queries.test.ts` · `stock.e2e.ts` › F6 filtra… | ✅ | R5 y R7 corregidos |
| CA10 | `stock.e2e.ts` › desactivar dice cuánto queda… | ✅ | R8 corregido |
| CA11 | `access.test.ts` · `access.e2e.ts` · `catalog-channels.test.ts` | ✅ | |
| CA12 | `stock-channels.test.ts` · `stock.e2e.ts` | ✅ | |
| CA13 | `stock-service.test.ts` · `audit-text.test.ts` · `stock.e2e.ts` | ✅ | R12 |

## Conformidad con el plan
- Cambios fuera del plan: `money.ts`, `use-shortcuts.ts`, `dialog.tsx` y `confirm-dialog.tsx`, por R1, R17 y R8, con tarea
- Partes del plan sin implementar: ninguna

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P1–P5 | ✅ | Commits `feat(004)`; sin dependencias nuevas; sin secretos en el diff; `architecture.md` al día |
| P6, P17 | ➖ | Entrega y cobros no son de esta revisión |
| P7, P8 | ✅ | `migrations.test.ts`: respaldo `esquema-3`, solo expand, datos conservados |
| P9–P12 | ✅ | `stock.manage` solo admin; zod estricto; lista cerrada; `offline.e2e.ts` con un movimiento |
| P13 | ✅ | `parseCents` y milésimas enteras; «0,500» se rechaza |
| P14 | ✅ | Los triggers lo imponen y `migrations.test.ts` lo prueba y `stock-writes.test.ts` vigila el código |
| P15 | ✅ | Eventos en la transacción, con test de reversión; unidad y mínimo sin antes → después (R12) |
| P16 | ✅ | `privacy.test.ts` |
| P18–P20 | ✅ | Sin licencias nuevas; modelo de amenazas; contrato solo en `src/shared` |
| P21 | ✅ | `stock.e2e.ts` sin ratón y con axe |
| P22 | ✅ | stylelint y `evaluate.mjs` |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks, semgrep, osv-scanner | `en-ci`: no están en esta PC; se confirman al hacer push |
| `pnpm audit` | crít: 0 · alta: 0 · moderada: 3 · baja: 1 (de desarrollo, sin cambios desde la 003) |
| Contenedores | no aplica |

| Tema OWASP | Resultado | Evidencia |
|---|---|---|
| A01:2025 Control de acceso | ✅ | `policy.ts`, registro y servicio; `lastMovement` en `null` para el empleado |
| A02:2025 Configuración | ✅ | Ventana, CSP e instalador sin cambios |
| A03:2025 Cadena de suministro | ✅ | Sin dependencias nuevas; el resto, en CI |
| A04:2025 Criptografía | ➖ | No se toca (RS1.b registrado) |
| A05:2025 Inyección | ✅ | SQL con parámetros; React escapa la nota |
| A06:2025 Diseño inseguro | ✅ | TM1–TM9 con control y test |
| A07:2025 Autenticación | ➖ | Sin cambios; el actor sale de la sesión |
| A08:2025 Integridad | ✅ | Triggers; caso `rowid` no alcanzable desde la app (R16) |
| A09:2025 Registro | ✅ | Eventos en la transacción; rechazos como `access.denied` |
| A10:2025 Condiciones excepcionales | ✅ | `INTERNAL` más `operationId`; reversión probada |

## Observabilidad
- Eventos de auditoría de la spec emitidos y probados: sí (`stock-service.test.ts`, `stock.e2e.ts`)
- Datos sensibles en logs del código tocado: ninguno (`privacy.test.ts`)
- `operation_id` presente en los logs nuevos: sí

## Hallazgos
| ID | Severidad | Archivo:línea | Hallazgo | Estado |
|---|---|---|---|---|
| R1 | importante | `quantity.ts`, `money.ts` | «0,500» leído como 500 | corregido: T063, T064 |
| R2 | importante | `base.css` | Región de avisos sin montar | corregido: T065, T066 |
| R3 | importante | `stock-writes.test.ts` | Hueco del test de P14 | corregido: T072 |
| R4 | menor | `movement-history.tsx` | «Ver más» repetía la página | corregido: T067 |
| R5 | menor | `stock-amount.tsx` | Inactiva con «Por surtir» | corregido: T069 |
| R6 | menor | `catalog-screen.tsx` | Foco perdido al surtir | corregido: T068 |
| R7 | menor | `catalog-screen.tsx` | `F6` con el catálogo vacío | corregido: T068 |
| R8 | menor | `confirm-dialog.tsx` | Diálogo sin descripción | corregido: T070 |
| R9 | menor | `base.css` | Historial en negrita | corregido: T066 |
| R10 | menor | `product-form.tsx` | «litro» frente a «Litro» | corregido: T071 |
| R11–R16 | menor | ver ronda 1 | | aceptados |
| R17 | menor | `use-shortcuts.ts`, `catalog-screen.tsx` | Tecla perdida al dibujar la pantalla | corregido: T074, T075 |

## Preparación para release
- Rollback factible: sí; respaldo `esquema-3` probado y descrito en `docs/deployment.md`
- Migraciones compatibles con la versión anterior: solo expand; v0.3.0 exige restaurar el respaldo, como dice el plan
- Docs actualizadas (architecture, deployment): sí

## Aceptados sin tarea
Aceptados por el usuario el 2026-12-23:
- **R11** → roadmap: `privacy.test.ts` busca cifras de 4 dígitos en un log con UUID
- **R12** → roadmap: unidad y mínimo en la bitácora con antes → después
- **R13** → roadmap: regla «por surtir», nombres de motivos y botones Entrada/Ajuste repetidos
- **R14** → roadmap: e2e del historial sin fecha, hora ni costo, ni entrada desde la ficha
- **R15** → roadmap: tamaño de la existencia en la ficha frente a `system.md`
- **R16** → roadmap: `OR REPLACE` por `rowid`, junto con la migración de `INSERT OR REPLACE`
