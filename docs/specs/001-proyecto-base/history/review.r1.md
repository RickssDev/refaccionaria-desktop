---
spec: 001-proyecto-base
verdict: changes_requested
round: 1
date: 2026-12-09
base: 75f5061
head: 334c41f
human_signoff: pending
---

# Review · 001 Proyecto base

## Resumen
Cambios pedidos. Dos criterios no se cumplen del todo:
- **CA8**: lo que bloquea la CSP no queda en el log.
- **CA7 y CA8**: la ventana acepta navegar a cualquier `file://`.

Además hay nueve riesgos reales en estados de error, migraciones, el arranque, el log, la accesibilidad, la regla de tokens, el registro de dependencias y un test intermitente. El usuario decidió corregir los bloqueantes y todos los importantes (2026-12-09); los menores pasan al roadmap.
Conteo: bloqueante 2 · importante 9 · menor 24

Revisores independientes con contexto limpio:
- A · Spec (perfil critical)
- C+D · Constitución y calidad (standard)
- S · Seguridad (critical)
- Accesibilidad y diseño (standard)

El plugin `design` de Anthropic no está habilitado: la revisión de accesibilidad y diseño aplicó la lista de `/review`.

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` | ⚠ 91/91 en 4 de 5 corridas; 1 fallo intermitente por timeout (R11). Sin línea base previa |
| `pnpm lint` | ✅ |
| `pnpm typecheck` | ✅ |
| `pnpm test:e2e` (2 corridas) | ✅ 14/14 y 14/14 (11 de la app + 3 empaquetados) |
| `pnpm build` / `pnpm build:win` | ✅ |
| `python .ai/bin/aidd.py validate docs/specs/001-proyecto-base` | ✅ 0 errores |
| CI `48373849937` (`d123ddb`) | ✅ todos los jobs; 2 min 47 s |

## Criterios de aceptación
| CA | Test | Estado | Nota |
|---|---|---|---|
| CA1 | `e2e/startup.e2e.ts::muestra nombre, versión…` | ✅ | límite de 5 s sensible a runners lentos (R20) |
| CA2 | `e2e/offline.e2e.ts` | ✅ | no comprueba el log `network.blocked` (R27) |
| CA3 | `migrator.test.ts::crea la base…`, `startup.e2e.ts` | ✅ | |
| CA4 | `migrator.test.ts::con la base de la versión anterior…` | ✅ | |
| CA5 | `migrator.test.ts::falla a medio camino`, `::cambió`; `startup.e2e.ts::si la actualización falla…` | ⚠ | con varias pendientes no queda «exactamente como estaba» (R4); promete un respaldo que puede no existir (R5) |
| CA6 | `e2e/single-instance.e2e.ts` | ✅ | |
| CA7 | `e2e/security.e2e.ts` (webPreferences, puente, canales) | ⚠ | navegar a otro `file://` carga una página con `window.api` (R2) |
| CA8 | `e2e/security.e2e.ts` (navegación, ventanas, CSP, guardián) | ❌ | lo bloqueado por la CSP no queda en el log (R1); `file://` ajeno no se bloquea (R2) |
| CA9 | `registry.test.ts::entrada inválida…`, `logger.test.ts` | ⚠ | un fallo del log puede devolver la ruta del log al renderer (R7) |
| CA10 | `registry.test.ts::sin regla de acceso` | ⚠ | en pruebas sí; al arrancar, el fallo deja el proceso vivo sin indicar el canal (R6) |
| CA11 | `electron-builder.test.ts`, `packaged.e2e.ts`; verificación manual de T046 y T048 | ✅ | |
| CA12 | CI (install, lint, typecheck, test, build:win) | ✅ | |
| CA13 | CI + verificación manual con PR #1 y #2 | ✅ | |

