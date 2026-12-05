---
spec: 001-proyecto-base
status: approved   # draft | approved | blocked
constitution_version: 1.0.0
created: 2026-12-04
---

# Plan · 001 Proyecto base

> La constitución sigue en `draft`: este Constitution Check se hizo contra la versión 1.0.0 sin aprobar.

## Enfoque técnico
Andamiaje Electron 45.5 + electron-vite 6 (main, preload y renderer separados) con React 19 en el
renderer y el SQLite integrado de Node en el main (ADR 0005). La seguridad se concentra en tres
piezas probadas por separado: **la ventana** (webPreferences endurecidas, CSP, bloqueo de
navegación, ventanas y peticiones que no sean de la propia app, DevTools solo en desarrollo, fuses
en el empaquetado), **el registro de canales IPC** (cada canal declara su regla de acceso y su
esquema zod; sin regla, la app no arranca; la entrada inválida se rechaza con un error genérico y
se registra con `operation_id`) y **el arranque de datos** (respaldo en caliente → migraciones en
transacción con checksum → estado `ready` o `migration-failed`, que la pantalla provisional
muestra). Todo lo que la PoC del 2026-12-04 dio por hecho (SQLite integrado en Electron y en
Vitest, preload CommonJS con sandbox, e2e de Playwright sobre Electron con axe inyectado, NSIS
sin Build Tools, lint de SQL y de tokens) quedó comprobado antes de escribir este plan.

