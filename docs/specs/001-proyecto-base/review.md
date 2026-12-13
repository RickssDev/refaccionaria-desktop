---
spec: 001-proyecto-base
verdict: approved
round: 3
date: 2026-12-13
base: e0d97df
head: 46fbf54
human_signoff: RickssDev 2026-12-13
---

# Review · 001 Proyecto base

## Resumen
Aprobada. El único hallazgo abierto de la ronda 2 (R36, importante) está corregido y probado. No
hay bloqueantes ni importantes abiertos; los menores R12–R45 quedan aceptados y van al roadmap
(decisión del usuario, 2026-12-09 y 2026-12-13). Falta la confirmación humana para liberar.
Conteo (hallazgos nuevos de esta ronda): bloqueante 0 · importante 0 · menor 0

Ronda `--rerun` sobre `e0d97df..46fbf54` (`code.diff` 3,1 KB, un archivo): revisada sin
subagentes, releyendo el diff y el workflow desde cero, como indica `/review` para diffs pequeños.

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` | ✅ 103/103 (las 6 filas por acción de `dependencies.test.ts` pasan a una aserción) |
| `pnpm lint` | ✅ |
| `pnpm typecheck` | ✅ |
| `pnpm test:e2e` | ✅ 20/20 (sin tests e2e nuevos en esta ronda) |
| `python .ai/bin/aidd.py validate docs/specs/001-proyecto-base` | ✅ 0 errores |
| CI `49085153081` (`46fbf54`) | ✅ los 4 jobs |

## Hallazgos de la ronda anterior
| ID | Estado | Evidencia |
|---|---|---|
| R36 | ✅ corregido | `test/repo/dependencies.test.ts`: `usesOf` captura toda línea `uses:` (las 11 del workflow, incluida la de la línea 50 sin guion); `actionProblems` exige `owner/repo[/ruta]@<sha de 40>` y la fila del ADR con ese SHA (nombre exacto entre comillas invertidas). Caso de ejemplo permanente: etiqueta, subruta sin registrar y SHA distinto. Comprobado rompiendo cada control (T074) |
| R10 | ✅ corregido | con R36 corregido, override y acciones quedan vigilados por el test |

## Criterios de aceptación
| CA | Test | Estado | Nota |
|---|---|---|---|
| CA1 | `e2e/startup.e2e.ts` (lista, preparando, no se pudo iniciar, regiones vivas) | ✅ | límite de 5 s sensible a la carga de la máquina (R20, ya en roadmap) |
| CA2 | `e2e/offline.e2e.ts` | ✅ | |
| CA3 | `migrator.test.ts::crea la base…`, `startup.e2e.ts` | ✅ | |
| CA4 | `migrator.test.ts::con la base de la versión anterior…` | ✅ | |
| CA5 | `migrator.test.ts` (varias pendientes, sin respaldo), `startup.e2e.ts` (con y sin respaldo) | ✅ | |
| CA6 | `e2e/single-instance.e2e.ts` | ✅ | |
| CA7 | `e2e/security.e2e.ts` | ✅ | |
| CA8 | `e2e/security.e2e.ts` (navegación, `file://`, ventanas, CSP con log, guardián) | ✅ | |
| CA9 | `registry.test.ts`, `logger.test.ts` | ✅ | |
| CA10 | `registry.test.ts::sin regla de acceso`, `bootstrap.test.ts` | ✅ | |
| CA11 | `electron-builder.test.ts`, `packaged.e2e.ts` | ✅ | |
| CA12 | CI `49083564576` | ✅ | |
| CA13 | CI + PR #1 y #2 (ronda 1) | ✅ | |


## Conformidad con el plan
- Cambios fuera del plan: ninguno (`scope.md`: 0 archivos sin tarea).
- Partes del plan sin implementar: ninguna.