## Conformidad con el plan
- Cambios fuera del plan: ninguno (`scope.md`: 0 archivos sin tarea). T001, T050 y T051 solo tocan documentación, por eso no aparecen en `code.diff`.
- Partes del plan sin implementar: ninguna. Desvíos ya registrados en `tasks.md`:
  - T020 prueba la app empaquetada como caja negra.
  - T045 genera el ícono con Electron.
  - T048 fija la carpeta de instalación.
  - El CI filtra osv-scanner por severidad.

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P1 Spec aprobada | ✅ | commits `(001)` con `Tareas:`; `scope.md` sin alcance extra |
| P2 Test primero | ✅ | notas de `tasks.md`; controles comprobados rompiéndolos |
| P3 Dependencias verificadas | ⚠ | `package.json` coincide con ADR 0004 (`dependencies.test.ts`); el override de `tar` y las acciones del CI no están en ningún ADR (R10) |
| P4 Secretos fuera | ✅ | gitleaks 0 hallazgos (historial completo y CI) |
| P5 ADR | ⚠ | ADR 0004/0005 vigentes; falta registrar el override y las acciones (R10) |
| P6 Entrega con aprobación | ➖ | sin entrega en esta spec |
| P7 Respaldo antes de migrar | ⚠ | `migrator.ts` respalda; un respaldo fallido deja un mensaje falso (R5) |
| P8 Migraciones versionadas | ⚠ | checksum y fixture de esquema 1; una transacción por migración (R4) |
| P9 Autorización por canal | ✅ | `registry.ts`; tests de FORBIDDEN |
| P10 Entrada validada, SQL parametrizado | ✅ | zod en el registro; regla ESLint con test (limitación R21) |
| P11 Electron endurecido | ⚠ | webPreferences, CSP y fuses correctos; navegación `file://` abierta (R2) |
| P12 Offline | ✅ | guardián de red y CSP; `offline.e2e.ts` |
| P13 Centavos | ➖ | |
| P14 Existencias por movimientos | ➖ | |
| P15 Auditoría | ➖ | |
| P16 Logs sin datos sensibles | ✅ | redacción probada; nivel `info` en release (log del e2e empaquetado) |
| P17 Sin datos de tarjeta | ➖ | |
| P18 Costo cero | ✅ | |
| P19 Vulnerabilidades | ✅ | `pnpm audit` 0 altas; EX1 cerrada; osv 0 altas |
| P20 Contrato renderer ↔ main | ✅ | `src/shared`; e2e compara `window.api` y canales con `CHANNELS` |
| P21 Accesibilidad y teclado | ⚠ | axe 0 serias o críticas; regiones vivas poco fiables (R8) |
| P22 Solo tokens | ⚠ | stylelint no cubre todas las propiedades; `translateY(1px)` pasa (R9) |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks 8.30.1 (secretos) | ✅ 0 hallazgos (`75f5061..HEAD` e historial completo en CI) |
| semgrep 1.187.0 (SAST) | ✅ 0 hallazgos (CI) |
| pnpm audit + osv-scanner 2.7.1 (SCA) | crít: 0 · alta: 0 · media: 5 · baja: 1 (glob, minimatch; desarrollo) |
| contenedores | ➖ no aplica |

| Tema OWASP (2025) | Resultado | Evidencia |
|---|---|---|
| A01 Control de acceso | ✅ | `registry.ts` exige `access` y lista cerrada; tests TM6 y FORBIDDEN |
| A04 Criptografía y datos sensibles | ➖ | sin credenciales en esta spec; base sin cifrar = RS1 (registrado) |
| A05 Inyección (SQL, XSS, eval) | ✅ | SQL constante o con `?`; regla ESLint probada; CSP sin `unsafe-eval` |
| Validación IPC (TM4) | ✅ | zod + rechazo de argumentos de más |
| Diseño inseguro (modelo de amenazas) | ✅ | TM1–TM12 con control y test (TM7 y TM8 débiles: R28, R29) |
| Configuración de Electron (TM1–TM3) | ❌ | `isAppUrl` acepta cualquier `file://` (R2); sin validar el emisor IPC (R26) |
| Componentes y cadena de suministro (A03) | ✅ | versiones exactas, `minimumReleaseAge`, `allowBuilds`, integridad en el lockfile |
| CI (permisos, SHA, binarios) | ✅ | `contents: read`; acciones por SHA; gitleaks y osv con SHA-256 (R32–R34 menores) |
| Integridad del paquete (A08, TM7, TM8) | ✅ | fuses; e2e de `--inspect` y RunAsNode |
| Registro y monitoreo (A09) | ⚠ | redacción y `operation_id` correctos; CSP sin registrar (R1); rotación fuera del `try` (R7) |
| Manejo de errores (A10, TM5) | ⚠ | respuesta `{ code, operationId }`; camino del logger que puede filtrar la ruta (R7) |
| Rutas protegidas e instrucciones a agentes | ✅ | `electron-builder.yml` y `ci.yml` con tarea y autorización; sin instrucciones sospechosas |

