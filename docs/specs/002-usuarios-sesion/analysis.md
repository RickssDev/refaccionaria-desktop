---
result: pass
round: 2
mode: delta
constitution_version: 1.0.0
date: 2026-12-14
spec_sha: ba33ba4e2624
plan_sha: 765b4ed50fd0
tasks_sha: 34c169f8451f
---

# Análisis · 002 Usuarios y sesión

## Resumen
Pasa. Los 17 hallazgos abiertos de la [ronda 1](history/analysis.r1.md) quedaron resueltos (A6 con
un efecto menor nuevo, A21). Las correcciones dejan tres hallazgos bajos, que se aceptan como notas
de T018 y T043. Análisis delta con un subagente independiente sobre el diff de spec, plan, tareas y
ADR 0007/0008.
Conteo: CRÍTICA 0 · ALTA 0 · MEDIA 0 · BAJA 3

## Cobertura
| Métrica | Valor |
|---|---|
| Criterios con tarea de test e implementación | 14 / 14 |
| Amenazas con control y test | 12 / 12 (entra TM12) |
| Principios de la constitución evaluados | 22 / 22 (en la ronda 1; el delta no cambia ninguno salvo P5, resuelto con ADR 0008) |

## Seguimiento de rondas anteriores
| ID | Severidad | Estado | Evidencia |
|---|---|---|---|
| A1 | CRÍTICA | resuelto | ADR 0008 `accepted`; plan → Decisiones e Impacto en arquitectura (Frontend → Routing); T090 |
| A2 | ALTA | resuelto | T056 solo exige el primer arranque; «T027 completo» pasa a T059 (depende de T056, T057) |
| A3 | ALTA | resuelto | Cadena T056 → T057 → T059 → T058 → T060 → T061 sin ciclos; cada «hecho cuando» cubierto por `depende:` |
| A4 | ALTA | resuelto | plan → Estrategia «Logs (OB1.a)»; T016, T017, T019 comprueban los logs con logger de prueba |
| A5 | ALTA | resuelto | T018 firma con `sign-reset.mjs` (esqueleto) antes de T043; plan → Trazabilidad CA11 |
| A6 | ALTA | resuelto con efecto nuevo (→ A21) | ADR 0007 §4, TM12, T018, T043: solo huella |
| A7 | MEDIA | resuelto | spec CA7 y Decisiones 2026-12-14 |
| A8 | MEDIA | resuelto | spec CA11, casos de abuso, RS2.b, Decisiones |
| A9 | MEDIA | resuelto | T016 (`getState` solo activos), T025 (Entrada muestra u oculta) |
| A10 | MEDIA | resuelto | spec CA3, Decisiones; T016 |
| A11 | MEDIA | resuelto | spec CA14 acotado, remite a RS1 |
| A12 | MEDIA | resuelto | spec → Decisiones con fuente `usuario` |
| A13 | MEDIA | resuelto | T026 (otra `webContents`, TM4); plan TM4 y Trazabilidad |
| A14 | MEDIA | resuelto | T091 depende de T044, T045, T058, T061 |
| A15 | MEDIA | resuelto | T020 (`audit-channels.test.ts`), T042 |
| A18 | BAJA | resuelto | T062 fuera de CA10/CA11; `docs/roadmap.md` en el plan |
| A19 | BAJA | resuelto | plan → Rollout: RD1.c es de `/release` |

## Hallazgos nuevos
| ID | Categoría | Severidad | Ubicación | Hallazgo | Corrección |
|---|---|---|---|---|---|
| A21 | Seguridad | BAJA | spec CA8; ADR 0007 §4; T018, T043 | Con solo la huella en el archivo, la app no puede comprobar que la contraseña temporal de soporte cumpla CA8 | `sign-reset.mjs` no genera el archivo si la temporal tiene < 8 caracteres o es igual al nombre (test en `support-reset.test.ts`) — aceptado → nota |
| A22 | Ambigüedad | BAJA | T043 | «T018 pasa en lo que toca a `sign-reset.mjs`» no dice qué casos cierran T043 sin T044 | T043 se cierra con: el archivo generado verifica con la clave pública de prueba y no contiene la contraseña temporal en claro — aceptado → nota |
| A23 | Cobertura de riesgos (OB1.a) | BAJA | plan → Observabilidad; T018 | Falta comprobar el log `support.reset.applied` del caso válido | Un restablecimiento válido deja `support.reset.applied` sin nombre ni contraseña (test en `support-reset.test.ts` con logger de prueba) — aceptado → nota |

## Decisiones pendientes del usuario
Ninguna.

## Aceptados
Aceptados por el usuario el 2026-12-14 (ronda 1):
- **A16** → nota de T016, T024: tras crear el admin hay sesión de admin y se ve el marco
- **A17** → nota de T010, T028: comprobados rompiendo lo que protegen
- **A20** → nota de T025: axe también con el diálogo de crear o restablecer abierto

Propuestos para aceptar como notas (ronda 2, bajos):
- **A21** → nota de T018, T043: `sign-reset.mjs` rechaza temporales que incumplen CA8, con su caso en `support-reset.test.ts`
- **A22** → nota de T043: casos que cierran T043 sin T044 (verifica con la clave de prueba; sin contraseña en claro)
- **A23** → nota de T018: el caso válido comprueba el log `support.reset.applied` sin nombre ni contraseña