## Constitution Check
| Principio | Resultado | Justificación / ajuste | Cómo se verifica |
|---|---|---|---|
| P1 Ninguna implementación sin spec aprobada | ✅ | Spec 001 `approved`; commits `feat(001): T0xx …` | manual: `python .ai/bin/aidd.py drift` en `/review` |
| P2 Test primero | ✅ | Cada tarea de comportamiento empieza por su test (Vitest o e2e) | manual: orden de tareas en `/implement`; `/review` |
| P3 Dependencias verificadas y registradas | ✅ | Tabla completa en ADR 0004; versiones exactas; `minimumReleaseAge: 10080`; `allowBuilds` solo para `electron` | test: `test/repo/dependencies.test.ts` (cada dependencia de `package.json` está en ADR 0004 con la misma versión exacta, sin `^`/`~`) |
| P4 Secretos fuera del repositorio | ✅ | gitleaks en CI; `.gitignore` ya excluye `.env*`; sin certificados en el repo | test: job `secrets` de CI (CA13, con secreto de prueba en una rama desechable) |
| P5 Arquitectura con ADR | ✅ | ADR 0004 (dependencias) y 0005 (SQLite integrado, contradice el "p. ej." de la arquitectura) | manual: `/analyze` y `/review` |
| P6 Entrega solo con aprobación humana | ➖ | La 001 genera el instalador pero no lo entrega al cliente (fuera de alcance) | — |
| P7 Respaldo antes de cambiar la base | ✅ | `backup.ts` copia la base con fecha y versión antes de toda migración pendiente sobre una base existente | test: `src/main/db/migrator.test.ts` › "respalda antes de migrar y el respaldo se abre con los datos previos" |
| P8 Migraciones versionadas y compatibles | ✅ | `migrations/NNNN-*.sql`, tabla `schema_migrations` con checksum SHA-256; cada migración en su transacción; checksum distinto → `migration-failed` | test: `migrator.test.ts` › "aplica todo sobre base vacía", "aplica sobre la fixture de esquema 1", "rechaza migración editada" |
| P9 Autorización en el main, por rol | ✅ | `defineChannel` exige `access` (`'public'` o lista de roles); sin `access` el registro lanza error al arrancar. Sin sesiones aún: solo canales `public` | test: `src/main/ipc/registry.test.ts` › "rechaza canal sin regla de acceso"; "canal con roles sin sesión → rechazo" |
| P10 Entrada validada, consultas parametrizadas | ✅ | zod en el registro antes del handler; SQL solo con parámetros | lint: `no-restricted-syntax` sobre `prepare`/`exec` · test: `registry.test.ts` › "entrada inválida → error genérico" |
| P11 Electron endurecido | ✅ | `contextIsolation`, `sandbox`, `nodeIntegration: false`, `webSecurity`, preload CJS con lista cerrada, CSP estricta, navegación/ventanas/permisos denegados, fuses | test: `e2e/security.e2e.ts` › webPreferences, lista de canales, `require` ausente; `test/repo/electron-builder.test.ts` › fuses |
| P12 100 % offline | ✅ | CSP sin orígenes remotos; `session.webRequest` cancela todo lo que no sea `file:`/`devtools:` (o el servidor de desarrollo); fuentes empaquetadas; sin actualizador (`publish: null`) | test: `e2e/offline.e2e.ts` (cero peticiones externas; fuentes cargadas) |
| P13 Dinero en centavos enteros | ➖ | Sin importes en esta spec | — |
| P14 Existencias solo por movimientos | ➖ | Sin inventario en esta spec | — |
| P15 Auditoría | ➖ | Sin operaciones que muevan dinero o inventario (spec → Auditoría: No aplica) | — |
| P16 Logs locales sin datos sensibles | ✅ | Logger JSON por línea con `operation_id`, lista negra de claves, nivel `info` si `app.isPackaged` | test: `src/main/logging/logger.test.ts` › "redacta claves sensibles", "nivel info en release" |
| P17 Sin datos de tarjeta | ➖ | Sin cobros en esta spec | — |
| P18 Costo cero | ✅ | Todas las dependencias y herramientas son libres (ADR 0004); GitHub Actions gratis en repo público | manual: ADR 0004 en `/review` |
| P19 Vulnerabilidades y modelo de amenazas | ✅ | SCA (`pnpm audit --audit-level=high`, osv-scanner) y SAST (semgrep) en CI; modelo de amenazas abajo | test: jobs `sca` y `sast` de CI (CA13) |
| P20 Contrato entre renderer y main | ✅ | `src/shared/ipc/channels.ts` y `src/shared/schemas/*` son la única definición; preload y main los importan | lint: `tsc --noEmit` (`pnpm typecheck`) · test: `e2e/security.e2e.ts` › "lista de canales = `CHANNELS`" |
| P21 Accesibilidad y teclado | ✅ | Pantalla provisional según `design.md`: un `h1`, región viva, foco en "Cerrar Refaccionaria", `Esc` | test: `e2e/startup.e2e.ts` › axe (0 serias/críticas) en los 3 estados; `Esc` cierra en error |
| P22 La interfaz usa solo el sistema de diseño | ✅ | `tokens.css` generado a mano desde `system.md`; componentes usan `var(--…)` | lint: stylelint (`color-no-hex`, `color-named: never`, `declaration-property-value-allowed-list` solo `var(--…)`) |

Resultado: 16 ✅ · 6 ➖ · ninguna violación.

## Cambios por módulo
Todas las rutas son **nuevas** (el repo no tiene código).

