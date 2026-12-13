---
spec: 001-proyecto-base
plan: plan.md
status: approved
---

# Tareas · 001 Proyecto base

Formato:
`- [ ] T### [P] <verbo + qué> — <archivos> — hecho cuando: <criterio> — cubre: CA# — depende: T###`
- T001–T089: trabajo. T090–T099: reservadas.
- `[P]` = paralelizable con las demás `[P]` de su grupo una vez cumplidas sus dependencias (no
  comparte archivos con otra tarea abierta).
- Lo generado por un comando cuenta como un archivo: `android/ (generado por npx cap add android)`.
- `[-]` = obsoleta (`— obsoleta: <motivo> (AAAA-MM-DD)`): no cuenta como abierta ni como hecha.
- Bajo una tarea: `  - nota: …`, `  - bloqueo: AAAA-MM-DD — <qué falta> — <skill a ejecutar>`.
- La comprobación a mano va en la tarea que construye la pieza:
  `hecho cuando: T010 pasa · verificación manual: <qué, dónde, contra qué>`.

## Constitution Check
Revisión del desglose contra [plan.md](plan.md) → Constitution Check (constitución 1.0.0, en `draft`).

| Principio | Resultado | Cómo lo respetan las tareas |
|---|---|---|
| P1 Spec aprobada | ✅ | Todas las tareas salen del plan aprobado; commits `feat(001): T0xx …` |
| P2 Test primero | ✅ | Fase Tests (T010–T020) antes de Implementación; cada tarea de implementación `depende:` de su test |
| P3 Dependencias verificadas | ✅ | T002 instala solo lo de ADR 0004 con versión exacta; T010 lo comprueba |
| P4 Secretos fuera | ✅ | T047 añade gitleaks; ninguna tarea crea credenciales |
| P5 ADR | ✅ | ADR 0004 y 0005 aceptados antes de T002 |
| P6 Entrega con aprobación | ✅ | T096 exige aprobación; la 001 no entrega al cliente |
| P7 Respaldo antes de migrar | ✅ | T013 (test) antes de T032/T033 |
| P8 Migraciones versionadas | ✅ | T013 con fixture de esquema 1 antes de T033 |
| P9 Autorización por canal | ✅ | T014 antes de T035 |
| P10 Entrada validada, SQL parametrizado | ✅ | T006 crea la regla; T011 la prueba; T014 prueba zod |
| P11 Electron endurecido | ✅ | T018/T020 antes de T037/T038/T040/T046 |
| P12 Offline | ✅ | T017 antes de T038/T042 |
| P13 Centavos | ➖ | Sin importes |
| P14 Existencias por movimientos | ➖ | Sin inventario |
| P15 Auditoría | ➖ | Sin operaciones auditables |
| P16 Logs sin datos sensibles | ✅ | T012 antes de T031 |
| P17 Sin datos de tarjeta | ➖ | Sin cobros |
| P18 Costo cero | ✅ | Ninguna tarea añade servicios de pago |
| P19 Vulnerabilidades | ✅ | T002 corre `pnpm audit`; T047 añade SAST y SCA |
| P20 Contrato renderer ↔ main | ✅ | T030 crea el contrato antes de main, preload y renderer |
| P21 Accesibilidad y teclado | ✅ | T016 (axe, `Esc`) antes de T044 |
| P22 Solo tokens | ✅ | T001 incorpora el cambio al sistema primero; T006/T011 el lint; T042 los tokens |

Rutas protegidas (`shared/agent-security.md` §4): `electron-builder.yml` (T046) y
`.github/workflows/ci.yml` (T047) autorizadas por el usuario el 2026-12-04; `AGENTS.md` (T050)
autorizada por el usuario el 2026-12-04.

## Preparación
- [x] T001 Incorporar `icon.ico` (16, 32, 48 y 256 px desde el monograma provisional) a la tabla de Íconos y su fila en Decisiones — `docs/design/system.md`, `docs/design/system.html` — hecho cuando: la tabla lista `icon.ico` como "en esta spec (001)" y `system.html#compartir` lo muestra; `python .ai/bin/aidd.py validate` sin errores
- [x] T002 Crear el proyecto pnpm con las versiones exactas de ADR 0004, `minimumReleaseAge: 10080` y `allowBuilds` (`electron: true`, `electron-winstaller: false`); scripts `dev`, `build`, `test`, `test:e2e`, `lint`, `typecheck`, `build:win` — `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml (generado por pnpm install)` — hecho cuando: `pnpm install --frozen-lockfile` termina sin builds ignorados inesperados y `pnpm audit --audit-level=high` sin hallazgos (si los hay: bloqueo → `/plan 001 --fix`) — cubre: CA12
  - nota: todas las dependencias en devDependencies: electron-vite las empaqueta en out/ y el asar no lleva node_modules. pnpm audit: 21 altas en tar (dev) → excepción EX1 en docs/security.md (archivo extra, decisión del usuario 2026-12-04) y tarea T008
- [x] T003 [P] Normalizar finales de línea e ignorar artefactos de prueba (`test-results/`, `playwright-report/`, `coverage/`) — `.gitattributes`, `.gitignore` — hecho cuando: `git add --renormalize .` no deja avisos LF/CRLF
- [x] T004 [P] Configurar TypeScript para main/preload (Node) y renderer (DOM) con `strict` — `tsconfig.json`, `tsconfig.node.json`, `tsconfig.web.json` — hecho cuando: `pnpm typecheck` termina sin errores — cubre: CA12 — depende: T002
  - nota: sin fuentes todavía, tsc da TS18003 (sin entradas); configuración comprobada con un archivo temporal en src/shared. Sin baseUrl (obsoleto en TS 6): paths relativos './src/shared/*'
- [x] T005 Configurar electron-vite (preload CJS `index.cjs`, alias `@shared`, `import.meta.glob` de `/migrations`) y Vitest (entorno node, `passWithNoTests`) — `electron.vite.config.ts`, `vitest.config.ts` — hecho cuando: `pnpm test` termina en verde sin tests — cubre: CA12 — depende: T004
  - nota: pnpm test sale con 0 sin tests; tsconfig.node ya pasa (incluye *.config.ts); tsconfig.web pasará desde T030
- [x] T006 [P] Configurar ESLint (typescript-eslint, react-hooks, `no-restricted-syntax` contra plantillas y concatenación en `prepare`/`exec`) y stylelint (`color-no-hex`, `color-named: never`, `declaration-property-value-allowed-list` solo `var(--…)`) — `eslint.config.js`, `.stylelintrc.json` — hecho cuando: `pnpm lint` termina sin errores sobre el repo — cubre: CA12 — depende: T002
  - nota: stylelint: tokens.css es el único archivo con valores literales (override); el resto solo var(--…). ESLint añade no-eval/no-implied-eval/no-new-func (TM3)
