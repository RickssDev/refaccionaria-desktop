---
spec: 005-respaldo-restauracion
verdict: changes_requested
round: 2
date: 2026-12-24
base: 4dee0df
head: c6c9a07
human_signoff: pending
---

# Review · 005 Respaldo y restauración

## Resumen
Los dos bloqueantes de la ronda 1 están resueltos. Quedan a medias R3 (un byte NUL engaña al comparador) y R4 (un evento con otra forma deja la Bitácora en blanco), y cuatro cambios no tenían un test que fallara sin ellos. Revisó un subagente que no participó en la implementación; cada hallazgo se comprobó en el código. No se probó con un lector de pantalla ni con una USB real.
Conteo: bloqueante 0 · importante 3 · menor 5

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` | ✅ 759/759 |
| `pnpm lint`, `pnpm typecheck`, build | ✅ |
| e2e, incluidos los empaquetados | ✅ 79/79 dos veces seguidas. En una corrida anterior falló una vez `stock.e2e.ts:184`; no se repitió en 24 intentos y la causa queda sin determinar |
| `evaluate.mjs` (Respaldos, Restaurar, Catálogo, Usuarios) | ✅ |
| `aidd.py validate` | ✅ sin errores |

## Seguimiento de la ronda 1
| ID | Estado |
|---|---|
| R1, R2, R5–R15, R17, R18, R20–R22, R29 | resueltos (los tests de R5, R17, R20 y R21, en R32) |
| R3 | resuelto con efecto nuevo → R30 |
| R4 | abierto en parte → R31 |
| R16 | abierto en parte → R37 |
| R19, R23–R28 | aceptados; el código nuevo no los empeora |

Ningún test modificado quedó más débil que en `4dee0df`.

## Criterios de aceptación
Sin cambios respecto de la ronda 1 salvo los ⚠: CA1, CA4 y CA5 pasan a ✅; CA6 queda con R36 y CA12 con R30 y R31.

## Conformidad con el plan
- Cambios fuera del plan: `field.tsx` y `tokens.css`, con nota en T077 y T078.
- Partes del plan sin implementar: ninguna.

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P2 | ⚠ | `lifecycle.test.ts` resuelve R1; falta R32 |
| P12 | ✅ | `restore-service.ts` rechaza la red antes de leer |
| P15 | ⚠ | R31 |
| P20 | ✅ | Tipos tomados de `@shared/schemas/backups` |
| Los demás | ✅ | Sin cambios respecto de la ronda 1 |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks, semgrep, osv-scanner | No instaladas en esta PC; deben pasar en el CI antes de liberar |
| Dependencias | Sin cambios desde la ronda 1 |

- A08 Integridad: R30 y R31. Una comparación aleatoria de unos 2.7 millones de textos contra una copia del analizador de SQLite no encontró otra aceptación indebida.
- A09 Registro: R31. Los demás temas, sin cambios.

## Observabilidad
- Eventos nuevos sin datos sensibles: `backup.audit-failed`, `restore.audit-failed`, `backup.clean-failed`, en `docs/observability.md`.

## Hallazgos
| ID | Severidad | Archivo:línea | Hallazgo | Sugerencia |
|---|---|---|---|---|
| R30 | importante | `backup-file.ts:65,75` | SQLite deja de leer el SQL en un byte NUL y el comparador sigue: se acepta una tabla que ya no es `STRICT` (TM4) | Rechazar cualquier SQL con ese byte |
| R31 | importante | `backup-file.ts:132`, `audit-text.ts:155,188` | Un evento importado con un detalle de otra forma deja en blanco la Bitácora para siempre; uno con un id de otro formato bloquea «Cargar más» (R4, TM8) | Mostrar sin detalle lo inesperado y exigir el formato del id |
| R32 | importante | `backups.e2e.ts:254`, `disk.test.ts` | R5 (no preguntar por la ruta real de la red), R17, R20 y R21 no tienen un test que falle sin ellos (P2) | Un caso por cada uno |
| R33 | menor | `backup-file.ts:80` | El costo de comparar crece al cuadrado: un SQL de unos cientos de KB congela la app (TM6) | Poner un tope de tamaño y no releer lo acumulado |
| R34 | menor | `backup-file.ts:158` | Con `restaurar.tmp` ocupado por Windows, abrir otro respaldo da un error genérico y no se registra | Rechazo con motivo y evento |
| R35 | menor | `backups-screen.tsx:54` | Al salir y volver mientras se comprueba un respaldo de la lista, no se ve cuál es ni por qué los botones no responden | Conservar el elegido |
| R36 | menor | `backup-service.ts:159` | Si nunca se ha copiado y el administrador se creó con el reloj adelantado, el recordatorio no aparece (CA6) | La misma tolerancia que R8 |
| R37 | menor | `setup-admin-screen.tsx:51` | «Cancelar» en una PC nueva deja `restaurar.tmp` hasta crear un perfil, abrir otro respaldo o salir | Exige un canal nuevo: aceptar o llevar a una spec posterior |

## Preparación para release
- Rollback factible: sí; sin migración, basta reinstalar la 0.4.1.
- Pendiente antes de entregar: CI (secretos y SAST) y una USB real en otro disco físico (T095).

## Tareas añadidas
R30–R32 completan correcciones que el usuario ya había decidido (2026-12-23); R33–R36 son de la misma zona.
- T080, T081 ← R30, R31, R33, R34, R36 (y el test de R5 de R32) · T082, T083 ← R31
- T084, T085 ← R32, R35 · T086 ← verificación

## Aceptados sin tarea
- Los de la ronda 1 siguen en `history/review.r1.md`.