| Módulo | Cambio | Riesgo |
|---|---|---|
| Raíz | `package.json` (nombre `refaccionaria-escritorio`, `productName` "Refaccionaria", versión 0.1.0, `engines.node` 24, scripts `dev`, `build`, `test`, `test:e2e`, `lint`, `typecheck`, `build:win`), `pnpm-workspace.yaml` (`minimumReleaseAge: 10080`, `allowBuilds`), `pnpm-lock.yaml`, `tsconfig*.json`, `electron.vite.config.ts` (preload en CJS `.cjs`), `eslint.config.js`, `.stylelintrc.json`, `vitest.config.ts`, `playwright.config.ts`, `.gitattributes` (`* text=auto eol=lf`) | medio: un preload ESM rompe el sandbox (detectado en la PoC) |
| `electron-builder.yml` (**protegido**, autorizado 2026-12-04) | NSIS x64, `oneClick: false`, `perMachine: false`, `deleteAppDataOnUninstall: false`, `publish: null`, `asar: true`, `electronFuses` (RunAsNode off, NODE_OPTIONS off, inspect off, solo asar, integridad de asar on, cookies cifradas on) | medio: un fuse mal puesto impide arrancar → e2e sobre `win-unpacked` |
| `.github/workflows/ci.yml` (**protegido**, autorizado 2026-12-04) | En `push` y `pull_request` sobre `windows-latest`: `install` (lockfile congelado) → `lint` → `typecheck` → `test` → `build` → `test:e2e` → `build:win` (sin firma); jobs `secrets` (gitleaks), `sast` (semgrep), `sca` (`pnpm audit`, osv-scanner). Acciones fijadas por SHA, `permissions: contents: read` | medio: tiempo > 15 min → caché de pnpm y de Electron |
| `src/main/index.ts` | Arranque: `requestSingleInstanceLock` (CA6) → logger → `startDatabase()` → `registerChannels()` → `createMainWindow()` | bajo |
| `src/main/window/create-main-window.ts` | 1366×768 mínimo útil, webPreferences endurecidas, `devTools: !app.isPackaged`, menú nulo en release, `will-navigate`/`will-redirect` → `preventDefault` + log, `setWindowOpenHandler` → `deny` + log, `setPermissionRequestHandler` → negar todo | alto (RS4) |
| `src/main/window/network-guard.ts` | `session.defaultSession.webRequest.onBeforeRequest`: permite `file:`, `devtools:` y, solo sin empaquetar, el origen de `ELECTRON_RENDERER_URL`; cancela el resto y registra `network.blocked` | alto (P12) |
| `src/main/ipc/registry.ts` | `defineChannel({ name, access, input, output, handler })`; `registerChannels(defs)` falla si falta `access` o el nombre no está en `CHANNELS`; por llamada: `operation_id` → regla de acceso → `input.safeParse` → handler → `{ ok: true, data }` o `{ ok: false, error: { code } }` sin detalles | alto (P9, P10) |
| `src/main/ipc/channels/app.ts` | `app:get-status` (public) → `AppStatus`; `app:quit` (public) → cierra | bajo |
| `src/main/db/connection.ts` | `openDatabase(dir)`: `<userData>/data/refaccionaria.sqlite`, `journal_mode=WAL`, `foreign_keys=ON` | bajo |
| `src/main/db/migrator.ts` | Lee migraciones empaquetadas (`import.meta.glob('/migrations/*.sql', { query: '?raw', eager: true })`), crea `schema_migrations(version, name, checksum, applied_at)`, valida checksums, respalda si hay pendientes y la base ya tenía esquema, aplica cada una con `BEGIN`/`COMMIT`/`ROLLBACK` | alto (P7, P8) |
| `src/main/db/backup.ts` | `backupDatabase(db, dir, schemaVersion)` → `<userData>/backups/refaccionaria-AAAAMMDD-HHmmss-esquema-N.sqlite` con `node:sqlite.backup` | medio |
| `src/main/db/startup.ts` | Orquesta conexión + migrador y devuelve `AppStatus` (`ready` + esquema, o `migration-failed` + carpeta de respaldos) | medio |
| `src/main/logging/logger.ts` | JSON por línea en `<userData>/logs/app.log`, rotación 5 × 5 MB, niveles, `operation_id`, redacción por lista negra (`password`, `salary`, `salario`, `phone`, `telefono`, `customer`, `token`…) | medio (P16) |
| `src/preload/index.ts` | `contextBridge.exposeInMainWorld('api', { getStatus, quit })`, cada una con `ipcRenderer.invoke` de su canal; nada más | alto (RS4.a) |
| `src/shared/ipc/channels.ts` | `CHANNELS = ['app:get-status', 'app:quit'] as const` y tipo `Api` | bajo |
| `src/shared/schemas/app-status.ts` | zod: `AppStatus = { version, schemaVersion, state: 'ready' \| 'migration-failed', backupDir? }`; `Empty = z.undefined()` | bajo |
| `src/shared/access/policy.ts` | Tipo `Access = 'public' \| readonly Role[]`, `Role = 'admin' \| 'empleado'` (la matriz completa de permisos llega con el objetivo 2) | bajo |
| `src/renderer/index.html` | `lang="es-MX"`, CSP `default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` | alto (RS4.b) |
| `src/renderer/styles/tokens.css`, `fonts.css`, `base.css` | Tokens de `system.md`; `@fontsource/atkinson-hyperlegible-next` 400/700 y `-mono` 400/600 (latino) | medio (P22) |
| `src/renderer/startup/startup-screen.tsx` y `components/{sheet,notice,button,monogram}.tsx` | Pantalla de `design.md`: estados preparando / lista / error; `Esc` y foco en error | bajo |
| `migrations/0001-inicial.sql` | `app_meta(key TEXT PRIMARY KEY, value TEXT NOT NULL)` | bajo |
| `build/icon.png` (256 px) y `scripts/build-icon.mjs` | Rasteriza el monograma SVG con Playwright (sin dependencia nueva); electron-builder genera el `.ico` | bajo |
| `test/fixtures/schema-1.sqlite` y `test/repo/*.test.ts` | Base de "versión anterior" para P8; tests de repositorio (ADR ↔ package.json, fuses) | bajo |
| `docs/design/system.md`, `system.html` | "Cambios a incorporar": `icon.ico` en la tabla de íconos | bajo |