- [x] T007 Configurar Playwright para Electron y el lanzador de pruebas (build previa, `userData` temporal por test, `axe.source` inyectado, reintento 1 solo en CI) — `playwright.config.ts`, `e2e/helpers/launch.ts` — hecho cuando: `pnpm test:e2e` se ejecuta y reporta 0 tests — depende: T005
  - nota: verificado con 'playwright test --pass-with-no-tests' (exit 0); 'pnpm test:e2e' compila antes y fallará hasta que existan las fuentes de main/renderer. `readLog` se añadió después (T016–T020) y en la reconstrucción va desde aquí
- [x] T008 Forzar con `overrides` de pnpm la transitiva vulnerable `tar` → 8.0.2 (≥ 7 días desde 2026-12-05) y cerrar la excepción EX1 — `pnpm-workspace.yaml`, `pnpm-lock.yaml (generado por pnpm install)`, `docs/security.md` — hecho cuando: `pnpm audit --audit-level=high` sin hallazgos, `pnpm build:win` sigue generando el instalador con tar 8 y EX1 marcada como cerrada — depende: T002, T046
  - nota: añadida durante /implement: `pnpm audit` en T002 halló 21 altas en `tar` (transitiva de electron-builder) cuya corrección es una versión mayor; excepción temporal EX1 (decisión del usuario, 2026-12-04). En el primer intento también salía `cross-spawn` (crítica); en la reconstrucción del 2026-12-07 pnpm ya la resolvió a 7.1.2 dentro de su rango
  - nota: override en `pnpm-workspace.yaml` (pnpm 12 lee ahí los overrides; no en package.json). tar 8.0.2: licencia BlueOak-1.0.0, publicada 2026-11-28, sin scripts. `pnpm audit --audit-level=high`: 0 hallazgos (quedan 1 baja y 3 moderadas). `pnpm build:win` genera el instalador con tar 8 y los e2e empaquetados pasan. EX1 cerrada

## Tests (antes de implementar)
- [x] T010 [P] Test: cada dependencia de `package.json` está en ADR 0004 con la misma versión exacta y sin `^`/`~`; `pnpm-workspace.yaml` tiene `minimumReleaseAge: 10080` — `test/repo/dependencies.test.ts` — hecho cuando: pasa con T002 y falla al cambiar una versión a `^` — cubre: TM12 — depende: T005
  - nota: pasa desde el inicio (T002 ya hecha); comprobado rompiendo: zod a ^4.6.7 → 2 fallos (versión exacta y ADR), restaurado
- [x] T011 [P] Test de las reglas de lint: ESLint rechaza SQL con plantilla con expresión y con concatenación; stylelint rechaza `#fff`, `red` y `4px` y acepta `var(--space-1)` — `test/repo/lint-rules.test.ts` — hecho cuando: pasa contra la configuración de T006 y falla si se quita la regla — depende: T006
  - nota: comprobado rompiendo: sin no-restricted-syntax y sin color-no-hex/allowed-list → 4 casos fallan; configuración restaurada
- [x] T012 [P] Test del logger: JSON por línea, `operation_id`, redacción de `password`/`salario`/`telefono`/`token` y anidados, nivel `info` cuando está empaquetado, rotación a 5 × 5 MB — `src/main/logging/logger.test.ts` — hecho cuando: falla porque `logger.ts` no existe — cubre: CA9, TM11 — depende: T005
  - nota: falla por 'sin implementar' (esqueleto de logger.ts creado en la tarea, como pide /implement)
- [x] T013 [P] Tests de datos: base vacía → todas las migraciones y `schema_migrations` con checksum; fixture de esquema 1 + migración pendiente → respaldo `refaccionaria-<fecha>-esquema-1.sqlite` que abre con los datos y datos intactos; migración que falla a medio camino → `ROLLBACK` y base idéntica; checksum distinto → `migration-failed` sin tocar la base; base nueva sin esquema → sin respaldo; `startup` devuelve `ready`/`migration-failed` con `backupDir` — `src/main/db/migrator.test.ts`, `src/main/db/backup.test.ts`, `test/fixtures/schema-1.sqlite` — hecho cuando: fallan porque los módulos no existen — cubre: CA3, CA4, CA5, TM9 — depende: T005
  - nota: 12 de 13 fallaban por 'sin implementar' (esqueletos de backup.ts, migrator.ts y startup.ts). El fixture fija el contenido exacto de 0001 (checksum db27b9be…); un test vigila que coincidan. La limpieza cierra las bases abiertas antes de borrar (Windows no borra archivos abiertos)
  - nota: 2026-12-09 — el primer run de CI falló porque `.gitignore` excluía `*.sqlite` y el fixture nunca se había commiteado (en local existía). Se añade la excepción `!test/fixtures/*.sqlite` y el fixture
- [x] T014 [P] Tests del registro IPC: canal sin `access` → error "canal <nombre> sin regla de acceso"; nombre fuera de `CHANNELS` → error; entrada inválida → `{ ok: false, error: { code: 'INVALID_INPUT', operationId } }` sin mensaje y sin llamar al handler; excepción del handler → `INTERNAL` sin detalles; canal con roles sin sesión → `FORBIDDEN`; cada rechazo escribe `ipc.rejected` con `operation_id` — `src/main/ipc/registry.test.ts` — hecho cuando: falla porque `registry.ts` no existe — cubre: CA9, CA10, TM4, TM5, TM6 — depende: T005
  - nota: 9/9 fallaban por 'sin implementar' (esqueleto de registry.ts); el caso de los canales de la app importa `./channels/app` y `@shared/ipc/channels` de forma dinámica (T030/T036)
- [x] T015 [P] Test de la configuración del instalador: NSIS x64, `oneClick: false`, `perMachine: false`, `deleteAppDataOnUninstall: false`, `publish: null`, `asar: true` y fuses (RunAsNode, NODE_OPTIONS e inspect desactivados; OnlyLoadAppFromAsar y EmbeddedAsarIntegrityValidation activados) — `test/repo/electron-builder.test.ts` — hecho cuando: falla porque `electron-builder.yml` no existe — cubre: CA11, TM7, TM8 — depende: T005
  - nota: 13/13 fallaban con 'falta electron-builder.yml'; se lee como texto (sin parser YAML: no hay dependencia aprobada y una transitiva no se puede importar). La expresión de cada clave usa `String.raw` (con una plantilla normal `\s` se volvía `s`)
- [x] T016 [P] e2e de arranque: "Refaccionaria", "Versión 0.1.0" y "Base lista · esquema 1" en < 5 s desde `launch`; base en `<userData>/data/refaccionaria.sqlite` y ninguna junto al ejecutable; con `schema_migrations` alterado en `userData` → alerta "No se pudo actualizar la información" con la carpeta de respaldos, foco en "Cerrar Refaccionaria" y `Esc` cierra; axe 0 serias o críticas en los 3 estados; todo a la vista sin desplazamiento a 1366×768 y 1920×1080 (capturas adjuntas) — `e2e/startup.e2e.ts` — hecho cuando: falla porque la app no existe — cubre: CA1, CA3, CA5 — depende: T007
  - nota: fallaban los 3 por 'Process failed to launch' (sin app). El estado 'preparando' se fuerza quitando el handler de app:get-status desde el test (sin ganchos de prueba en el código de producción)