## Constitution Check (sobre el código)
Sin cambios respecto a la ronda 2, salvo P3 (dependencias verificadas): ✅, porque override y
acciones están registrados en ADR 0006 y el test detecta cualquier acción sin SHA o sin registrar.

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks 8.30.1 (secretos) | ✅ 0 hallazgos (CI `49085153081`) |
| semgrep 1.187.0 (SAST) | ✅ 0 hallazgos (CI) |
| pnpm audit + osv-scanner 2.7.1 (SCA) | ✅ sin críticas ni altas (CI); sin cambios en el lockfile |
| contenedores | ➖ no aplica |

TM12 (cadena de suministro): ✅. El diff no toca rutas protegidas ni contiene instrucciones
dirigidas a agentes.

## Observabilidad
Sin cambios en esta ronda (solo un test). Ver la ronda 2: no aplica auditoría y no hay datos
sensibles en los logs; R41 queda como menor aceptado.

## Hallazgos
Ninguno nuevo.

## Preparación para release
- Rollback factible: sí (respaldo antes de migrar, transacción única, reinstalación).
- Migraciones compatibles: una sola migración (`0001`), sin *contract*.
- Feature flags: no aplica.
- Docs actualizadas: `architecture.md`, `observability.md`; `deployment.md` sin cambios necesarios.
- SCA: sin críticas ni altas; EX1 cerrada.
- Cobertura de riesgos: RS4.a, RS4.b y RS4.c mitigadas con sus tests; `/release` confirma los estados.

## Tareas añadidas
Ninguna en esta ronda.

## Aceptados sin tarea
- **R37** → roadmap: comparar las versiones de gitleaks, osv-scanner y semgrep con ADR 0006
- **R38** → roadmap: oyente de CSP en el preload y en fase de captura
- **R39** → roadmap: validar el formato de las entradas `csp.blocked`
- **R40** → roadmap: tests unitarios del guardián de red, `isAppUrl` y `parseCspViolation`
- **R41** → roadmap: `app.fatal` sin rutas absolutas en el mensaje
- **R42** → roadmap: guardián de red dentro de `bootstrap`
- **R43** → roadmap: romper la importación circular con `window/urls.ts` (junto con R25)
- **R44** → roadmap: `unit-allowed-list` en lugar de `unit-disallowed-list`
- **R45** → roadmap: JSDoc de `StartupScreen` en su sitio
- **R12** → roadmap: `aria-keyshortcuts` inválido y `<kbd>` dentro del nombre accesible del botón
- **R13** → roadmap: `aria-describedby` del botón de cierre al texto del aviso
- **R14** → roadmap: `onClose` estable (`useCallback`) en la pantalla de error
- **R15** → roadmap: versión visible también en «preparando»
- **R16** → roadmap: token de tamaño de ícono en lugar de `--space-7`
- **R17** → roadmap: colores literales en TS (ventana e ícono) centralizados o documentados
- **R18** → roadmap: e2e empaquetados obligatorios en CI
- **R19** → roadmap: test de RunAsNode con carpeta de datos temporal y comprobación de arranque
- **R20** → roadmap: medición de arranque robusta en CI
- **R21** → roadmap: límite conocido de la regla ESLint de SQL
- **R22** → roadmap: motivo `out-of-order` en el migrador
- **R23** → roadmap: `bundledMigrations` una sola vez y valores del log en inglés
- **R24** → roadmap: helper de tests de base de datos compartido
- **R25** → roadmap: módulo `window/url.ts`
- **R26** → roadmap: validar el emisor IPC antes de los canales con rol (objetivo 2)
- **R27** → roadmap: CA2 comprobando también el log `network.blocked`
- **R28** → roadmap: verificar los fuses en el binario empaquetado
- **R29** → roadmap: verificación manual de DevTools en cada entrega
- **R30** → roadmap: comparar orígenes completos en desarrollo
- **R31** → roadmap: guardas globales en `web-contents-created`
- **R32** → roadmap: semgrep instalado con hashes en CI
- **R33** → roadmap: `persist-credentials: false` en el CI
- **R34** → roadmap: avisos de osv sin puntuación visibles en CI
- **R35** → roadmap: quitar aserción redundante del fixture