## Contratos y datos
**Canales IPC** (fuente: `src/shared/ipc/channels.ts` + `src/shared/schemas`, P20):

| Canal | Acceso | Entrada | Salida | Errores |
|---|---|---|---|---|
| `app:get-status` | public | ninguna (`z.undefined()`) | `{ version: string, schemaVersion: number, state: 'ready' \| 'migration-failed', backupDir?: string }` | `INVALID_INPUT` |
| `app:quit` | public | ninguna | `void` | `INVALID_INPUT` |

Forma de respuesta común: `{ ok: true, data } | { ok: false, error: { code: 'INVALID_INPUT' \| 'FORBIDDEN' \| 'INTERNAL', operationId } }`.
Nunca incluye mensajes de excepción, rutas ni SQL. El preload expone solo `window.api.getStatus()` y
`window.api.quit()`.

**Datos:**
- Ubicación: `app.getPath('userData')` (`%APPDATA%/Refaccionaria`) → `data/refaccionaria.sqlite`, `backups/`, `logs/`.
- `schema_migrations(version INTEGER PRIMARY KEY, name TEXT NOT NULL, checksum TEXT NOT NULL, applied_at TEXT NOT NULL)` — la crea el migrador, no una migración.
- `migrations/0001-inicial.sql`: `app_meta`.
- Respaldo: solo si hay migraciones pendientes **y** la base ya tenía al menos una aplicada (una base recién creada no tiene datos que respaldar). Nombre `refaccionaria-<AAAAMMDD-HHmmss>-esquema-<N>.sqlite`. Ningún respaldo se borra en esta spec.
- Fallo: la migración se revierte (`ROLLBACK`), el estado es `migration-failed` con `backupDir`, y solo se registran los canales `app:*`.

**Pantallas** (según `design.md` aprobado): una ventana, una pantalla, tres estados.

| Estado | Rol/estructura | Foco | Anuncio |
|---|---|---|---|
| Preparando | `main` › `h1` + región `aria-busy="true"` | ninguno | — |
| Lista | `role="status"` "Base lista · esquema N" | ninguno | lector de pantalla lo lee al aparecer |
| Error | `role="alert"` + botón "Cerrar Refaccionaria" con `<kbd>Esc</kbd>` | botón al montar | lector lo lee al aparecer |

Objetivos medibles: axe 0 serias o críticas (WCAG 2.2 AA); foco visible de 3 px; botón ≥ 44 px de alto; texto a la vista sin desplazamiento a 1366×768 y 1920×1080.

Qué ve cada rol: no aplica (sin roles todavía).