- [x] T017 [P] e2e offline: 0 peticiones fuera de `file:` durante el arranque; `document.fonts.check` true para Atkinson Hyperlegible Next y Mono — `e2e/offline.e2e.ts` — hecho cuando: falla porque la app no existe — cubre: CA2, TM3 — depende: T007
  - nota: fallaba por 'Process failed to launch'. Fuentes: se comprueba `document.fonts` con status 'loaded' (check() da true con familias desconocidas)
- [x] T018 [P] e2e de seguridad de la ventana: webPreferences (`contextIsolation`, `sandbox`, sin `nodeIntegration`, `webSecurity`); `require`/`process` ausentes; `Object.keys(window.api)` = `['getStatus','quit']` y canales registrados = `CHANNELS`; `location.href` externo, `window.open`, `<script src="https://…">`, `fetch('https://…')` y `eval` bloqueados, la ventana sigue en la app y el log tiene `navigation.blocked`/`window.blocked`/`network.blocked` — `e2e/security.e2e.ts` — hecho cuando: falla porque la app no existe — cubre: CA7, CA8, TM1, TM2, TM3 — depende: T007
  - nota: 6/6 fallaban por 'Process failed to launch'. La lista de canales del main se lee de `ipcMain._invokeHandlers` (interno de Electron). El guardián de red se prueba con una ventana oculta creada desde el main, porque la CSP corta antes las peticiones del renderer
- [x] T019 [P] e2e de una sola instancia: el segundo arranque termina sin ventana y la primera recibe el foco — `e2e/single-instance.e2e.ts` — hecho cuando: falla porque la app no existe — cubre: CA6, TM10 — depende: T007
  - nota: fallaba por 'Process failed to launch'. El segundo arranque se lanza con spawn (Playwright no puede lanzar un proceso que sale enseguida)
- [x] T020 [P] e2e de la app empaquetada (`dist/win-unpacked/Refaccionaria.exe`): arranca con los fuses; `Ctrl+Shift+I` y `F12` no abren DevTools; sin menú de aplicación — `e2e/packaged.e2e.ts` — hecho cuando: falla porque no hay build empaquetada — cubre: CA11, TM7 — depende: T007
  - nota: 3/3 se saltaban sin `dist/win-unpacked`. Desvío del texto de la tarea: con el fuse de inspect desactivado Playwright no puede controlar la app empaquetada, así que se prueba como caja negra (log `window.created` con devTools:false y menu:false, `--inspect` sin puerto abierto, ELECTRON_RUN_AS_NODE sin efecto). Las teclas Ctrl+Shift+I y F12 pasan a la verificación manual de T046

## Implementación
- [x] T030 Crear el contrato compartido: `CHANNELS = ['app:get-status','app:quit']`, tipo `Api`, esquema zod `AppStatus` y `Empty`, tipos `Access` y `Role` — `src/shared/ipc/channels.ts`, `src/shared/schemas/app-status.ts`, `src/shared/access/policy.ts` — hecho cuando: `pnpm typecheck` pasa — cubre: CA7, CA10 — depende: T005
  - nota: `pnpm typecheck` limpio. Respuesta IPC (`IpcResult`) y `Session` también en el contrato compartido, como pide P20
- [x] T031 [P] Implementar el logger JSON con rotación, niveles, `operation_id` y lista negra — `src/main/logging/logger.ts` — hecho cuando: T012 pasa — cubre: CA9 — depende: T012
  - nota: comprobado rompiendo: lista de claves sensibles vacía → falla el caso de redacción (TM11); restaurado. Lista ampliada con `email`/`correo`/`cliente`/`celular` (datos de clientes, docs/observability.md)
- [x] T032 [P] Implementar la conexión (WAL, `foreign_keys`) y el respaldo con `node:sqlite.backup` y nombre con fecha y esquema — `src/main/db/connection.ts`, `src/main/db/backup.ts` — hecho cuando: los tests de `backup.test.ts` de T013 pasan — cubre: CA3, CA4 — depende: T013
  - nota: corregido el helper `open()` de los tests de datos (pasaba `options: undefined` y node:sqlite exige objeto); sin cambiar aserciones. `busy_timeout` 5 s añadido a la conexión
- [x] T033 Implementar el migrador (checksum SHA-256, respaldo si hay pendientes sobre base con esquema, transacción por migración) y la migración inicial `app_meta` — `src/main/db/migrator.ts`, `migrations/0001-inicial.sql` — hecho cuando: `migrator.test.ts` de T013 pasa salvo los casos de `startup` — cubre: CA3, CA4, CA5 — depende: T031, T032
  - nota: comprobado rompiendo (TM9): sin comparar checksum → +1 fallo; COMMIT en vez de ROLLBACK → +1; sin respaldo → +2; sin validar nombres → +1. Restaurado. El checksum normaliza CRLF→LF; una migración pendiente con versión menor que la aplicada también se rechaza
- [x] T034 Implementar el arranque de datos que devuelve `AppStatus` (`ready` + esquema o `migration-failed` + `backupDir`) y registra `db.*` — `src/main/db/startup.ts` — hecho cuando: T013 pasa completo — cubre: CA1, CA5 — depende: T030, T033
  - nota: si la migración falla sin haber respaldado (checksum editado), el arranque hace el respaldo antes de mostrar el error, para que la promesa de la pantalla («Hay un respaldo en…») sea cierta. Un error al abrir la base también termina en `migration-failed`
- [x] T035 Implementar el registro IPC (`defineChannel`, `registerChannels`, acceso → zod → handler, respuestas con código fijo) — `src/main/ipc/registry.ts` — hecho cuando: T014 pasa — cubre: CA9, CA10 — depende: T014, T030, T031
  - nota: comprobado rompiendo cada control (TM4, TM5, TM6, P9): sin regla de acceso, sin control de rol, sin zod y con el mensaje del error en la respuesta → cada uno +1 fallo; restaurado (repetido tras la reconstrucción: sin zod y sin rol → +1). Tipos `Access`/`Session`/`IpcResult` importados de src/shared (P20); el log de `ipc.failed` guarda solo el nombre del error, no su mensaje
- [x] T036 Implementar los canales `app:get-status` (public) y `app:quit` (public) — `src/main/ipc/channels/app.ts` — hecho cuando: `pnpm typecheck` pasa y el test de T014 "canales de la app declaran access" pasa — cubre: CA1, CA5 — depende: T034, T035
  - nota: los handlers reciben el estado y la salida con `configureAppChannels` (los llama src/main/index.ts en T039); la salida del handler se valida con el esquema `AppStatus`
