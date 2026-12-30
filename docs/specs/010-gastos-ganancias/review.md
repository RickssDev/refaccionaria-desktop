---
spec: 010-gastos-ganancias
verdict: approved
round: 1
date: 2026-12-30
base: 285226e
head: 4ec5820
human_signoff: RickssDev 2026-12-30
---

# Review · 010 Gastos y ganancias

## Resumen
Cumple la spec, sin bloqueantes ni importantes. La hizo quien implementó, releyendo el código y las pruebas, sin
subagentes: no es una revisión independiente. El usuario vio las pantallas y las aprobó el 2026-12-30.
Conteo: bloqueante 0 · importante 0 · menor 0

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` | ✅ 1056 |
| `pnpm lint`, `pnpm typecheck` | ✅ |
| `pnpm test:e2e` por partes; los nuevos, dos veces | ✅; `packaged` no se corrió: necesita el programa empaquetado y va al preparar la versión |
| `evaluate.mjs` sobre las siete pantallas reales | ✅ puertas y KPIs, también a 1024 px |

## Criterios de aceptación
| CA | Test | Estado | Nota |
|---|---|---|---|
| CA1, CA13 | `ledger-service.test.ts`, `e2e/ledger.e2e.ts` | ✅ | |
| CA2 | `ledger-rules.test.ts`, `ledger-queries.test.ts`, e2e | ✅ | |
| CA3 | `ledger-service.test.ts`, e2e | ✅ | |
| CA4–CA7 | `ledger-queries.test.ts`, `stock-service.test.ts`, e2e | ✅ | comparado día por día con «Ventas» y con una cuenta hecha aparte |
| CA8 | `access.test.ts`, `ledger-channels.test.ts`, `e2e/access.e2e.ts` | ✅ | |
| CA9 | `ledger-rules.test.ts`, `privacy.test.ts`, e2e | ✅ | |
| CA10 | `migrations.test.ts` | ✅ | |
| CA11, CA12 | `audit-text.test.ts`, `restore-service.test.ts`, `e2e/backups.e2e.ts` | ✅ | |

## Conformidad con el plan
- Cambios fuera del plan: `db/day-range.ts` (función común con «Ventas»), `ledger-text.ts` y `e2e/brand.e2e.ts`; con nota en su tarea.
- Partes del plan sin implementar: ninguna.

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P7, P8 | ✅ | la 0007 solo crea y migra con respaldo antes |
| P9, P10 | ✅ | cuatro canales con permiso y validación cerrada |
| P12, P13 | ✅ | sin red (`offline.e2e.ts`); centavos enteros |
| P14, P15 | ✅ | existencias intactas; versiones y bitácora en la misma transacción |
| P21, P22 | ✅ | teclado y ratón, axe sin fallas graves; medidas solo en `tokens.css` |
| Demás | ✅ / ➖ | sin cambios respecto al plan |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks | ✅ 0 |
| `pnpm audit` | altas y críticas: 0 · moderadas: 4 · bajas: 2; sin dependencias nuevas |
| semgrep, osv-scanner | no están en esta PC; corren en CI |

Los controles TM1–TM6 se comprobaron además rompiéndolos: en los doce casos la prueba lo notó (uno, tras corregir la prueba).

## Observabilidad
- Eventos de auditoría de la spec emitidos y probados: sí, los seis.
- Datos sensibles en logs del código tocado: ninguno (`privacy.test.ts`).
- `operation_id` presente en los logs nuevos: sí.

## Hallazgos
Ninguno pendiente. Durante la implementación se corrigió un salto de la pantalla al cargar a 1024 px.

## Preparación para release
- Rollback factible: sí, con el respaldo previo a la migración; se pierde lo hecho desde entonces (`docs/deployment.md`).
