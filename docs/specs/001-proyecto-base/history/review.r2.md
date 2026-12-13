---
spec: 001-proyecto-base
verdict: changes_requested
round: 2
date: 2026-12-13
base: 334c41f
head: e0d97df
human_signoff: pending
---

# Review · 001 Proyecto base

## Resumen
Cambios pedidos, pero muy acotados. Los 11 hallazgos de la ronda 1 (R1–R11) están corregidos, cada uno con un test
que falla si se rompe el control; R10 queda parcial por R36. No hay bloqueantes. Hay un importante:
el test que vigila las acciones del CI solo reconoce las que ya están fijadas por SHA, así que no
detecta una acción nueva por etiqueta, aunque ADR 0006 dice que sí (R36). El usuario decidió
corregirlo antes de liberar (2026-12-13); los menores pasan al roadmap.
Conteo: bloqueante 0 · importante 1 · menor 9

Ronda `--rerun` sobre `334c41f..e0d97df` (`code.diff` 50,6 KB): un único revisor independiente
con contexto limpio (encargos A, C+D y S; perfil critical). El revisor no comprobó la
accesibilidad aparte, porque el e2e de regiones vivas y axe cubren R8, y el usuario aprobó a mano
los cinco estados de la pantalla (T057, T067).

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` | ✅ 107/107 (5/5 corridas con e2e en paralelo durante T073) |
| `pnpm lint` | ✅ |
| `pnpm typecheck` | ✅ |
| `pnpm test:e2e` (2 corridas) | ✅ 20/20 y 20/20 (17 de la app + 3 empaquetados) |
| `pnpm build` / `pnpm build:win` | ✅ (instalador regenerado durante `/implement`; sin bloqueos `file:` en el log de la app empaquetada) |
| `python .ai/bin/aidd.py validate docs/specs/001-proyecto-base` | ✅ 0 errores |
| CI `49083564576` (`e0d97df`) | ✅ los 4 jobs |

## Hallazgos de la ronda 1
| ID | Estado | Evidencia |
|---|---|---|
| R1 | ✅ corregido | `src/main/window/csp-log.ts`; `e2e/security.e2e.ts` › «cada intento que corta la CSP…» (script, estilo, imagen, fuente, fetch, eval; sin ruta ni query) |
| R2 | ✅ corregido | `create-main-window.ts` (`isAppUrl` contra `pathToFileURL(index.html)`), `network-guard.ts` (`isInsideDir`); `e2e/security.e2e.ts` › «bloquea navegar a otro archivo local…» |
| R3 | ✅ corregido | `startup-screen.tsx` (`StartFailed`); `e2e/startup.e2e.ts` › casos `ok-false` y `reject` |
| R4 | ✅ corregido | `migrator.ts` (una transacción); `migrator.test.ts` › «con varias pendientes…» |
| R5 | ✅ corregido | `startup.ts` (`backupDir` solo con respaldo); `migrator.test.ts` y `startup.e2e.ts` › «…no se puede crear» |
| R6 | ✅ corregido | `src/main/bootstrap.ts`; `bootstrap.test.ts` |
| R7 | ✅ corregido | `logger.ts`, `registry.ts`; `logger.test.ts` › «no lanza si la rotación falla», `registry.test.ts` › «con un logger que lanza…» |
| R8 | ✅ corregido | `notice.tsx` (`StatusRegion`, `AlertRegion`); `startup.e2e.ts` › «las regiones vivas existen desde el inicio…» |
| R9 | ✅ corregido | `.stylelintrc.json` (`unit-disallowed-list`), `--press-offset`; `lint-rules.test.ts` |
| R10 | ⚠ parcial | ADR 0006 y su test existen, pero el test no ve acciones nuevas que no estén fijadas por SHA (R36) |
| R11 | ✅ corregido | `lint-rules.test.ts` (`beforeAll`, 30 s) |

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
- Cambios fuera del plan: ninguno (`scope.md`: 0 archivos sin tarea). T072 es solo documentación (ADR 0006).
- Partes del plan sin implementar: ninguna.

## Constitution Check (sobre el código)
Sin cambios respecto a la ronda 1, salvo:
| Principio | Resultado | Evidencia |
|---|---|---|
| P3 Dependencias verificadas | ⚠ | override y acciones en ADR 0006; el test no detecta una acción nueva sin SHA (R36) |
| P11 Electron endurecido | ✅ | navegación solo a `index.html`; `file:` limitado a la carpeta del renderer |
| P12 Sin red | ✅ | guardián de red y CSP registrados (`network.blocked`, `csp.blocked`) |
| P21 Accesibilidad | ✅ | regiones vivas persistentes; axe sin violaciones serias en todos los estados |
| P22 Solo tokens | ✅ | `unit-disallowed-list` fuera de `tokens.css` (unidades poco comunes: R44) |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks 8.30.1 (secretos) | ✅ 0 hallazgos (CI `49083564576`) |
| semgrep 1.187.0 (SAST) | ✅ 0 hallazgos (CI) |
| pnpm audit + osv-scanner 2.7.1 (SCA) | ✅ sin críticas ni altas (CI); sin cambios en el lockfile |
| contenedores | ➖ no aplica |

| Tema OWASP (2025) | Resultado | Evidencia |
|---|---|---|
| Configuración de Electron (TM1–TM3) | ✅ | R2 corregido; el oyente de CSP corre en un mundo aislado. La página puede silenciarlo (R38) o falsificar entradas (R39), con impacto bajo |
| Registro y monitoreo (A09) | ✅ | `csp.blocked`, `app.fatal`; el log no lanza. `app.fatal` puede incluir rutas en el mensaje (R41) |
| Manejo de errores (A10, TM5) | ✅ | `try` externo en el registro: al renderer solo llegan `{ code, operationId }` |
| Componentes y cadena de suministro (A03, TM12) | ⚠ | R36 |
| Rutas protegidas e instrucciones a agentes | ✅ | el diff no toca `ci.yml`, `electron-builder.yml` ni `AGENTS.md`; sin instrucciones sospechosas |

## Observabilidad
- Eventos de auditoría de la spec: no aplica.
- Eventos nuevos: `csp.blocked` (directiva efectiva, esquema y host), `app.fatal`, `db.backup.failed`.
  Están documentados en `docs/observability.md`.
- Datos sensibles: las URL van sin ruta ni query. `app.fatal` registra `error.message`, que podría
  incluir una ruta local (R41, menor; el log es local).

## Hallazgos
| ID | Severidad | Archivo:línea | Hallazgo | Sugerencia |
|---|---|---|---|---|
| R36 | importante | `test/repo/dependencies.test.ts:61` | La expresión solo captura `owner/repo@<SHA de 40>`: una acción nueva por etiqueta (`foo/bar@v1`) o con subruta (`actions/cache/restore@…`) se ignora y el test sigue en verde, contra lo que dice ADR 0006 | Capturar toda línea `uses:` y exigir `^[\w.-]+/[\w./-]+@[0-9a-f]{40}$` más su fila en el ADR |
| R37 | menor | `test/repo/dependencies.test.ts:49` | Las versiones de gitleaks, osv-scanner y semgrep del workflow no se comparan con ADR 0006 | Extraerlas de `ci.yml` y compararlas, o acotar la frase de Consecuencias del ADR |
| R38 | menor | `src/main/window/csp-log.ts` | El oyente se instala en `dom-ready` en fase de burbuja: un script de la página puede silenciarlo (`stopImmediatePropagation` en captura) y no ve violaciones anteriores a `dom-ready`. El bloqueo no cambia, solo la detección | Registrar el oyente en el preload, en fase de captura |
| R39 | menor | `src/main/window/csp-log.ts` | La página puede escribir `[csp.blocked] {…}` en la consola y crear entradas falsas; `directive` y `scheme` son cadenas libres | Validar `directive` (`^[a-z-]{1,40}$`) y `scheme` contra una lista; si no coinciden, `desconocido` |
| R40 | menor | `src/main/window/` | Sin tests unitarios de `isInsideDir`, `isAllowedRequest`, `isAppUrl` ni `parseCspViolation` (`..`, `%2e%2e`, mayúsculas de unidad, carpeta hermana `renderer2`, UNC, query o hash) | `network-guard.test.ts` y `csp-log.test.ts` con esos casos |
| R41 | menor | `src/main/bootstrap.ts` | `app.fatal` registra `error.message` sin filtrar; un error de Node puede incluir `C:\Users\<usuario>\…` | Truncar y reducir rutas a su `basename` |
| R42 | menor | `src/main/index.ts` | `installNetworkGuard` y `app.start` quedan fuera de `bootstrap`: si lanzan, el proceso queda vivo sin ventana con el candado tomado | Pasarlos a `bootstrap` como una dependencia más |
| R43 | menor | `src/main/window/csp-log.ts:3`, `create-main-window.ts:5` | Importación circular entre `csp-log` y `create-main-window` por `describeUrl` (empeora R25) | Módulo `window/urls.ts` con `describeUrl` y `rendererDir` (junto con R25) |
| R44 | menor | `.stylelintrc.json` | `unit-disallowed-list` deja pasar `ch`, `ex`, `pt`, `vmin`, `dvh`, `turn`, `cq*`… | Usar `unit-allowed-list: ["%", "fr"]` fuera de `tokens.css` |
| R45 | menor | `src/renderer/startup/startup-screen.tsx:9` | El JSDoc de la pantalla quedó encima de `interface StartFailure` | Moverlo encima de `StartupScreen` |

## Preparación para release
- Rollback factible: sí. Hay respaldo antes de migrar (ahora con una sola transacción) y reinstalación de la versión anterior.
- Migraciones compatibles: una sola migración (`0001`), sin *contract*.
- Feature flags: no aplica.
- Docs actualizadas: `architecture.md` y `observability.md` incluyen `bootstrap`, `csp.blocked` y la transacción única; `deployment.md` sin cambios necesarios.
- SCA: sin críticas ni altas.
- Cobertura de riesgos: con R2 corregido, RS4.b vuelve a estar mitigada (navegación limitada a `index.html`); `/release` confirma el estado. RS4.a y RS4.c siguen mitigadas.

## Tareas añadidas
- T074 ← R36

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

De la ronda 1:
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