- [x] T037 [P] Implementar la ventana endurecida: webPreferences, `devTools: !app.isPackaged`, menú nulo en release, `will-navigate`/`will-redirect` y `setWindowOpenHandler` bloqueados y registrados, permisos negados — `src/main/window/create-main-window.ts` — hecho cuando: los casos de webPreferences, navegación y ventanas de T018 pasan (con T039–T044) — cubre: CA7, CA8, CA11 — depende: T018, T031
  - nota: comprobado rompiendo (TM1, TM2): sandbox:false, sin preventDefault en navegación y setWindowOpenHandler 'allow' → cada uno hace fallar su e2e; restaurado. `backgroundColor` de la ventana repite `--color-bg` como literal: el main no puede leer variables CSS (evita el parpadeo blanco). Registra `window.created` con devTools/menu para el e2e empaquetado
- [x] T038 [P] Implementar el guardián de red: solo `file:`, `devtools:` y, sin empaquetar, el origen del servidor de desarrollo; cancela y registra `network.blocked` sin query string — `src/main/window/network-guard.ts` — hecho cuando: T017 y los casos de red de T018 pasan (con T039–T044) — cubre: CA2, CA8 — depende: T017, T018, T031
  - nota: comprobado rompiendo (TM3): guardián que deja pasar todo → falla el e2e del guardián; restaurado
- [x] T039 Cablear el proceso main: `requestSingleInstanceLock` y foco a la ventana existente, `userData` de prueba solo sin empaquetar, logger → datos → canales → guardián → ventana; con `migration-failed` solo canales `app:*` — `src/main/index.ts` — hecho cuando: T019 pasa (con T040–T044) — cubre: CA1, CA6 — depende: T019, T036, T037, T038
  - nota: comprobado rompiendo (TM10): sin `requestSingleInstanceLock` → falla single-instance; restaurado. La carpeta de datos de prueba (`REFACCIONARIA_USER_DATA`) se ignora si la app está empaquetada
- [x] T040 Implementar el preload con `contextBridge` exponiendo solo `getStatus` y `quit` — `src/preload/index.ts` — hecho cuando: el caso `Object.keys(window.api)` de T018 pasa (con T041–T044) — cubre: CA7 — depende: T018, T030
  - nota: comprobado rompiendo (TM1): una función extra en el puente → falla el e2e de la lista cerrada; restaurado
- [x] T041 Crear el documento del renderer con `lang="es-MX"`, CSP estricta del plan y el punto de entrada de React — `src/renderer/index.html`, `src/renderer/main.tsx` — hecho cuando: `pnpm build` genera `out/renderer/index.html` con la CSP exacta del plan — cubre: CA2, CA8 — depende: T005, T040
  - nota: comprobado rompiendo (TM3): `'unsafe-eval'` en la CSP → falla el e2e de la CSP; restaurado. `pnpm build` genera `out/renderer/index.html` con la CSP del plan
- [x] T042 [P] Crear los tokens de `docs/design/system.md`, las fuentes autoalojadas (Next 400/700, Mono 400/600, latino) y los estilos base — `src/renderer/styles/tokens.css`, `src/renderer/styles/fonts.css`, `src/renderer/styles/base.css` — hecho cuando: `pnpm lint` (stylelint) pasa y los valores coinciden con `system.md` — cubre: CA2 — depende: T001, T006
  - nota: stylelint limpio sin relajar reglas (se usaron propiedades individuales: margin-top, padding-inline, border-width/style/color). Estilos de componentes en base.css porque T043 solo crea .tsx. Tokens nuevos ya descritos en system.md: `--border-width-rule` (2 px) y `--focus-width` (3 px)
- [x] T043 [P] Crear los componentes del sistema usados por la pantalla: hoja sin remate dentado, aviso (informativo `aria-busy`, éxito `status`, error `alert`) y botón primario con `<kbd>` — `src/renderer/components/sheet.tsx`, `src/renderer/components/notice.tsx`, `src/renderer/components/button.tsx` — hecho cuando: `pnpm lint` y `pnpm typecheck` pasan — cubre: CA1, CA5 — depende: T042
  - nota: Notice: informativo y éxito son `role=status` (informativo con aria-busy), error es `role=alert`
- [x] T044 Crear la pantalla provisional (preparando, lista, error con foco y `Esc`) y el monograma SVG `aria-hidden` — `src/renderer/startup/startup-screen.tsx`, `src/renderer/components/monogram.tsx` — hecho cuando: T016, T017, T018 y T019 pasan · verificación manual: capturas de T016 a 1366×768 y 1920×1080 contra `docs/specs/001-proyecto-base/design.md` (Pantallas) y `docs/design/system.html` — cubre: CA1, CA2, CA5 — depende: T016, T039, T041, T043
  - nota: e2e: 11/11 en verde dos veces seguidas. Ajustes de mecánica de test, sin quitar aserciones: navegación bloqueada leída desde el main (Playwright espera una navegación que nunca termina); canales internos de Electron 45 en MAYÚSCULAS excluidos de la comparación; `Esc` cierra la app antes de soltar la tecla
  - nota: verificación manual OK 2026-12-04 (usuario): capturas a 1366×768 y 1920×1080 de los tres estados contra design.md; el código reconstruido es idéntico
- [x] T045 [P] Generar el ícono de la app rasterizando el monograma con Playwright — `scripts/build-icon.mjs`, `build/icon.png` — hecho cuando: `build/icon.png` es 256×256 y legible a 16 y 32 px — cubre: CA12 — depende: T001, T007
  - nota: se rasteriza con Electron (canvas dentro de una ventana oculta) y no con Playwright: Playwright no tiene navegadores instalados y Electron ya es dependencia. `capturePage` falla con `UnknownVizError` en ventanas ocultas y un `await` de nivel superior en el main ESM bloquea `ready`; ambos evitados. Ícono revisado a 256 px: legible
- [x] T046 Crear la configuración del instalador (**ruta protegida, autorizada 2026-12-04**): NSIS x64, sin `oneClick`, por usuario, conserva datos al desinstalar, `publish: null`, asar, fuses, ícono — `electron-builder.yml` — hecho cuando: T015 pasa, `pnpm build:win` produce `dist/Refaccionaria Setup 0.1.0.exe` y T020 pasa · verificación manual: en la app empaquetada `Ctrl+Shift+I` y `F12` no abren DevTools (desvío de T020); instalar en Windows 10 u 11 con la red desconectada, abrir (CA1, < 5 s), desinstalar y comprobar que `%APPDATA%/Refaccionaria` (base y `backups/`) sigue ahí; SmartScreen avisará (RD4, esperado) — cubre: CA1, CA11, CA12 — depende: T015, T020, T044, T045
  - nota: comprobado rompiendo (TM7): fuses runAsNode e inspect activados → fallan los e2e empaquetados correspondientes; restaurado. El chequeo del puerto de `--inspect` intenta conectar a 127.0.0.1 (ocupar el puerto no detecta nada en Windows)
  - nota: verificación manual OK 2026-12-07 (usuario): instalado sin red, abre con «Base lista · esquema 1» en < 5 s, Ctrl+Shift+I y F12 no abren DevTools, al desinstalar se conserva `%APPDATA%\Refaccionaria\data\refaccionaria.sqlite`. SmartScreen no avisó (instalador generado en la misma PC); al entregarlo descargado sí avisará (RD4)
  - nota: incidente 2026-12-07: el desinstalador de esa versión borró el contenido de `Desktop\Refaccionaria` (ver T048, que lo corrige)
