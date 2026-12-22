---
result: fail
round: 1
mode: full
constitution_version: 1.0.0
date: 2026-12-22
spec_sha: ecf5a0632121
plan_sha: bc1ce480070d
tasks_sha: deffe727b0a9
---

# Análisis · 004 Existencias

## Resumen
Análisis completo de un revisor independiente; cada hallazgo se comprobó después en el código o con
una base en memoria. Ningún principio se viola en el código previsto, pero la base aún admite una vía
para perder la existencia, y tres tareas no podrían cerrarse como están escritas. Se corrige antes de
implementar.
Conteo: CRÍTICA 0 · ALTA 3 · MEDIA 6 · BAJA 5

## Cobertura
| Métrica | Valor |
|---|---|
| Criterios con tarea de test e implementación | 13 / 13 (CA7 con una cláusula sin cubrir: A1) |
| Amenazas con control y test | 9 / 9 (TM3 parcial: A1) |
| Principios de la constitución evaluados | 22 / 22 |

## Hallazgos nuevos
| ID | Categoría | Severidad | Ubicación | Hallazgo | Corrección |
|---|---|---|---|---|---|
| A1 | Seguridad, P14 | ALTA | plan → triggers; T010, T030 | `INSERT OR REPLACE` sobre un producto con movimientos borra su existencia; también `UPDATE OR REPLACE` de su `id` | `/plan --fix`, `/tasks --fix`: ninguna escritura en `products` deja la existencia distinta de la suma ni cambia la unidad con movimientos; test en `migrations.test.ts` |
| A2 | Inconsistencia | ALTA | T032, T039, T041, T058 | `audit-text.ts` deja de compilar al ampliar `AuditedField` y no se toca hasta T058; T039 exige tipos limpios | `/tasks --fix`: todo archivo afectado por el contrato, en una tarea anterior a T039 |
| A3 | Riesgo operativo | ALTA | T061; `e2e/packaged.e2e.ts` | Un e2e empaquetado abre y migraría la carpeta real de datos | `/plan --fix`, `/tasks --fix`: ningún e2e toca la carpeta real; se compara antes y después |
| A4 | Inconsistencia | MEDIA | T020, T024 | Dos productos de prueba no llevan unidad ni mínimo | `/tasks --fix`: nombrarlos; los casos de la 003 siguen en verde |
| A5 | Inconsistencia | MEDIA | T014, T035, T036, T038 | Dependencia circular en los datos de prueba | `/tasks --fix`: T014 en verde al cerrar T035 sin tocar el servicio |
| A6 | Ambigüedad | MEDIA | plan → canales y pantallas | Sin definir: qué cuenta `lowTotal`, el título con moto y «Por surtir», y el filtro en inactivos | `/plan --fix` con tests |
| A7 | Ambigüedad | MEDIA | plan → migración y observabilidad | El primer movimiento se lee «0» o «sin contar» según dónde; sin definir si se avisa de una entrada sobre algo nunca contado | Decisión del usuario; `/plan --fix`, `/tasks --fix` |
| A8 | Cobertura (RNF) | MEDIA | T040; `e2e/catalog.e2e.ts` | Filtrar y «Por surtir» no se miden de la tecla al resultado | `/tasks --fix`: las tres operaciones medidas en el e2e |
| A9 | P14 | MEDIA | plan → P14; T010 | La búsqueda literal de escrituras confunde lecturas y deja pasar otras | `/plan --fix`, `/tasks --fix`: con control positivo y negativo |
| A10 | Inconsistencia | BAJA | T050 | Los botones del renglón viven en `catalog-screen.tsx`; la vista de diseño abre ficha y alta por posición | `/tasks --fix` |
| A11 | Seguridad | BAJA | plan → triggers | Un `seq` de −1 bloquearía los movimientos siguientes | `/plan --fix`, `/tasks --fix` |
| A12 | Ambigüedad | BAJA | plan → «Repetido» | El mismo `id` con otro contenido responde `ok` y pierde la corrección | `/plan --fix`, `/tasks --fix` |
| A13 | Inconsistencia | BAJA | T025 | `registry.test.ts` no contiene la lista de canales | `/tasks --fix` |
| A14 | Conflicto con otras specs | BAJA | spec CA9, CA13 | No declaran que amplían 003 CA3 y CA14 | nota en el plan: la spec aprobada no cambia |

## Decisiones pendientes del usuario
- A7: ¿qué pasa al registrar una entrada de una pieza que nunca se ha contado?