## Estrategia de pruebas
| Nivel | Herramienta | Qué |
|---|---|---|
| Unitario / integración (Node) | Vitest 5 (`pnpm test`) | migrador (base vacía, fixture esquema 1, fallo a medio camino, checksum editado, respaldo), backup, registro IPC (sin `access`, nombre fuera de `CHANNELS`, entrada inválida, error genérico, roles sin sesión), logger (redacción, nivel, `operation_id`, rotación), tests de repositorio (ADR ↔ `package.json`, `electron-builder.yml`) |
| e2e | Playwright 1.65 `_electron` sobre la build (`pnpm test:e2e`) | arranque y estados, offline, seguridad de la ventana, una sola instancia, axe inyectado (`axe.source`), capturas a 1366×768 y 1920×1080 |
| e2e empaquetado | Playwright sobre `dist/win-unpacked/Refaccionaria.exe` | DevTools no abren, fuses no rompen el arranque |
| Lint | ESLint (SQL parametrizado, hooks de React), stylelint (solo tokens), `tsc --noEmit` | P10, P20, P22 |
| CI | GitHub Actions | todo lo anterior + gitleaks, semgrep, `pnpm audit`, osv-scanner |
| Manual | instalador en Windows 10 u 11 | instalar, abrir sin red, desinstalar y comprobar que `%APPDATA%/Refaccionaria` sigue ahí |

Para los e2e, la app acepta `REFACCIONARIA_USER_DATA` (solo si `!app.isPackaged` o en el job de e2e
empaquetado vía argumento `--user-data-dir` de Electron) para usar una carpeta temporal por test.

## Modelo de amenazas
Flujo: renderer (no confiable) → preload (lista cerrada) → IPC → registro (acceso + zod) → handler
→ SQLite local; renderer → red (bloqueada); instalador → PC del cliente.

| ID | Amenaza (STRIDE) | Categoría OWASP | Componente | Control | Test |
|---|---|---|---|---|---|
| TM1 | Elevation: XSS en el renderer usa Node o `ipcRenderer` directo | A05:2025 Configuración insegura | Ventana / preload | `contextIsolation`, `sandbox`, `nodeIntegration: false`, preload con 2 funciones | `e2e/security.e2e.ts` › "sin `require`/`process`; `window.api` tiene solo `getStatus` y `quit`" |
| TM2 | Tampering: el renderer navega a un sitio externo que hereda el puente | A05:2025 | Ventana | `will-navigate`/`will-redirect` bloqueados, `setWindowOpenHandler` deny | `e2e/security.e2e.ts` › "location.href externo y window.open se bloquean y se registran" |
| TM3 | Information disclosure: carga de script/fuente/imagen remota o exfiltración por `fetch` | A05:2025 | Renderer / sesión | CSP sin orígenes remotos ni `unsafe-eval`; `network-guard` cancela y registra | `e2e/offline.e2e.ts` y `e2e/security.e2e.ts` › "eval y fetch externos fallan" |
| TM4 | Tampering: datos malformados en un canal | A03:2025 Inyección | Registro IPC | zod antes del handler | `registry.test.ts` › "entrada inválida no ejecuta el handler" |
| TM5 | Information disclosure: el error devuelve rutas o SQL | A10:2025 Manejo de errores | Registro IPC | respuesta `{ code, operationId }`; detalle solo al log | `registry.test.ts` › "error de handler → INTERNAL sin mensaje" |
| TM6 | Elevation: canal nuevo sin control de acceso | A01:2025 Control de acceso roto | Registro IPC | `access` obligatorio; nombre ∈ `CHANNELS` | `registry.test.ts` › "registrar sin access lanza error" |
| TM7 | Elevation: DevTools o `--inspect`/`ELECTRON_RUN_AS_NODE` en la PC del cliente | A05:2025 | Empaquetado | `devTools: !app.isPackaged`; fuses RunAsNode, NODE_OPTIONS e inspect desactivados | `e2e/packaged.e2e.ts` › "Ctrl+Shift+I no abre DevTools"; `test/repo/electron-builder.test.ts` |
| TM8 | Tampering: modificar `app.asar` instalado | A08:2025 Integridad | Empaquetado | fuses `OnlyLoadAppFromAsar` y `EmbeddedAsarIntegrityValidation` | `test/repo/electron-builder.test.ts` |
| TM9 | Denial of service / pérdida de datos: migración fallida o editada | A08:2025 | Migrador | transacción por migración, checksum, respaldo previo | `migrator.test.ts` (fallo y checksum) |
| TM10 | Tampering: dos instancias escriben la base a la vez | A04:2025 Diseño inseguro | Arranque | `requestSingleInstanceLock` | `e2e/single-instance.e2e.ts` |
| TM11 | Information disclosure: secretos o datos sensibles en el log | A09:2025 Registro y monitoreo | Logger | lista negra de claves; nivel `info` en release | `logger.test.ts` |
| TM12 | Tampering: dependencia comprometida o secreto en el repo | A06:2025 Componentes vulnerables | CI | versiones exactas, `minimumReleaseAge`, `allowBuilds`, gitleaks, SCA | `dependencies.test.ts`; jobs `secrets` y `sca` |