## Observabilidad
- Eventos de auditoría de la spec: no aplica (spec → Auditoría: No aplica).
- Datos sensibles en logs del código tocado: ninguno. Las URL van solo con esquema y host, y las claves sensibles se redactan.
- `operation_id` (equivalente de `request_id`, sin HTTP) en los logs de cada llamada IPC: sí (`registry.ts`). Los eventos de arranque y ventana no tienen operación.
- Brecha: las violaciones de CSP no se registran (R1).

## Hallazgos
| ID | Severidad | Archivo:línea | Hallazgo | Sugerencia |
|---|---|---|---|---|
| R1 | bloqueante | `src/renderer/index.html:6`, `e2e/security.e2e.ts:96` | CA8 exige que todo intento bloqueado quede en el log. Lo que corta la CSP (script, hoja de estilos, fuente, imagen remota, `fetch`, `eval`) no llega al guardián de red ni se registra; el test solo comprueba el bloqueo | Registrar las violaciones de CSP en el main como `csp.blocked` (directiva, esquema, host) y probarlo para script, estilo, imagen, fetch y eval |
| R2 | bloqueante | `src/main/window/create-main-window.ts:7` | `isAppUrl` acepta cualquier `file://`: el renderer puede navegar a otro archivo local (otra dirección, CA8), que hereda el preload con `window.api` y no tiene CSP (CA7). No se registra | Permitir solo la URL de `renderer/index.html`; restringir `file:` del guardián a la carpeta de la app; e2e con `file:///C:/Windows/win.ini` |
| R3 | importante | `src/renderer/startup/startup-screen.tsx:15` | Si `getStatus` devuelve `ok:false` o se rechaza, la pantalla queda para siempre en «Preparando…» sin salida y el rechazo queda sin manejar | Estado de error con el código de operación y «Cerrar Refaccionaria» (Esc); test e2e |
| R4 | importante | `src/main/db/migrator.ts:84` | Con dos o más migraciones pendientes, si falla una posterior las anteriores quedan confirmadas: la base no queda «exactamente como estaba» (CA5) y la pantalla dice lo contrario | Aplicar todas las pendientes en una sola transacción; test con dos pendientes donde falla la segunda |
| R5 | importante | `src/main/db/startup.ts:37`, `:46`, `:63` | Si falla abrir la base, `migrate` lanza o falla el respaldo de emergencia, el estado incluye `backupDir` y la pantalla promete un respaldo que no existe. Sin test | `backupDir` solo cuando el respaldo existe; mensaje alternativo sin respaldo; tests |
| R6 | importante | `src/main/index.ts:23`, `:46` | Un error al arrancar (p. ej. canal sin regla) termina en `unhandledRejection` que solo registra «Error»: el proceso sigue vivo sin ventana y con el candado de instancia, y no se sabe qué canal falló (CA10 al arrancar) | Arranque en una función probada que registre `app.fatal` con el mensaje y salga con `app.exit(1)` |
| R7 | importante | `src/main/logging/logger.ts:90` | `statSync` y la rotación están fuera del `try`: con el archivo bloqueado (antivirus, OneDrive) el log lanza dentro del handler IPC y Electron devuelve al renderer un mensaje con la ruta de `app.log` (CA9, TM5) | Todo `write` dentro de `try`; `try` externo en el listener del registro que devuelva `INTERNAL`; tests |
| R8 | importante | `src/renderer/components/notice.tsx:10`, `startup-screen.tsx:40` | Las regiones `status`/`alert` se montan ya con su texto y `aria-busy` va en la propia región: los lectores pueden no anunciar «Base lista» ni el error (WCAG 4.1.3) | Una región `status` montada desde el inicio y otra `alert` vacía, cambiando solo su contenido; `aria-busy` fuera de la región; e2e |
| R9 | importante | `.stylelintrc.json`, `src/renderer/styles/base.css:157`, `test/repo/lint-rules.test.ts` | La lista permitida solo cubre algunas propiedades: `width`, `height`, `transform`… y `calc(4px + var(--x))` pasan; `translateY(1px)` ya es un literal (P22) | Prohibir unidades literales (`unit-disallowed-list`) fuera de `tokens.css`; token `--press-offset`; casos en el test |
| R10 | importante | `pnpm-workspace.yaml` (overrides), `.github/workflows/ci.yml` | El override `tar 8.0.2` y las 6 acciones de GitHub no están registrados en un ADR (P3, P5); `dependencies.test.ts` no lo detecta | ADR 0006 con override y acciones (SHA, licencia); el test exige que estén registrados |
| R11 | importante | `test/repo/lint-rules.test.ts:13` | El primer caso de ESLint crea el motor en frío y supera el timeout de 5 s con carga (reproducido: 6,9 s) | Crear ESLint una sola vez en `beforeAll` con timeout amplio |
| R12 | menor | `src/renderer/components/button.tsx:16` | `aria-keyshortcuts="Esc"` no es válido (debe ser `Escape`) y el `<kbd>` entra en el nombre accesible | Mapear a `Escape`; `<kbd aria-hidden="true">` |
| R13 | menor | `src/renderer/startup/startup-screen.tsx:56` | Al enfocar el botón, el lector puede no leer el `alert` | `aria-describedby` del botón al texto del aviso |
| R14 | menor | `src/renderer/startup/startup-screen.tsx:46` | `onClose` nuevo en cada render vuelve a ejecutar el efecto (foco y listener) | `useCallback` o ref |
| R15 | menor | `src/renderer/startup/startup-screen.tsx:32` | En «preparando» no se muestra la versión que design.md pone en la hoja | Mostrarla desde una fuente síncrona o documentar la excepción |
| R16 | menor | `src/renderer/styles/base.css:70` | El monograma usa `--space-7` como tamaño de ícono | Token de tamaño de ícono en el sistema |
| R17 | menor | `src/main/window/create-main-window.ts:43`, `scripts/build-icon.mjs:15` | Colores literales fuera de tokens en TS (fondo de ventana, ícono) | Constante compartida o excepción documentada en `system.md` |
| R18 | menor | `e2e/packaged.e2e.ts:11` | Sin `dist/` los e2e empaquetados se saltan en silencio, también en CI | Fallar en CI si falta el ejecutable |
| R19 | menor | `e2e/packaged.e2e.ts:81` | El test de `ELECTRON_RUN_AS_NODE` arranca la app sobre el `%APPDATA%` real y pasa aunque el proceso se caiga | `--user-data-dir` temporal y esperar `app.start` |
| R20 | menor | `e2e/startup.e2e.ts:33` | El límite de 5 s mide todo el arranque de Electron: frágil en runners lentos | Medir desde la ventana o registrar la duración |
| R21 | menor | `eslint.config.js:5` | La regla de SQL solo atrapa la plantilla como argumento directo (`const q = \`…${x}\`; db.prepare(q)` pasa) | Documentar el límite o ampliar la regla |
| R22 | menor | `src/main/db/migrator.ts:76` | Una migración pendiente anterior a la aplicada se reporta como `checksum` | `reason: 'out-of-order'` |
| R23 | menor | `src/main/db/startup.ts:43`, `:67` | `bundledMigrations()` se evalúa dos veces; valores en español en el contexto del log | Constante local; valores en inglés |
| R24 | menor | `src/main/db/backup.test.ts:10`, `migrator.test.ts:15` | Helper `open`/`opened` duplicado | `test/helpers/db.ts` |
| R25 | menor | `src/main/window/network-guard.ts:3` | `network-guard` importa `describeUrl` de la ventana; `kind` con un solo valor | Módulo `window/url.ts` |
| R26 | menor | `src/main/ipc/registry.ts:62` | No se valida el emisor (`senderFrame`) del mensaje IPC | Rechazar si no es el frame principal de la ventana de la app (antes de los canales con rol) |
| R27 | menor | `e2e/offline.e2e.ts:17` | CA2 solo mira peticiones de la página, no el log `network.blocked` | Comprobar que el log no tiene `network.blocked` |
| R28 | menor | `test/repo/electron-builder.test.ts:33` | TM8 solo se verifica sobre el YAML, no en el binario | Leer los fuses del ejecutable o alterar el asar en el e2e |
| R29 | menor | `e2e/packaged.e2e.ts:54` | DevTools se comprueba con el valor que la app escribe en el log | Mantener la verificación manual en cada entrega |
| R30 | menor | `create-main-window.ts:8`, `network-guard.ts:12` | En desarrollo `startsWith(origin)` acepta `localhost:51730` | Comparar `new URL(url).origin` |
| R31 | menor | `create-main-window.ts:68` | Guardas solo en la ventana principal | `app.on('web-contents-created')` global |
| R32 | menor | `.github/workflows/ci.yml:82` | `pip install semgrep` sin hashes | `--require-hashes` |
| R33 | menor | `.github/workflows/ci.yml` (checkout) | `persist-credentials` por defecto deja el token en `.git/config` | `persist-credentials: false` |
| R34 | menor | `.github/workflows/ci.yml` (filtro osv) | Avisos sin puntuación cuentan como 0 | Advertir o fallar sin excepción registrada |
| R35 | menor | `src/main/db/migrator.test.ts:148` | Aserción redundante sobre el tamaño del fixture | Quitarla |