- [x] T048 Fijar la carpeta de instalación en `%LOCALAPPDATA%\Programs\Refaccionaria` (`allowToChangeInstallationDirectory: false`) para que el desinstalador nunca pueda borrar una carpeta ajena — `electron-builder.yml`, `test/repo/electron-builder.test.ts` — hecho cuando: el test de configuración exige `allowToChangeInstallationDirectory: false` y pasa; `pnpm build:win` genera el instalador · verificación manual: el asistente no ofrece elegir carpeta, la app queda en `%LOCALAPPDATA%\Programs\Refaccionaria` y al desinstalar solo desaparece esa carpeta — cubre: CA11, CA12 — depende: T046
  - nota: añadida durante /implement (2026-12-07): con `allowToChangeInstallationDirectory: true`, al elegir una carpeta llamada como el producto (`Desktop\Refaccionaria`) electron-builder instala ahí sin subcarpeta y el desinstalador la borra entera; así se perdió el trabajo local de ambos repos el 2026-12-07. Decisión del usuario: carpeta fija
  - nota: test de configuración visto en rojo con `allowToChangeInstallationDirectory: true` y en verde con `false`
  - nota: verificación manual OK 2026-12-09 (usuario y comprobación desde la sesión): el asistente no ofrece elegir carpeta, la app abre con «Base lista · esquema 1» y queda en `%LOCALAPPDATA%\Programs\Refaccionaria`; al desinstalar solo desaparece esa carpeta, `Desktop\Refaccionaria` (repo y .git) y `%APPDATA%\Refaccionaria\data\refaccionaria.sqlite` siguen intactos
- [x] T047 Crear el pipeline de CI (**ruta protegida, autorizada 2026-12-04**): `windows-latest` (install congelado → lint → typecheck → test → build → test:e2e → build:win → e2e empaquetado) y `ubuntu-latest` en paralelo (gitleaks, semgrep `p/typescript p/react p/nodejs --metrics=off --error`, `pnpm audit --audit-level=high`, osv-scanner); acciones por SHA, binarios con SHA-256, `permissions: contents: read`, caché de pnpm y Electron — `.github/workflows/ci.yml` — hecho cuando: el run en `main` queda en verde en < 15 min · verificación manual: rama desechable con un secreto de prueba → job `secrets` rojo; rama desechable con una dependencia con vulnerabilidad alta → job `sca` rojo; ambas ramas borradas — cubre: CA12, CA13 — depende: T046
  - nota: primer run verde: 48373849937 (d123ddb), 2 min 47 s: Windows (lint, tipos, 91 tests, 11 e2e, build:win, 3 e2e empaquetados), gitleaks, semgrep 1.187.0, pnpm audit + osv-scanner. Antes falló tres veces por defectos reales que el CI destapó: el fixture no estaba en el repo (.gitignore con *.sqlite → corregido en T013), la caché de electron-builder dentro del repo hacía correr icon-tool.js como ESM, y `runner.temp` no existe en el `env` del job
  - nota: osv-scanner falla por cualquier severidad: en CI se filtra su JSON y falla solo con ≥ 7.0 (P19), igual que `pnpm audit --audit-level=high`. Quedan 6 avisos medios/bajos de glob/minimatch (desarrollo)
  - nota: verificación manual OK 2026-12-09: PR #1 con un secreto falso → job de secretos en rojo; PR #2 sin el override de tar (7.5.24) → job de dependencias en rojo. Ambos cerrados y sus ramas borradas (autorizado por el usuario)

## Correcciones de /review (ronda 1)
- [x] T052 Test: cada intento que corta la CSP queda en el log como `csp.blocked` con directiva, esquema y host (sin query): `<script src>`, `<link rel=stylesheet>`, `<img>` y fuente remotos, `fetch` externo y `eval` — `e2e/security.e2e.ts` — hecho cuando: falla hoy porque no hay entradas `csp.blocked` — cubre: CA8 — depende: T018
  - nota: falló por la razón esperada (sin entradas `csp.blocked`); comprobado rompiendo la redacción (URL completa en el log → falla `not.toContain(secreto)`); dos corridas en verde
  - nota: añadida por /review: R1
- [x] T053 Registrar en el main las violaciones de CSP que Chromium escribe en la consola de la ventana (`webContents.on('console-message')`, mensajes «Refused to …» con «Content Security Policy»), como `csp.blocked` con directiva, esquema y host, sin la URL completa — `src/main/window/csp-log.ts`, `src/main/window/create-main-window.ts` — hecho cuando: T052 pasa y `pnpm lint` limpio — cubre: CA8 — depende: T052
  - nota: Chromium no escribe en la consola un `eval` bloqueado si el código atrapa el error: el main instala en un mundo aislado (1001) un oyente de `securitypolicyviolation` que escribe `[csp.blocked] {…}` y `console-message` lo registra. La directiva es la efectiva (`script-src-elem`, `style-src-elem`) Ajuste al cierre: el listener usa solo el objeto del evento (Electron 45 marca obsoletos los argumentos sueltos de `console-message`).
  - nota: añadida por /review: R1. Sin canal IPC nuevo: el contrato (`CHANNELS`, `window.api`) no cambia
- [x] T054 Test: navegar a otro archivo local (`location.href = 'file:///C:/Windows/win.ini'`) se bloquea, la ventana sigue en la app con «Base lista · esquema 1» y el log tiene `navigation.blocked` con esquema `file` — `e2e/security.e2e.ts` — hecho cuando: falla hoy porque la navegación a `file://` se permite — cubre: CA7, CA8 — depende: T052
  - nota: falló por la razón esperada (navegación a `file://` permitida); se añadió la comprobación del guardián de red (`loadURL` de `win.ini` → `ERR_BLOCKED_BY_CLIENT`, `network.blocked` con esquema `file`). Comprobado rompiendo cada control por separado (isAppUrl aceptando todo `file:`; guardián aceptando todo `file:`): falla
  - nota: añadida por /review: R2
- [x] T055 Permitir navegar solo a la URL de `renderer/index.html` (comparada con `pathToFileURL`, sin hash ni query) y limitar las peticiones `file:` del guardián de red a la carpeta del renderer empaquetado — `src/main/window/create-main-window.ts`, `src/main/window/network-guard.ts` — hecho cuando: T054 pasa y los e2e de arranque, offline y seguridad siguen en verde — cubre: CA7, CA8 — depende: T054
  - nota: `rendererDir` se exporta desde `create-main-window.ts` y el guardián compara con `fileURLToPath` + `relative` (insensible a la codificación); e2e de arranque, offline, seguridad e instancia única en verde dos veces
  - nota: añadida por /review: R2. Cierra el hueco de RS4.b