Cobertura de los casos de abuso: CA7 → TM1, TM7 · CA8 → TM2, TM3 · CA9 → TM4, TM5 · CA10 → TM6 · CA13 → TM12.

## Trazabilidad
| Criterio de aceptación | Cambio(s) | Test(s) |
|---|---|---|
| CA1: arranque < 5 s con nombre, versión y estado | `src/main/index.ts`, `db/startup.ts`, `renderer/startup/*` | e2e `startup.e2e.ts` › "muestra Refaccionaria, versión 0.1.0 y 'Base lista · esquema 1' en < 5 s" (+ capturas 1366×768 y 1920×1080, K1); verificación manual: instalada en Windows 10 u 11 sin red |
| CA2: sin red y con la tipografía del sistema | `network-guard.ts`, CSP, `fonts.css` | e2e `offline.e2e.ts` › "0 peticiones fuera de `file:`" y "`document.fonts.check('16px \"Atkinson Hyperlegible Next\"')` y Mono = true" (K3) |
| CA3: base creada en la carpeta de datos con migraciones | `connection.ts`, `migrator.ts` | unit `migrator.test.ts` › "base vacía → todas aplicadas"; e2e `startup.e2e.ts` › "existe `<userData>/data/refaccionaria.sqlite` y no hay base junto al ejecutable" |
| CA4: respaldo antes de migrar, datos intactos | `backup.ts`, `migrator.ts` | unit `migrator.test.ts` › "fixture esquema 1 + migración pendiente → respaldo `…-esquema-1.sqlite` con los datos y datos intactos tras migrar" |
| CA5: fallo o migración editada → base intacta, mensaje, no opera | `migrator.ts`, `startup.ts`, `startup-screen.tsx` | unit `migrator.test.ts` › "fallo a medio camino → ROLLBACK", "checksum distinto → migration-failed"; e2e `startup.e2e.ts` › "estado de error con carpeta de respaldo, foco en Cerrar, Esc cierra" |
| CA6: una sola instancia | `index.ts` | e2e `single-instance.e2e.ts` › "segundo arranque sale y la primera ventana recibe foco" |
| CA7 (abuso): sin acceso al sistema; lista exacta | `create-main-window.ts`, `preload/index.ts`, `channels.ts` | e2e `security.e2e.ts` › webPreferences, `require` ausente, `Object.keys(window.api)` = `['getStatus','quit']`, canales registrados = `CHANNELS` (TM1) |
| CA8 (abuso): navegación, ventanas, recursos remotos, eval → bloqueados y en el log | `create-main-window.ts`, `network-guard.ts`, CSP | e2e `security.e2e.ts` › "href externo, window.open, `<script src=https://…>`, `fetch`, `eval` bloqueados; log con `navigation.blocked`/`network.blocked`" (TM2, TM3) |
| CA9 (abuso): entrada inválida → rechazo genérico, log con operation_id | `registry.ts` | unit `registry.test.ts` › "entrada inválida → INVALID_INPUT sin detalles, handler no llamado, log con operation_id" (TM4, TM5) |
| CA10: canal sin regla de acceso → falla | `registry.ts` | unit `registry.test.ts` › "registrar canal sin access lanza 'canal app:x sin regla de acceso'" (TM6) |
| CA11: sin DevTools en release; desinstalar conserva datos | `create-main-window.ts`, `electron-builder.yml` | e2e `packaged.e2e.ts` › "Ctrl+Shift+I y F12 no abren DevTools"; unit `electron-builder.test.ts` › "`deleteAppDataOnUninstall: false`, fuses"; verificación manual: desinstalar en Windows y comprobar `%APPDATA%/Refaccionaria` |
| CA12: comandos de desarrollo e instalador | `package.json`, configs | CI job `build` (install, lint, typecheck, test, build:win en limpio); verificación manual: `pnpm dev` abre la ventana |
| CA13: verificación automática en rojo ante fallos | `.github/workflows/ci.yml` | CI en verde en `main`; verificación manual: rama desechable con secreto de prueba (gitleaks rojo) y con dependencia vulnerable fijada (`sca` rojo), luego borrada |
| TM9 | `migrator.ts` | `migrator.test.ts` › "fallo a medio camino → ROLLBACK", "checksum distinto → migration-failed" |
| TM10 | `index.ts` | `single-instance.e2e.ts` |
| TM7, TM8 | `electron-builder.yml` | `electron-builder.test.ts`, `packaged.e2e.ts` |
| TM11 | `logger.ts` | `logger.test.ts` |
| TM12 | `package.json`, `pnpm-workspace.yaml`, CI | `dependencies.test.ts`, jobs `secrets`/`sca` |
| RNF: arranque < 5 s | — | `startup.e2e.ts` (tiempo desde `launch` hasta "Base lista") |
| RNF: WCAG 2.2 AA | renderer | `startup.e2e.ts` › axe en 3 estados (K4) |
| RNF: sin red en tiempo de ejecución | — | `offline.e2e.ts` |
| RNF: dependencias verificadas | ADR 0004 | `dependencies.test.ts` |
| RNF: log sin datos sensibles, `info` en release | `logger.ts` | `logger.test.ts` |
| RNF: CI < 15 min | `ci.yml` | verificación manual: duración del run en GitHub |
| K2: 0 estilos literales | `renderer/styles` | lint: stylelint |

