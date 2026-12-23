---
result: pass
round: 2
mode: delta
constitution_version: 1.0.0
date: 2026-12-22
spec_sha: ecf5a0632121
plan_sha: dbe5b41332f2
tasks_sha: e5ae9c47586f
---

# Análisis · 004 Existencias

## Resumen
Los 14 hallazgos de la ronda 1 quedaron atendidos, comprobado por un revisor independiente. Hay dos
hallazgos nuevos de severidad media que no cambian el diseño: se resuelven dentro de sus tareas.
Conteo: CRÍTICA 0 · ALTA 0 · MEDIA 2 · BAJA 0

## Cobertura
| Métrica | Valor |
|---|---|
| Criterios con tarea de test e implementación | 13 / 13 |
| Amenazas con control y test | 9 / 9 |
| Principios de la constitución evaluados | 22 / 22 (ronda 1; el delta no los cambia) |

## Seguimiento de rondas anteriores
| ID | Severidad | Estado | Evidencia |
|---|---|---|---|
| A1 | ALTA | resuelto | triggers de alta que reemplaza y de cambio de `id`; T010 |
| A2 | ALTA | resuelto | T042, de la que depende T039 |
| A3 | ALTA | resuelto con efecto nuevo (→ A15) | T003, de la que depende T061 |
| A4 | MEDIA | resuelto | T042 |
| A5 | MEDIA | resuelto | T014 crea los datos con SQL; T035 |
| A6 | MEDIA | resuelto | plan → `lowTotal` y «Por surtir» con otros filtros; T014, T019, T022 |
| A7 | MEDIA | resuelto | decisión del usuario; plan → entrada de una pieza sin contar; T016, T017, T022 |
| A8 | MEDIA | resuelto | T043 |
| A9 | MEDIA | resuelto | T026 con controles positivo y negativo |
| A10 | BAJA | resuelto | T055 |
| A11 | BAJA | resuelto | `CHECK (seq > 0)`; T010 |
| A12 | BAJA | resuelto con efecto nuevo (→ A16) | plan → «Repetido»; T016 |
| A13 | BAJA | resuelto | T025 |
| A14 | BAJA | resuelto | plan → Decisiones |

## Hallazgos nuevos
| ID | Categoría | Severidad | Ubicación | Hallazgo | Corrección |
|---|---|---|---|---|---|
| A15 | Riesgo operativo | MEDIA | T003, T061 | Comparar el esquema de la carpeta real obliga a abrir su base, y abrirla crea archivos junto a ella | Comparar lista, tamaño, fecha y hash, sin abrir ningún archivo como base |
| A16 | Ambigüedad | MEDIA | plan → «Repetido»; T022, T054 | No dice qué queda en pantalla tras `already-saved` ni si el siguiente «Guardar» puede registrar | No se registra un segundo movimiento sin que la persona vea antes el ya guardado; test de pantalla |

## Decisiones pendientes del usuario
Ninguna.

## Aceptados
Se resuelven en `/implement`: el usuario aprobó el 2026-12-22 empezar si no aparecía nada importante;
estos dos se le informan al empezar.
- **A15** → nota de T003, T061: comparar por lista, tamaño, fecha y hash, sin abrir la base real
- **A16** → nota de T022, T054: tras `already-saved`, aviso, existencia y movimientos actualizados y captura vacía; registrar otro exige escribirlo de nuevo