- [x] T056 Test: si `app:get-status` responde `{ ok: false, error: { code: 'INTERNAL', operationId } }`, la pantalla muestra una alerta «No se pudo iniciar Refaccionaria» con el código de operación en mono y «Cerrar Refaccionaria» (Esc, con foco), y axe sin violaciones serias — `e2e/startup.e2e.ts` — hecho cuando: falla hoy porque la pantalla se queda en «Preparando la información…» — cubre: CA1, CA5 — depende: T016
  - nota: falló por la razón esperada (se quedaba en «Preparando…»); cubre los dos casos: respuesta `INTERNAL` y llamada rechazada; dos corridas en verde
  - nota: añadida por /review: R3
- [x] T057 Manejar `ok: false` y el rechazo de `getStatus` con el estado de error de T056 (texto: «No se pudo iniciar Refaccionaria» · «Cierra el programa y vuelve a abrirlo. Si se repite, comunícate con soporte.» · «Código: <operationId>»), y añadir ese estado a `design.md` (Pantallas, decisión `refinado`) — `src/renderer/startup/startup-screen.tsx`, `docs/specs/001-proyecto-base/design.md` — hecho cuando: T056 pasa · verificación manual: captura del estado a 1366×768 contra design.md — cubre: CA1, CA5 — depende: T056
  - nota: código hecho y T056 en verde; sin versión en este estado (no se conoce sin estado). verificación manual OK 2026-12-13 (usuario)
  - nota: añadida por /review: R3
- [x] T058 Test: con dos migraciones pendientes sobre el fixture de esquema 1, si falla la segunda la primera tampoco queda aplicada (sin su tabla, `schema_migrations` en 1) y el resultado es `failed` con el respaldo hecho — `src/main/db/migrator.test.ts` — hecho cuando: falla hoy porque la primera queda confirmada — cubre: CA5 — depende: T013
  - nota: falló por la razón esperada (la migración 2 quedaba confirmada)
  - nota: añadida por /review: R4
- [x] T059 Aplicar todas las migraciones pendientes en una sola transacción (`BEGIN IMMEDIATE` … `COMMIT`, `ROLLBACK` ante cualquier fallo) — `src/main/db/migrator.ts` — hecho cuando: T058 y el resto de `migrator.test.ts` pasan — cubre: CA5 — depende: T058
  - nota: `ROLLBACK` solo si `db.isTransaction` (SQLite puede haber revertido solo ante ciertos errores)
  - nota: añadida por /review: R4. Ajusta la decisión del plan «una transacción por migración» para cumplir CA5 con varias pendientes
- [x] T060 Tests: (a) `startDatabase` con un archivo llamado `backups` en la carpeta de datos (el respaldo no se puede crear) y una migración editada devuelve `migration-failed` **sin** `backupDir`; (b) e2e del mismo caso: la alerta dice «No se pudo crear un respaldo» y no muestra «Hay un respaldo en» — `src/main/db/migrator.test.ts`, `e2e/startup.e2e.ts` — hecho cuando: ambos fallan hoy porque se promete un respaldo que no existe — cubre: CA5 — depende: T059, T056
  - nota: ambos fallan por la razón esperada (se devuelve `backupDir` y la pantalla dice «Hay un respaldo en»)
  - nota: añadida por /review: R5
- [x] T061 `backupDir` solo cuando existe un respaldo (también en los fallos al abrir la base y en las excepciones de `migrate`); en la pantalla, sin `backupDir`: «No se pudo crear un respaldo. No uses el programa y comunícate con soporte.» (añadido a design.md, decisión `refinado`) — `src/main/db/startup.ts`, `src/renderer/startup/startup-screen.tsx`, `docs/specs/001-proyecto-base/design.md` — hecho cuando: T060 pasa — cubre: CA5 — depende: T060, T057
  - nota: respaldo de emergencia también tras una excepción de `migrate` (versión leída de `schema_migrations`); al fallar la apertura no hay respaldo y no se indica carpeta. Hecha con T057 pendiente solo de su verificación manual (la lógica no depende de ella)
  - nota: añadida por /review: R5
- [x] T062 Test: `bootstrap` con un registro de canales que lanza registra `app.fatal` con el mensaje del error (incluye el nombre del canal) y llama a `exit(1)`; con todo correcto crea la ventana — `src/main/bootstrap.test.ts`, `src/main/bootstrap.ts (esqueleto)` — hecho cuando: falla por «sin implementar» — cubre: CA10 — depende: T039
  - nota: falló por «sin implementar»; añade el caso de fallo al crear la ventana y comprueba que la base se cierra
  - nota: añadida por /review: R6
- [x] T063 Extraer el arranque de `index.ts` a `bootstrap(deps)` con dependencias inyectables (logger, datos, registro, ventana, exit); `index.ts` lo llama con Electron real y `app.exit` — `src/main/bootstrap.ts`, `src/main/index.ts` — hecho cuando: T062 pasa y los e2e de arranque e instancia única siguen en verde — cubre: CA10 — depende: T062
  - nota: el guardián de red se instala antes de `bootstrap`, en `index.ts`; e2e de arranque e instancia única en verde dos veces
  - nota: añadida por /review: R6. El mensaje de error no es dato sensible (nombres de canal)
- [x] T064 Tests: (a) el logger no lanza si la rotación falla (`app.1.log` es una carpeta); (b) con un logger que lanza, el registro IPC sigue respondiendo `{ ok: false, error: { code, operationId } }` sin mensaje — `src/main/logging/logger.test.ts`, `src/main/ipc/registry.test.ts` — hecho cuando: ambos fallan hoy — cubre: CA9 — depende: T031, T035
  - nota: ambos fallaron por la razón esperada (`ERR_FS_EISDIR` en la rotación; rechazo «disco lleno» en el registro)
  - nota: añadida por /review: R7
- [x] T065 Envolver todo `write` del logger (tamaño, rotación y escritura) en `try`, y el listener del registro en un `try` externo que devuelva `INTERNAL` — `src/main/logging/logger.ts`, `src/main/ipc/registry.ts` — hecho cuando: T064 pasa — cubre: CA9 — depende: T064
  - nota: si la rotación falla se sigue escribiendo en `app.log`; el registro separa `handleCall` y el listener solo añade el `try` externo
  - nota: añadida por /review: R7