## Observabilidad
La spec no toca datos sensibles, autenticación ni permisos; se crea la infraestructura de log que
usarán las siguientes.
- Logs nuevos (todos con `timestamp`, `level`, `operation_id` cuando hay llamada IPC):
  - `app.start` → info → `version`, `packaged`
  - `db.backup.created` → info → `schemaVersion`, nombre del archivo (sin ruta completa del usuario)
  - `db.migration.applied` → info → `version`, `name`
  - `db.migration.failed` → error → `version`, `reason` (`checksum` · `sql`)
  - `ipc.rejected` → warn → `channel`, `code`
  - `navigation.blocked` / `window.blocked` / `network.blocked` → warn → esquema y host (sin query string)
- Eventos de auditoría: ninguno (spec → Auditoría: No aplica).
- Métricas y alertas: no aplica (sin servidor).
- Verificación tras instalar: abrir `%APPDATA%/Refaccionaria/logs/app.log` y ver `app.start` y `db.migration.applied`.

## Rollout
- Feature flag: no aplica (no hay flujo existente ni usuarios).
- Orden: es la primera versión; no se entrega al cliente en esta spec.
- Compatibilidad: no hay versión instalada previa; la fixture `schema-1.sqlite` simula la siguiente actualización.
- Rollback: reinstalar la versión anterior y restaurar el respaldo automático (`docs/deployment.md`); en esta spec, borrar la carpeta de datos de prueba.
- Métricas a vigilar: CI en verde y duración < 15 min.

