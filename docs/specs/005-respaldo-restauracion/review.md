---
spec: 005-respaldo-restauracion
verdict: approved
round: 3
date: 2026-12-24
base: c6c9a07
head: c491873
human_signoff: RickssDev 2026-12-24
---

# Review · 005 Respaldo y restauración

## Resumen
Sin bloqueantes ni importantes abiertos. Esta ronda revisa solo `c6c9a07..c491873` (20 KB), así que la hizo la sesión principal, sin subagente, releyendo el cambio desde cero.
Rondas anteriores: [1](history/review.r1.md) (cuatro revisores independientes sobre toda la spec) y [2](history/review.r2.md) (uno, sobre las correcciones).
Conteo: bloqueante 0 · importante 0 · menor 0 nuevos. No se probó con un lector de pantalla ni con una USB real.

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` | ✅ 772/772 (línea base: 608/608) |
| `pnpm lint`, `pnpm typecheck`, build | ✅ |
| e2e, incluidos los empaquetados | ✅ 79/79 dos veces |
| `evaluate.mjs` | ✅ las cuatro pantallas, en la ronda 2; esta ronda no cambia estilos ni estructura |
| `aidd.py validate` | ✅ sin errores |

## Seguimiento de la ronda 2
| ID | Estado | Evidencia |
|---|---|---|
| R30 | resuelto | `isReadable` en `backup-file.ts`; test con el byte NUL |
| R31 | resuelto | `eventExtra` tolera otra forma; `hasForgedEvent` exige el formato del id |
| R32 | resuelto | Cada test nuevo falla al romper R5, R17, R20 y R21 |
| R33 | resuelto | Tope de 10 000 caracteres y comparación sin releer lo acumulado |
| R34 | resuelto | `prepareBackup` rechaza con motivo y se registra |
| R35 | resuelto | El elegido vive en `use-backup-work.ts` |
| R36 | resuelto | La tolerancia del reloj cubre también la fecha del administrador |
| R37 | menor, sin corregir | Ver «Aceptados sin tarea» |

## Criterios de aceptación
CA1–CA14 ✅, cada uno con su test (tabla de Cobertura de `tasks.md`). La USB en otro disco físico (CA4) se comprueba además a mano en T095.

## Conformidad con el plan
- Cambios fuera del plan: ninguno nuevo.
- Partes del plan sin implementar: ninguna.

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P2 | ✅ | R1 y R32 resueltos; controles comprobados rompiéndolos |
| P15 | ✅ | R31 resuelto |
| P6 | ➖ | T095, en `/release` |
| Los demás | ✅ | Sin cambios respecto de la ronda 2 |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks, semgrep, osv-scanner | No instaladas en esta PC; deben pasar en el CI antes de liberar |
| Dependencias | Sin cambios desde la ronda 1: críticas 0, altas 0 |

- A08 y A09: ✅ con R30 y R31 resueltos. Los demás temas, sin cambios.

## Observabilidad
- Sin eventos nuevos en esta ronda; ninguno lleva datos sensibles.

## Hallazgos
Ninguno nuevo.

## Preparación para release
- Rollback factible: sí; sin migración, basta reinstalar la 0.4.1.
- Pendiente antes de entregar: CI (secretos y SAST) y una USB real en otro disco físico (T095).

## Tareas añadidas
- Ninguna.

## Aceptados sin tarea
Los de la ronda 1 (R19, R23–R28), aceptados el 2026-12-23, siguen en su archivo. Aceptado por el usuario el 2026-12-24, al firmar:
- **R37** → roadmap: «Cancelar» al restaurar en una PC nueva deja la copia preparada hasta crear un perfil, abrir otro respaldo o salir; quitarla antes exige un canal nuevo