- [x] T066 Test: la región `role=status` existe desde el primer render, es el mismo nodo en «preparando» y en «lista» (marcado con un script de inicio), no tiene `aria-busy` cuando está lista, y la región `role=alert` existe vacía antes de recibir el error — `e2e/startup.e2e.ts` — hecho cuando: falla hoy porque las regiones se montan con su texto — cubre: CA1, CA5 — depende: T056
  - nota: falló por la razón esperada (no había región `alert` antes del error); el main retiene la respuesta de `app:get-status` para marcar el nodo en «preparando» y soltarla después
  - nota: añadida por /review: R8
- [x] T067 Montar una región `status` (`aria-live=polite`, `aria-atomic`) y una `alert` desde el inicio y cambiar solo su contenido; `aria-busy` en el contenedor de la hoja, no en la región — `src/renderer/components/notice.tsx`, `src/renderer/startup/startup-screen.tsx` — hecho cuando: T066 y los e2e de arranque pasan; axe sin violaciones serias · verificación manual: los tres estados se ven igual que en las capturas aprobadas — cubre: CA1, CA5 — depende: T066, T061
  - nota: `Notice` pasa a `StatusRegion`/`AlertRegion` (vacías no llevan clase ni marco) y `NoticeTitle`; `aria-busy` en `<main>`. e2e de arranque 3/3 en verde y axe sin violaciones serias. Una corrida previa falló en el test ya existente de arranque < 5 s con la máquina cargada (duraciones de 4,6 a 8,1 s); 3 corridas siguientes en verde. verificación manual OK 2026-12-13 (usuario), capturas de los cinco estados a 1366×768
  - nota: añadida por /review: R8
- [x] T068 Test: stylelint rechaza fuera de `tokens.css` `width: 10px`, `transform: translateY(1px)`, `margin: calc(4px + var(--space-1))` y `box-shadow: 0 1px 2px var(--color-rule)` — `test/repo/lint-rules.test.ts` — hecho cuando: falla hoy porque esos valores pasan — depende: T011
  - nota: falló por la razón esperada (`width: 10px` sin aviso); pasa tras T070
  - nota: añadida por /review: R9
- [x] T069 Añadir el token `--press-offset: 1px` (botón activo «baja 1 px») a `system.md` y `tokens.css`, y usarlo en `.button:active` — `docs/design/system.md`, `src/renderer/styles/tokens.css`, `src/renderer/styles/base.css` — hecho cuando: `base.css` no tiene ningún número con unidad — depende: T068
  - nota: `system.html` no lista los tokens de bordes ni medidas: solo se actualizó `system.md` (con su decisión `refinado`)
  - nota: añadida por /review: R9
- [x] T070 Prohibir unidades literales (`unit-disallowed-list`: px, rem, em, ms, s, vh, vw, deg) en todo el CSS salvo `tokens.css` — `.stylelintrc.json` — hecho cuando: T068 pasa y `pnpm lint` limpio — depende: T069
  - nota: `fonts.css` solo tiene `@import`; `pnpm lint` limpio
  - nota: añadida por /review: R9
- [x] T071 Test: cada override de `pnpm-workspace.yaml` y cada acción `uses:` de `.github/workflows/ci.yml` (con su SHA) figuran en ADR 0006 — `test/repo/dependencies.test.ts` — hecho cuando: falla hoy porque ADR 0006 no existe — depende: T010
  - nota: 7 casos fallaron por la razón esperada (ADR 0006 no existe); comprobado cambiando un SHA en el ADR: falla
  - nota: añadida por /review: R10
- [x] T072 Crear ADR 0006 «Override de tar y acciones del CI» (`tar` 8.0.2 con EX1; las 6 acciones con versión, SHA, licencia y repositorio; gitleaks, osv-scanner y semgrep con su verificación) — `docs/adr/0006-override-y-acciones-ci.md` — hecho cuando: T071 pasa — depende: T071
  - nota: SHA, fecha y licencia de cada acción comprobados con la API de GitHub el 2026-12-09 (el SHA coincide con la etiqueta); fechas de release de gitleaks, osv-scanner y semgrep también
  - nota: añadida por /review: R10. Un ADR aceptado no se edita (ADR 0001): por eso es uno nuevo y no una modificación de ADR 0004
- [x] T073 Crear el motor de ESLint una sola vez en `beforeAll` con timeout de 30 s en `lint-rules.test.ts` — `test/repo/lint-rules.test.ts` — hecho cuando: `pnpm test` pasa 5 veces seguidas con `playwright test` corriendo en paralelo — depende: T068
  - nota: el `beforeAll` hace una pasada vacía para cargar configuración y plugins; `pnpm test` 5/5 en verde con `playwright test` en paralelo. El commit de T068–T070 (de10a11) entró con este timeout en rojo; queda corregido aquí
  - nota: añadida por /review: R11
- [x] T074 Test: cada línea `uses:` de `.github/workflows/ci.yml` está fijada por SHA de 40 caracteres (`owner/repo[/ruta]@<sha>`) y tiene su fila en ADR 0006 — `test/repo/dependencies.test.ts` — hecho cuando: pasa hoy y, comprobado rompiendo, falla al añadir temporalmente `uses: foo/bar@v1` y `uses: actions/cache/restore@<sha>` al workflow (hoy no fallaría) — depende: T071
  - nota: añadida por /review: R36
  - nota: en vez de editar el workflow (ruta protegida), la comprobación es una función pura (`actionProblems`) con un caso de ejemplo permanente: acción por etiqueta, subruta sin registrar y SHA distinto del ADR. Comprobado rompiendo: aceptar cualquier versión tras `@` y no comparar el SHA con el ADR hacen fallar el test. Las 6 filas `it.each` por acción pasan a una sola aserción (`pnpm test`: 103)

## Integración y documentación
- [x] T050 Actualizar los comandos reales (quitar `TODO(init)`) y el mapa del repositorio (**ruta protegida `AGENTS.md`, autorizada 2026-12-04**); `stack.database: SQLite integrado de Node (node:sqlite)`, `security.tools.*.status: en-uso`, `verification` con los comandos — `AGENTS.md`, `.ai/project.yaml` — hecho cuando: `python .ai/bin/aidd.py validate` sin errores y los comandos de `AGENTS.md` funcionan tal cual — cubre: CA12 — depende: T047
  - nota: `AGENTS.md` (ruta protegida, autorizada 2026-12-04): comandos reales y mapa del repositorio. `.ai/project.yaml`: `stack.database` = node:sqlite, herramientas en `en-ci`, `.github/workflows/ci.yml` añadido a rutas protegidas, `verification` con los comandos
- [x] T051 Marcar en seguridad RS4.a, RS4.b y RS4.c → `mitigada` (spec 001) y gitleaks/semgrep/SCA en uso; RS1.a, RS1.b y RD4.a sin cambios — `docs/security.md` — hecho cuando: solo cambian esas tres correcciones y el estado de las herramientas — depende: T047
  - nota: RS4.a, RS4.b y RS4.c → mitigada con su evidencia; herramientas de secretos, SAST y SCA → en-ci; RS1 y RD4 sin cambios