Descartado tras verificar: «el filtro de axe por impacto deja pasar violaciones moderadas» (`e2e/helpers/launch.ts:63`). La constitución (P21) define la verificación como «sin violaciones serias o críticas», así que el filtro cumple el principio.

## Preparación para release
- Rollback factible: sí. Hay respaldo automático antes de migrar, reinstalación de la versión anterior y `deployment.md` actualizado. No hay versión anterior entregada.
- Migraciones compatibles con la versión anterior: una sola migración (`0001`), sin *contract*; el fixture de esquema 1 se prueba. R4 afecta a futuras entregas con varias pendientes.
- Feature flags: no aplica.
- Docs actualizadas: `architecture.md` (T090) y `deployment.md` y `observability.md` (T091) reflejan lo implementado.
- SCA: sin críticas ni altas; EX1 cerrada.
- Cobertura de riesgos:
  - RS4.a: mitigada y probada.
  - **RS4.b** («navegación… bloqueados») figura como mitigada en `docs/security.md`, pero R2 deja abierta la navegación a `file://`. Se cierra con las tareas de R2; `/release` confirma el estado.
  - RS4.c: mitigada.
  - RS1 y RD4: fuera de alcance, sin cambios.

## Tareas añadidas
- T052, T053 ← R1
- T054, T055 ← R2
- T056, T057 ← R3
- T058, T059 ← R4
- T060, T061 ← R5
- T062, T063 ← R6
- T064, T065 ← R7
- T066, T067 ← R8
- T068, T069, T070 ← R9
- T071, T072 ← R10
- T073 ← R11

## Aceptados sin tarea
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