## Decisiones (→ ADR si son arquitectónicas)
- **SQLite integrado de Node (`node:sqlite`)** frente a better-sqlite3: sin módulo nativo ni Build Tools; respaldo nativo. → ADR 0005 (decisión del usuario, 2026-12-04). Comprobado con una prueba de concepto el 2026-12-04.
- **SQL directo en repositorios, sin query builder**, con regla de ESLint contra plantillas y concatenación. → ADR 0005 (decisión del usuario, 2026-12-04). Regla comprobada con una prueba de concepto el 2026-12-04.
- **Dependencias y versiones exactas** del andamiaje. → ADR 0004. Verificación P3 completa; comprobadas con una prueba de concepto el 2026-12-04.
- **TypeScript 6.0.3** (no 7): límite de `typescript-eslint`. → ADR 0004.
- **Preload en CommonJS (`index.cjs`)**: con `sandbox: true` Electron no carga un preload ESM (la PoC lo generó `.mjs` por defecto). Comprobado el 2026-12-04.
- **axe-core inyectado** en lugar de `@axe-core/playwright` (no funciona en Electron: `Target.createTarget`). Comprobado el 2026-12-04. → ADR 0004.
- **Migraciones dentro del bundle del main** (`import.meta.glob … ?raw`) en lugar de `extraResources`: no hay archivos sueltos que editar en la PC del cliente, y el checksum se calcula igual.
- **Respaldo solo si la base ya tenía esquema**: una base recién creada no tiene datos; P7 se cumple para toda base existente.
- **Error IPC con código fijo** (`INVALID_INPUT`, `FORBIDDEN`, `INTERNAL`) y `operationId` para cruzar con el log.
- **CI en `windows-latest`** para todos los jobs que construyen o prueban la app (mismo SO que el cliente); `secrets`, `sast` y `sca` en `ubuntu-latest` (más rápido).
- **Archivos protegidos** `.github/workflows/ci.yml` y `electron-builder.yml`: autorizados (decisión del usuario, 2026-12-04); cada uno con su tarea visible.
- **Ícono** rasterizado con Playwright desde el SVG del monograma (sin dependencia nueva); electron-builder genera el `.ico`.
- **Nombre del repo** corregido en ADR 0003 a `refaccionaria-desktop` (decisión del usuario, 2026-12-04).
- **Tamaño de la spec**: se mantiene junta con 13 criterios (decisión del usuario, 2026-12-04, registrada en la spec).
- Línea base de dependencias: no aplica (no había `package.json`); el primer `pnpm audit` corre en la tarea que crea el `package.json`.
- RS4.a, RS4.b y RS4.c: mitigadas en esta spec (CA7, CA8, CA11). RS1.a, RS1.b y RD4.a: pendientes → objetivo 5 y spec propia (fuera de alcance de la spec).

## Impacto en arquitectura
Al implementar (T090):
- `docs/architecture.md` → **Módulos** (rutas reales), **Datos** (`node:sqlite`, sin query builder, ubicación de `data/`, `backups/`, `logs/`, `schema_migrations`), **Contrato entre capas** (`src/shared/ipc/channels.ts`, comando `pnpm typecheck`), **Deuda técnica** (tabla de auditoría de la plantilla rellenada: webPreferences, actualizador, DevTools, telemetría).
- `AGENTS.md` → bloque **Comandos** con los reales (quitar `TODO(init)`), mapa del repositorio.
- `.ai/project.yaml` → `stack.database`, `security.tools.*.status: en-uso`, `verification`.
- `docs/security.md` → RS4.a/b/c `mitigada`; `docs/observability.md` → log local `en uso`.
- `docs/design/system.md` → `icon.ico` en Íconos.

## Riesgos y mitigaciones
- **`node:sqlite` cambia en una versión futura de Electron** → los tests de migrador y backup fallan al subir Electron; la subida requiere ADR (ADR 0005).
- **e2e inestables en CI de Windows** (ventana, foco) → `userData` temporal por test, sin `waitForTimeout` salvo para comprobar que algo *no* ocurre, reintento 1 solo en CI.
- **Un fuse impide arrancar la app empaquetada** → `packaged.e2e.ts` corre sobre `win-unpacked` en CI antes de dar el build por bueno.
- **Tiempo de CI > 15 min** (descarga de Electron y build NSIS) → caché de pnpm store y de `electron`/`electron-builder`; jobs de seguridad en paralelo.
- **SmartScreen** al probar el instalador sin firma → esperado (RD4, objetivo 5).
- **Vulnerabilidad alta en una transitiva** detectada por `pnpm audit` → se resuelve con override de versión o excepción en `docs/security.md` antes de cerrar la spec (P19).