- [x] T090 Actualizar `docs/architecture.md` si cambió la estructura — Módulos con rutas reales, Datos (`node:sqlite`, sin query builder, `data/`, `backups/`, `logs/`, `schema_migrations`), Contrato entre capas (`src/shared/ipc/channels.ts`, `pnpm typecheck`) y la tabla de auditoría de la plantilla (webPreferences, actualizador, DevTools, telemetría)
  - nota: Módulos con rutas reales, Datos (node:sqlite, ubicaciones, schema_migrations), Contrato entre capas y tabla de auditoría de la plantilla rellenada; añadida la fila de la carpeta de instalación (T048). Arquitectura pasa a `accepted`
- [x] T091 Actualizar `docs/deployment.md` y `docs/observability.md` si cambiaron variables, entornos, pasos de deploy, logs, eventos de auditoría o métricas — log local y `operation_id` → `en uso`; eventos de log del plan; comando `pnpm build:win` y `publish: null` en despliegue
  - nota: deployment.md: plataforma real (NSIS, carpeta fija, fuses), rutas de datos, pipeline `ci.yml`, comandos, formato de respaldo; RD1.a → mitigada. observability.md: log y `operation_id` en uso, retención 5 × 5 MB, lista de claves redactadas y de eventos. El estado de las herramientas de CI se actualiza en T050/T051 tras el primer run
- [x] T092 Marcar spec como `implemented`
  - nota: spec en `implemented`; los 13 CA marcados con su test en verde (local y CI 48373849937)

## Despliegue (lo ejecuta `/release`)
- [x] T095 Desplegar a staging y verificar criterios de aceptación — en esta app, "staging" es la PC de prueba con Windows:
  - Instalar el instalador candidato en Windows 10 u 11 x64 sin red → abre en < 5 s con "Base lista · esquema 1" (CA1, CA2).
  - Desinstalar → `%APPDATA%/Refaccionaria` se conserva (CA11).
  - nota: verificación manual OK 2026-12-13 (usuario) con `Refaccionaria Setup 0.1.0.exe` (SHA-256 7eb1c3d8…fd89a, commit 03749e0): abre en < 5 s con «Base lista · esquema 1» y «Versión 0.1.0», segunda apertura trae la ventana existente, al desinstalar `%APPDATA%/Refaccionaria/data` se conserva. Hecha **con red** por decisión del usuario; el modo sin red lo cubre `e2e/offline.e2e.ts` (CI en verde). La primera entrega al taller debe probarse sin red
- [x] T096 Aprobación humana para producción
  - aprobado por RickssDev el 2026-12-13 02:24 para v0.1.0 («desplegar v0.1.0 a producción»)
- [x] T097 Desplegar a producción y vigilar métricas del plan (Rollout) — en la 001 no hay entrega al cliente: se etiqueta la versión `v0.1.0` y se vigila que CI siga en verde
  - nota: etiqueta anotada `v0.1.0` sobre `03749e0` subida el 2026-12-13; CI de ese commit en verde (los 4 jobs). Sin entrega al taller en esta spec
- [x] T098 Marcar spec como `released`

## Cobertura
| Criterio | Tarea(s) de test | Tarea(s) de implementación |
|---|---|---|
| CA1 | T016, T056, T066 | T034, T036, T039, T043, T044, T046, T057, T067 |
| CA2 | T017 | T038, T041, T042, T044 |
| CA3 | T013, T016 | T032, T033 |
| CA4 | T013 | T032, T033 |
| CA5 | T013, T016, T056, T058, T060, T066 | T033, T034, T036, T043, T044, T057, T059, T061, T067 |
| CA6 | T019 | T039 |
| CA7 | T018, T054 | T030, T037, T040, T055 |
| CA8 | T018, T052, T054 | T037, T038, T041, T053, T055 |
| CA9 | T012, T014, T064 | T031, T035, T065 |
| CA10 | T014, T062 | T030, T035, T063 |
| CA11 | T015, T020, T048 | T037, T046, T048 |
| CA12 | T010, T011 | T002, T004, T005, T006, T045, T046, T047, T050 |
| CA13 | T047 (verificación manual con ramas desechables) | T047 |

| Amenaza (TM#) | Tarea(s) de control | Tarea(s) de test |
|---|---|---|
| TM1 | T037, T040 | T018 |
| TM2 | T037, T055 | T018, T054 |
| TM3 | T038, T041, T053, T055 | T017, T018, T052 |
| TM4 | T035 | T014 |
| TM5 | T035, T065 | T014, T064 |
| TM6 | T035, T063 | T014, T062 |
| TM7 | T037, T046 | T015, T020 |
| TM8 | T046 | T015 |
| TM9 | T033, T059, T061 | T013, T058, T060 |
| TM10 | T039 | T019 |
| TM11 | T031, T065 | T012, T064 |
| TM12 | T002, T008, T047, T072 | T010, T071, T074 |

| Cambio del plan (módulo) | Tarea(s) |
|---|---|
| Raíz (package.json, pnpm, tsconfig, configs, .gitattributes) | T002, T008, T003, T004, T005, T006, T007 |
| electron-builder.yml | T046, T048 |
| .github/workflows/ci.yml | T047 |
| src/main/index.ts | T039, T063 |
| src/main/bootstrap.ts (añadido por /review R6) | T062, T063 |
| src/main/window/create-main-window.ts | T037, T053, T055 |
| src/main/window/csp-log.ts (añadido por /review R1) | T053 |
| src/main/window/network-guard.ts | T038, T055 |
| src/main/ipc/registry.ts | T035, T065 |
| src/main/ipc/channels/app.ts | T036 |
| src/main/db/connection.ts, backup.ts | T032 |
| src/main/db/migrator.ts | T033, T059 |
| src/main/db/startup.ts | T034, T061 |
| src/main/logging/logger.ts | T031, T065 |
| src/preload/index.ts | T040 |
| src/shared/ipc, schemas, access | T030 |
| src/renderer/index.html, main.tsx | T041 |
| src/renderer/styles | T042, T069 |
| src/renderer/startup, components | T043, T044, T057, T061, T067 |
| migrations/0001-inicial.sql | T033 |
| build/icon.png, scripts/build-icon.mjs | T045 |
| test/fixtures, test/repo | T010, T011, T013, T015, T068, T071, T073, T074 |
| docs/design/system.md, system.html | T001, T069 |
| .stylelintrc.json | T006, T070 |
| docs/adr/0006 (añadido por /review R10) | T072 |

| Requisito no funcional | Tarea(s) de test o verificación manual (T095) |
|---|---|
| Arranque < 5 s | T016 · T046 (manual) · T095 |
| WCAG 2.2 AA | T016 |
| Sin red en tiempo de ejecución | T017 |
| Dependencias verificadas (versión exacta, ≥ 7 días, ADR) | T010 |
| Log sin datos sensibles; `info` en release | T012 |
| CI < 15 min | T047 (manual) |
| K2 · 0 estilos literales | T011 |
