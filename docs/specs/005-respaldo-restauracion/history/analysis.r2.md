---
result: fail
round: 2
mode: delta
constitution_version: 1.0.0
date: 2026-12-23
spec_sha: 452a89b51a2c
plan_sha: 94932bf0cc3b
tasks_sha: 1a51909c3408
---

# Análisis · 005 Respaldo y restauración

## Resumen
No pasa todavía: los 21 hallazgos de la ronda 1 quedaron atendidos, pero sus correcciones dejaron un
orden de tareas imposible, una prueba no realizable y un e2e que contradice la bitácora completa.
Revisión independiente (subagente) sobre el diff.
Conteo: CRÍTICA 0 · ALTA 3 · MEDIA 3 · BAJA 4

## Cobertura
| Métrica | Valor |
|---|---|
| Criterios con tarea de test e implementación | 14 / 14 |
| Amenazas con control y test | 12 / 12 |
| Principios de la constitución evaluados | 22 / 22 |

## Seguimiento de rondas anteriores
| ID | Severidad | Estado | Evidencia |
|---|---|---|---|
| A1 | CRÍTICA | resuelto (residuo → A27) | CA9; T013, T014 |
| A2 | ALTA | resuelto | plan → «Restaurar»; T014 |
| A3 | ALTA | resuelto con efecto nuevo (→ A22, A26) | plan → «Modo exclusivo», TM12; T016 |
| A4 | ALTA | resuelto | T026, T027, T038, T052 |
| A5 | ALTA | resuelto | plan → auditoría; T014, T019 |
| A6 | ALTA | resuelto con efecto nuevo (→ A24, A25, A28) | CA8, P15, TM8; T014 |
| A7 | ALTA | resuelto con efecto nuevo (→ A23) | plan → e2e; T022, T038 |
| A8 | MEDIA | resuelto | T051, T057 |
| A9 | MEDIA | resuelto | plan → «Validar un archivo»; T013 |
| A10 | MEDIA | resuelto | plan → «¿Cuenta como USB?»; ADR 0009; T012 |
| A11 | MEDIA | resuelto (matiz → A29) | plan → «Espacio»; T013 |
| A12 | MEDIA | resuelto | plan → `token`; design.md |
| A13 | MEDIA | resuelto | plan → `BUSY`; T016, T023, T055 |
| A14 | MEDIA | resuelto | plan → Canales; T017, T019 |
| A15 | MEDIA | resuelto | CA13; T022 |
| A16 | MEDIA | resuelto | plan → `app_meta`; CA10; T014 |
| A17 | MEDIA | resuelto | `publish.ts`; T020 |
| A18 | BAJA | resuelto | spec → Decisiones |
| A19 | BAJA | resuelto (residuo → A30) | CA3; spec → Decisiones |
| A20 | BAJA | resuelto | plan → «Restaurar»; T014 |
| A21 | BAJA | resuelto | T090, T091, T092 |

## Hallazgos nuevos
| ID | Categoría | Severidad | Ubicación | Hallazgo | Corrección |
|---|---|---|---|---|---|
| A22 | Inconsistencia | ALTA | T014, T035, T036, T037 | T035 debe pasar tests que usan el modo exclusivo, y este se construye después | Cada tarea se cierra con lo implementado hasta ella · `restore-service.test.ts` con el registro real |
| A23 | Constitución (P2) | ALTA | plan → e2e; T028, T061 | La app empaquetada no se puede controlar: el e2e que comprueba la variable no es realizable | La app entregada la ignora, con un test que falle primero · `disk.test.ts` |
| A24 | Inconsistencia | ALTA | T023 | Pide la bitácora «de entonces», contra CA8 y P15 | El evento posterior al respaldo sigue visible · `backups.e2e.ts` |
| A25 | Ambigüedad | MEDIA | plan → «Restaurar»; T014 | Reintentar tras una falla publicaría dos restauraciones | Un solo evento de éxito más el de la falla · `restore-service.test.ts` |
| A26 | Seguridad | MEDIA | plan → «Modo exclusivo»; T014, T016 | Dos restauraciones o un diálogo abierto pueden esperar sin fin | La espera siempre termina · `restore-service.test.ts`, `registry.test.ts` |
| A27 | Inconsistencia | MEDIA | plan → Estrategia de pruebas | Sigue diciendo «esquemas 1 a 4» | Lo mismo que CA9 |
| A28 | Ambigüedad | BAJA | plan → «Restaurar» | No dice qué pasa con un evento de igual identificador y otro contenido | Ningún evento actual se pierde · `restore-service.test.ts` |
| A29 | Ambigüedad | BAJA | plan → «Espacio»; ADR 0009 | No cuenta lo que crece al unir la bitácora | Cubrirlo · `restore-service.test.ts` |
| A30 | Redacción | BAJA | plan → Decisiones | Dice que la spec nombra tres tipos | Alinearlo con CA3 |
| A31 | Cobertura | BAJA | T051 | Faltan las vistas de diario fallido y de copia que no cuenta | Incluirlas en T051 |

## Decisiones pendientes del usuario
- Ninguna.
