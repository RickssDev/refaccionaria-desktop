---
spec: 002-usuarios-sesion
status: approved   # draft | approved | blocked
constitution_version: 1.0.0
created: 2026-12-14
---

# Plan · 002 Usuarios y sesión

> La constitución sigue en `draft`: este Constitution Check se hizo contra la versión 1.0.0 sin aprobar.

## Enfoque técnico
Todo lo que decide quién puede hacer qué vive en el **proceso main**. La primera migración de
negocio (`0002`) crea `users` y `audit_events` (solo anexada, con triggers). Tres servicios sin
Electron, probados con `node:sqlite` real:
- **auth:** primer administrador, entrada con bloqueo por intentos guardado en la base, salida y
  cambio de contraseña, con huellas `scrypt` de `node:crypto` (ADR 0007);
- **users:** alta, rol, desactivación y restablecimiento, con los límites 3/2 y la regla del
  último administrador dentro de una transacción;
- **audit:** anexa un evento en la misma transacción que el cambio.

La **sesión** es un objeto en memoria del main. El registro IPC de la 001 gana tres controles:
- **emisor confiable** (deuda 001/R26: solo la ventana principal y su `index.html`);
- **cambio de contraseña pendiente** (solo deja pasar los canales marcados);
- **rechazo auditado** (`access.denied`).

Las reglas de acceso salen de una **matriz de permisos** en `src/shared/access/policy.ts` (RS3.a).

El **restablecimiento de soporte** es un archivo firmado con Ed25519 que la app verifica al
arrancar (ADR 0007, decisión del usuario).

En el renderer, una máquina de estados sencilla elige la pantalla, sin router ni dependencias:

| Estado | Pantalla |
|---|---|
| sin perfiles | Crear administrador |
| sin sesión | Entrada |
| contraseña pendiente | Contraseña nueva |
| sesión | Marco con la sección del rol |
| base sin migrar (001) | pantalla de arranque fallido (se conserva) |

Las pantallas siguen el c6 aceptado en `design.md`, con la barra de la app y el renglón elegible.

## Constitution Check
| Principio | Resultado | Justificación / ajuste | Cómo se verifica |
|---|---|---|---|
| P1 Ninguna implementación sin spec aprobada | ✅ | Spec 002 y `design.md` aprobados; commits `feat(002): T0xx …` | manual: `python .ai/bin/aidd.py drift` en `/review` |
| P2 Test primero | ✅ | Cada tarea de comportamiento empieza por su test (Vitest o e2e) | manual: orden de tareas en `/implement`; `/review` |
| P3 Dependencias verificadas y registradas | ✅ | Ninguna dependencia nueva: `scrypt`, Ed25519 y UUID salen de `node:crypto` (PoC 2026-12-14, ADR 0007) | test: `test/repo/dependencies.test.ts` (ya exige que todo `package.json` esté en ADR 0004; no cambia) |
| P4 Secretos fuera del repositorio | ✅ | La clave **privada** de soporte vive fuera del repo; solo la pública entra al código; las contraseñas temporales no se escriben en el repo, logs ni docs | test: `gitleaks detect` en `/implement` y CI · test: `support-reset.test.ts` (el repo no contiene una clave privada PEM/PKCS8) |
| P5 Arquitectura con ADR | ✅ | ADR 0007 (autenticación, sesión, soporte) y ADR 0008 (navegación sin router, contradice «router del cliente»); arquitectura cambia "correo y contraseña" y "bloqueo por inactividad" → se actualiza en T090 | manual: `/analyze` y `/review` |
| P6 Entrega solo con aprobación humana | ➖ | Lo aplica `/release` (prueba de actualización 0.1.0 → 0.2.0, ver Rollout) | — |
| P7 Respaldo antes de cambiar la base | ✅ | `0002` pasa por el migrador (respaldo previo, ya probado); el restablecimiento de soporte respalda antes de tocar la base. Respaldo y restauración manuales: spec 005 | test: `migrator.test.ts` (existente) · test: `support-reset.test.ts` (respaldo antes de aplicar) |
| P8 Migraciones versionadas y compatibles | ✅ | `migrations/0002-usuarios-y-bitacora.sql`, solo crea (expand) | test: `migrations.test.ts` aplica 0001+0002 sobre base vacía y 0002 sobre `test/fixtures/schema-1.sqlite` (base de v0.1.0) |
| P9 Autorización en el proceso main, por rol | ✅ | Matriz de permisos en `policy.ts`; cada canal declara su permiso; guardas en el registro; sesión solo en el main | test: `access.test.ts` (por cada canal de la matriz: sin sesión → FORBIDDEN, empleado → FORBIDDEN donde aplica) · e2e: `access.e2e.ts` |
| P10 Entrada validada, consultas parametrizadas | ✅ | Esquemas zod en `src/shared/schemas/{auth,users,audit}.ts` con longitudes máximas; SQL parametrizado en repositorios | lint: regla de SQL de ESLint (existente) · test: entradas inválidas por canal en `auth-channels.test.ts`/`users-channels.test.ts` |
| P11 Electron endurecido | ✅ | El preload sigue cerrado (nuevas funciones explícitas); el registro rechaza emisores que no son la ventana principal (R26) | test: `registry.test.ts` (emisor no confiable → FORBIDDEN) · e2e: `security.e2e.ts` (window.api = lista cerrada = `CHANNELS`) |
| P12 100 % offline | ✅ | Nada usa red; el archivo de soporte llega por USB | e2e: `offline.e2e.ts` amplía el recorrido con entrada y Usuarios |
| P13 Dinero en centavos enteros | ➖ | La spec no maneja dinero | — |
| P14 Existencias solo por movimientos | ➖ | La spec no toca inventario | — |
| P15 Auditoría de lo que mueve dinero o inventario | ✅ | Aún no hay dinero ni inventario; se crea `audit_events` solo anexada y se amplía a accesos y perfiles (OB1.b, decisión del usuario) | test: `audit-log.test.ts` (triggers rechazan UPDATE/DELETE) · test por operación en `auth-service.test.ts`/`users-service.test.ts` |
| P16 Logs locales sin datos sensibles | ✅ | Logs con `userId`, nunca nombres ni contraseñas; el logger ya redacta claves `password`/`contraseña` | test: `privacy.test.ts` (crea perfiles, entra y falla con una contraseña y un nombre marcados; ninguno aparece en `app.log`; la contraseña tampoco en la base ni en la bitácora) |
| P17 Sin datos de tarjeta | ➖ | La spec no toca cobros | — |
| P18 Costo cero | ✅ | Sin dependencias ni servicios nuevos | manual: `/review` (ADR 0007 sin costo) |
| P19 Vulnerabilidades y modelo de amenazas | ✅ | Spec de autenticación → modelo de amenazas abajo; SCA de base sin altas ni críticas (2026-12-14: 1 baja, 3 moderadas) | test: SCA en CI (`pnpm audit --audit-level=high`, osv-scanner) |
| P20 Contrato entre renderer y main | ✅ | Canales, tipos `Api` y esquemas solo en `src/shared`; el preload y el renderer los importan | test: `pnpm typecheck` · e2e: `security.e2e.ts` |
| P21 Accesibilidad y teclado | ✅ | Todos los flujos con teclado y atajos visibles; regiones vivas montadas antes del texto (`spec-mode.md` §6) | e2e: `auth.e2e.ts` y `users.e2e.ts` sin ratón · e2e: axe sin violaciones serias o críticas en las 6 pantallas |
| P22 La interfaz usa solo el sistema de diseño | ✅ | Primera tarea aplica "Cambios a incorporar al sistema"; estilos solo con tokens | lint: stylelint (existente) · test: `design-tokens.test.ts` (tokens.css = tabla de system.md, incl. `--sheet-max`) · test: `evaluate.mjs` con `criterios*.json` sobre la vista de diseño |

## Cambios por módulo
| Módulo | Cambio | Riesgo |
|---|---|---|
| `docs/design/system.md`, `system.html`, `src/renderer/styles/tokens.css` | Token `--sheet-max` (56rem), componentes «Barra de la app», «Renglón elegible», variante «Botón de renglón», regla «los estados se escriben» (design.md → Cambios) | bajo |
| `migrations/0002-usuarios-y-bitacora.sql` (nuevo) | Tablas `users` y `audit_events`, índices y triggers solo anexado | medio: primera migración sobre bases reales de v0.1.0 |
| `src/main/db/ids.ts` (nuevo) | UUID v7 con `node:crypto` (architecture.md → Identificadores) | bajo |
| `src/main/auth/passwords.ts` (nuevo) | `hashPassword`/`verifyPassword` con scrypt (ADR 0007) | medio |
| `src/main/auth/session.ts` (nuevo) | Almacén de la sesión en memoria | bajo |
| `src/main/auth/auth-service.ts` (nuevo) | Estado inicial, primer admin, entrada, bloqueo, salida, cambio de contraseña | alto (seguridad) |
| `src/main/users/users-service.ts` (nuevo) | Lista, alta, rol, activar/desactivar, restablecer; límites 3/2 y último admin | alto |
| `src/main/audit/audit-log.ts` (nuevo) | Anexar y listar eventos (paginado) | medio |
| `src/main/support/support-reset.ts`, `public-key.ts` (nuevos) | Código de equipo, verificación del archivo firmado, respaldo, aplicación y registro | alto |
| `src/main/ipc/registry.ts` | Emisor confiable (R26), cambio de contraseña pendiente (`allowPendingPassword`), hook `onDenied` para auditar `access.denied` | alto (toca todos los canales) |
| `src/main/ipc/channels/auth.ts`, `users.ts`, `audit.ts` (nuevos) | Canales con permiso de la matriz | medio |
| `src/main/index.ts` | Cableado: sesión, servicios, soporte al arrancar, emisor confiable | medio |
| `src/shared/access/policy.ts` | Matriz `PERMISSIONS` acción → roles; `can()`; `Session.mustChangePassword` | medio |
| `src/shared/ipc/channels.ts` | Nuevos nombres en `CHANNELS` y funciones en `Api` | medio |
| `src/shared/schemas/auth.ts`, `users.ts`, `audit.ts` (nuevos) | Entradas y salidas zod | bajo |
| `src/shared/domain/password-rules.ts` (nuevo) | Reglas de CA8 compartidas (main valida, renderer muestra) | bajo |
| `src/preload/index.ts` | Funciones nuevas de la lista cerrada | medio |
| `src/renderer/main.tsx`, `src/renderer/app/app-shell.tsx` (nuevo) | Máquina de estados de pantallas; la de arranque fallido se conserva | medio |
| `src/renderer/components/` | `app-bar.tsx`, `selectable-row.tsx`, `field.tsx`, `dialog.tsx`, botón de renglón en `button.tsx`, `use-shortcuts.ts` | medio |
| `src/renderer/auth/` (nuevo) | `setup-admin-screen.tsx`, `login-screen.tsx`, `new-password-screen.tsx` | medio |
| `src/renderer/users/`, `src/renderer/account/`, `src/renderer/audit/` (nuevos) | Usuarios (lista + diálogos), Mi contraseña, Bitácora | medio |
| `src/renderer/styles/base.css` | Estilos de los componentes nuevos con tokens | bajo |
| `src/renderer/design-preview/` (nuevo), `vite.design.config.ts` (nuevo), script `design:preview` | Vista de diseño: las pantallas con un `window.api` falso, compilada aparte (nunca en el instalador), para `evaluate.mjs` | bajo |
| `scripts/support/generate-keys.mjs`, `sign-reset.mjs` (nuevos) | Herramientas de soporte (no se empaquetan) | medio |
| `e2e/auth.e2e.ts`, `users.e2e.ts`, `access.e2e.ts` (nuevos); `security.e2e.ts`, `offline.e2e.ts`, `startup.e2e.ts`, `e2e/helpers/launch.ts` | Flujos, abuso, accesibilidad; los e2e existentes pasan ahora por la entrada | medio: e2e existentes cambian de pantalla |
| `docs/security.md`, `docs/observability.md`, `.ai/project.yaml`, `docs/architecture.md`, `docs/deployment.md`, `docs/roadmap.md` | 001/R26 atendida en el roadmap; identificación por nombre, sin expiración, eventos de auditoría, procedimiento de soporte (T090–T091) | bajo |

## Contratos y datos

### Migración `0002-usuarios-y-bitacora.sql` (expand)
```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,                       -- UUID v7
  name TEXT NOT NULL,                        -- 1–40 caracteres, sin espacios a los lados
  name_key TEXT NOT NULL UNIQUE,             -- minúsculas sin acentos: unicidad (CA5)
  role TEXT NOT NULL CHECK (role IN ('admin','empleado')),
  password_hash TEXT NOT NULL,               -- scrypt$N$r$p$sal$huella (ADR 0007)
  must_change_password INTEGER NOT NULL DEFAULT 0 CHECK (must_change_password IN (0,1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER,                      -- epoch ms; NULL sin espera
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;

CREATE TABLE audit_events (
  id TEXT PRIMARY KEY,                       -- UUID v7 (orden cronológico)
  occurred_at INTEGER NOT NULL,              -- epoch ms
  operation_id TEXT,                         -- de la llamada IPC; NULL en soporte al arrancar
  actor_user_id TEXT,                        -- NULL = sin sesión o soporte
  actor_name TEXT NOT NULL,                  -- nombre en ese momento, «sin sesión» o «soporte»
  action TEXT NOT NULL,                      -- ver tabla de eventos
  target_user_id TEXT,
  target_name TEXT,
  result TEXT NOT NULL CHECK (result IN ('ok','rechazado')),
  detail TEXT                                -- JSON sin contraseñas (p. ej. rol antes → después, motivo)
) STRICT;
CREATE INDEX audit_events_occurred ON audit_events (occurred_at DESC, id DESC);
CREATE TRIGGER audit_events_no_update BEFORE UPDATE ON audit_events
  BEGIN SELECT RAISE(ABORT, 'audit_events es solo anexado'); END;
CREATE TRIGGER audit_events_no_delete BEFORE DELETE ON audit_events
  BEGIN SELECT RAISE(ABORT, 'audit_events es solo anexado'); END;
```
`app_meta` (de la 001) guarda `install_id` (código de equipo) y `support_nonces_used` (JSON).
Los nombres de los perfiles no son datos de clientes: van a la bitácora (la ve solo el admin) y
**no** al log.

### Canales IPC (lista cerrada; `src/shared/ipc/channels.ts`)
| Canal | Permiso (matriz) | Con contraseña pendiente | Entrada | Salida (`data`) |
|---|---|---|---|---|
| `app:get-status`, `app:quit` | público | sí | — | igual que 001 |
| `auth:get-state` | público | sí | — | `{ setupRequired, profiles: [{id, name, role, waitSeconds|null}], session: {name, role, mustChangePassword}|null }` (solo perfiles activos) |
| `auth:setup-admin` | público (solo sin perfiles) | — | `{name, password, confirmation}` | `{status:'ok'} · {status:'invalid', fields}` · `{status:'not-allowed'}` si ya hay perfiles |
| `auth:login` | público | — | `{userId, password}` | `{status:'ok', mustChangePassword}` · `{status:'wrong-password'}` · `{status:'locked', waitSeconds}` |
| `auth:logout` | `session.logout` (admin, empleado) | sí | — | `null` |
| `auth:change-password` | `account.change-password` (admin, empleado) | sí | `{current?, password, confirmation}` (`current` obligatorio salvo contraseña pendiente) | `{status:'ok'} · {status:'invalid', fields} · {status:'wrong-password'}` |
| `users:list` | `users.manage` (admin) | no | — | `[{id, name, role, active, isSelf, isLastAdmin}]` |
| `users:create` | `users.manage` | no | `{name, role, temporaryPassword}` | `{status:'ok', id} · {status:'invalid', fields} · {status:'limit', limit:'profiles'|'admins'} · {status:'duplicate-name'}` |
| `users:set-role` | `users.manage` | no | `{userId, role}` | `ok · limit · last-admin · self` |
| `users:set-active` | `users.manage` | no | `{userId, active}` | `ok · limit · last-admin · self` |
| `users:reset-password` | `users.manage` | no | `{userId, temporaryPassword}` | `ok · invalid · self` |
| `audit:list` | `audit.read` (admin) | no | `{before?: id, limit≤100}` | `{events:[{id, occurredAt, actorName, action, targetName, result, detail}], next: id|null}` |

- Las reglas de negocio vuelven como `status` dentro de `data` (resultado esperado); los errores
  de infraestructura siguen siendo `IpcErrorCode` (`INVALID_INPUT`, `FORBIDDEN`, `INTERNAL`).
- Un admin no puede desactivarse, quitarse el rol ni restablecer su propia contraseña desde
  Usuarios (`self`; para lo último usa «Mi contraseña»): evita quedarse sin sesión a media
  operación. Lo puede hacer otro admin (CA7 se cumple con «último admin»).
- El renderer nunca recibe `password_hash`, `failed_attempts` ni el `id` de la sesión.

### Matriz de permisos (`src/shared/access/policy.ts`, RS3.a)
| Acción | admin | empleado | sin sesión |
|---|---|---|---|
| `session.logout`, `account.change-password` | ✓ | ✓ | — |
| `users.manage` (listar, crear, rol, activar/desactivar, restablecer) | ✓ | — | — |
| `audit.read` | ✓ | — | — |

Las specs siguientes (catálogo, existencias, mostrador) añaden filas aquí.

### Qué ve cada rol (pantallas)
| Pantalla / elemento | admin | empleado | Test |
|---|---|---|---|
| Barra: nombre, rol, «Mi contraseña» `Alt+C`, «Salir» `Ctrl+Q` | ✓ | ✓ | e2e `users.e2e.ts` (admin) y `auth.e2e.ts` (empleado) |
| Barra: «Usuarios» `Alt+U`, «Bitácora» `Alt+B` | ✓ | — (no existen en el DOM) | e2e `access.e2e.ts` |
| Pantalla inicial tras entrar | Usuarios | «Mi contraseña» con el texto «Las secciones del negocio llegan en próximas versiones.» (sin prometer acciones) | e2e `auth.e2e.ts` |
| Atajos `Alt+U`/`Alt+B` | abren su sección | no hacen nada | e2e `access.e2e.ts` |
| Llamar `users:*`/`audit:list` desde la consola del renderer | permitido | `FORBIDDEN` + `access.denied` en bitácora | e2e `access.e2e.ts` |

### Pantallas y estados (design.md, candidato c6)
| Pantalla | Estados | Accesibilidad medible |
|---|---|---|
| Crear administrador | reposo · error por campo · guardando | errores junto al campo con `aria-describedby`; región `role="alert"` montada; foco en Nombre al abrir |
| Entrada | perfiles · elegido (renglón abierto) · contraseña incorrecta · perfil en espera (cuenta atrás en `role="status"`, sin anunciar cada segundo) · entrando | `radiogroup` con ↑ ↓; Enter entra; foco en Contraseña al elegir |
| Contraseña nueva obligatoria | reposo · error · guardando | sin navegación; solo «Salir» |
| Marco | barra por rol | `header` + `nav aria-label="Secciones"`; `aria-current="page"` |
| Usuarios | lista · elegido abierto · bloqueado por regla (nota escrita) · desactivado · diálogo crear/restablecer · rechazo por límite (`role="alert"` con el texto del límite) | radios en un `fieldset` con ↑ ↓ (refinado 2026-12-15: `listbox` con botones falla axe); atajos sobre el elegido; diálogo con foco atrapado y retorno del foco |
| Mi contraseña | reposo · error por campo · guardado (`role="status"`) | igual que formularios |
| Bitácora | lista · vacía («Aún no hay eventos») · «Cargar más» | renglones con fecha y hora en Mono; un `h1` |

Atajos: los de `design.md` → Componentes; cada uno visible en `<kbd>` junto a su acción.
Las tres observaciones pendientes del evaluador (design.md) se aplican al construir la Entrada y
Usuarios.

## Estrategia de pruebas
- **Unitarias (Vitest, Node 24):** `session.test.ts` (crear, borrar, sin expiración), `passwords.test.ts` (huella, verificación, formato, sal
  distinta), `password-rules.test.ts`, `ids.test.ts` (v7 ordenable), `policy.test.ts` (matriz).
- **Integración con `node:sqlite` en memoria o carpeta temporal:** `migrations.test.ts` (P8),
  `audit-log.test.ts` (triggers), `auth-service.test.ts` (reloj inyectado para el bloqueo; la cuenta de fallos vuelve a 0 con un
  acierto o al terminar la espera; `getState` lista solo perfiles activos),
  `users-service.test.ts` (límites, último admin, nombres repetidos), `support-reset.test.ts`
  (archivos firmados con `scripts/support/sign-reset.mjs` y un par de claves de prueba generado
  en el test; equipo, caducidad, `nonce`, respaldo; ni el archivo ni la base contienen la
  contraseña temporal), `privacy.test.ts` (P16 con logger real en carpeta temporal).
- **Logs (OB1.a):** los tests de servicios y del registro usan un logger de prueba que guarda los
  eventos y comprueban que cada operación deja su evento de la lista de Observabilidad, con
  `targetId` y sin nombres.
- **Registro IPC:** `registry.test.ts` amplía la 001 (emisor no confiable, contraseña pendiente,
  `onDenied`); `access.test.ts` recorre **todos** los canales de `CHANNELS` contra la matriz (sin
  sesión, empleado, admin, contraseña pendiente).
- **e2e (Playwright `_electron`, carpeta de datos aislada):** `auth.e2e.ts` (primer arranque,
  entrada solo con teclado, contraseña incorrecta, espera tras 5 fallos, salir, reabrir pide
  contraseña, contraseña nueva obligatoria), `users.e2e.ts` (crear, límite, desactivar,
  reactivar, rol, restablecer, bitácora, todo con teclado), `access.e2e.ts` (abuso desde la
  consola del renderer como empleado y sin sesión). axe en las 6 pantallas. Los e2e de la 001
  (`security`, `offline`, `startup`) se adaptan: el helper `launch.ts` crea el admin cuando haga
  falta. Tests nuevos de UI y asíncronos: dos pasadas antes de marcar la tarea.
- **Diseño:** `pnpm design:preview` compila la vista de diseño; `evaluate.mjs` con
  `design/criterios-entrada.json` y `design/criterios.json` sobre esa build en las tareas de
  Entrada y Usuarios. `design-tokens.test.ts` compara `tokens.css` con `system.md`.
- **Tiempo de entrada (RNF < 2 s):** test e2e mide de Enter al marco (dos pasadas; margen por
  carga, deuda 001/R20).

## Modelo de amenazas
Flujo: usuario → renderer (React, sin Node) → preload (lista cerrada) → registro IPC (emisor →
permiso → zod) → servicios → SQLite. Límites de confianza: renderer → main y archivo de soporte →
main. Actores maliciosos: empleado curioso en la misma sesión de Windows; renderer comprometido
(XSS hipotético); alguien con el archivo `.sqlite` (RS1, fuera).

| ID | Amenaza (STRIDE) | Categoría OWASP | Componente | Control | Test |
|---|---|---|---|---|---|
| TM1 | Suplantación: adivinar la contraseña de otro perfil (fuerza bruta) | A07:2025 | `auth-service` | 5 fallos → espera de 5 min guardada en la base; intento en espera se rechaza sin comparar; scrypt lento | `auth-service.test.ts` (5 fallos → locked; 6º correcto rechazado; reinicio del servicio conserva la espera) · e2e `auth.e2e.ts` |
| TM2 | Elevación: empleado o sin sesión llama canales de admin desde el renderer | A01:2025 | registro IPC, `policy.ts` | Permiso de la matriz por canal; denegar por defecto; sesión solo en el main | `access.test.ts` (todos los canales) · e2e `access.e2e.ts` |
| TM3 | Elevación: saltarse la contraseña nueva obligatoria tras un restablecimiento | A07:2025 | registro IPC | Con `mustChangePassword` solo pasan canales `allowPendingPassword` (estado, salir, cambiar contraseña) | `registry.test.ts` · e2e `auth.e2e.ts` |
| TM4 | Suplantación de emisor: otro `webContents` o un frame ajeno invoca IPC (001/R26) | A01:2025 | registro IPC | `isTrustedSender`: `event.sender` es la ventana principal y `senderFrame.url` pasa `isAppUrl`; si no, FORBIDDEN y `ipc.untrusted-sender` | `registry.test.ts` (emisor falso → FORBIDDEN) · e2e `access.e2e.ts` (otra `webContents` de la app real → FORBIDDEN y `ipc.untrusted-sender`) |
| TM5 | Divulgación: contraseñas legibles en base, log, bitácora o renderer | A04:2025 | `passwords`, logger, canales | Solo huella scrypt; ningún canal devuelve `password_hash`; logs sin nombres ni contraseñas; detalle de auditoría sin contraseñas | `privacy.test.ts` · `passwords.test.ts` |
| TM6 | Repudio / manipulación: borrar o editar la bitácora | A09:2025 | `audit_events` | Triggers que abortan UPDATE/DELETE; ningún canal escribe salvo los servicios | `audit-log.test.ts` |
| TM7 | Elevación: dejar el sistema sin admin o superar 3/2 (incluida carrera entre dos llamadas) | A04:2025 | `users-service` | Reglas dentro de `BEGIN IMMEDIATE`; último admin y límites comprobados en la transacción | `users-service.test.ts` |
| TM8 | Suplantación: empleado fabrica o reutiliza un restablecimiento de soporte | A07:2025 / A08:2025 | `support-reset` | Firma Ed25519 con clave privada fuera del equipo; código de equipo; caducidad 24 h; `nonce` de un solo uso; archivo borrado tras leerlo | `support-reset.test.ts` (firma alterada, otro equipo, caducado, `nonce` repetido → rechazado y auditado) |
| TM12 | Divulgación: alguien copia el archivo de soporte del USB o de `soporte/` y lee la contraseña temporal del admin | A04:2025 | `support-reset`, `sign-reset.mjs` | El archivo lleva solo la huella scrypt de la contraseña temporal (decisión del usuario, 2026-12-14, /analyze A6); se borra tras leerlo | `support-reset.test.ts` (el archivo generado y la base no contienen la contraseña temporal; el archivo ya no existe tras aplicarlo) |
| TM9 | Manipulación: entrada malformada o enorme (nombres, contraseñas) | A05:2025 | esquemas zod | Longitudes máximas (nombre ≤ 40, contraseña ≤ 128), tipos estrictos, `args.length ≤ 1` | `auth-channels.test.ts`, `users-channels.test.ts` |
| TM10 | Enumeración: deducir si la contraseña está cerca o qué perfil existe | A07:2025 | `auth:login` | Mensaje único «Contraseña incorrecta»; los perfiles ya son visibles por diseño (CA2) | `auth-service.test.ts` |
| TM11 | DoS: inundar la bitácora o la CPU con intentos | A06:2025 (diseño) | `auth:login`, `access.denied` | El bloqueo limita los scrypt por perfil; un renderer comprometido ya es un compromiso mayor (P11); riesgo aceptado con evento registrado | `auth-service.test.ts` (en espera no ejecuta scrypt) |

Casos de abuso de la spec → TM1 (CA3), TM2 (CA9), TM5 (CA10), TM8 y TM12 (CA11).

## Trazabilidad
| Criterio de aceptación | Cambio(s) | Test(s) |
|---|---|---|
| CA1: primer arranque solo permite crear el admin | `auth-service`, `auth:setup-admin`, `setup-admin-screen`, `app-shell` | `auth-service.test.ts` (setup solo sin perfiles) · e2e `auth.e2e.ts` (primer arranque) |
| CA2: entrada por nombre + contraseña con teclado, < 2 s | `auth:get-state`, `auth:login`, `login-screen`, `selectable-row` | `auth-service.test.ts` · e2e `auth.e2e.ts` (sin ratón; tiempo) · evaluate.mjs con `criterios-entrada.json` · verificación manual: Entrada a 1366 y 1920 px contra `candidatos/c6-entrada.html` |
| CA3 (abuso): contraseña incorrecta y espera tras 5 fallos | `auth-service` (bloqueo), `login-screen` | `auth-service.test.ts` (TM1, TM10) · e2e `auth.e2e.ts` |
| CA4: «Salir» con atajo; sin cierre automático; reabrir pide contraseña | `auth:logout`, `session.ts`, `app-bar` | `session.test.ts` · e2e `auth.e2e.ts` (Ctrl+Q; reabrir) |
| CA5: crear perfil, límites 3/2, nombre repetido | `users-service`, `users:create`, `users-screen` | `users-service.test.ts` · e2e `users.e2e.ts` |
| CA6: restablecer → contraseña nueva obligatoria | `users:reset-password`, registro (pendiente), `new-password-screen` | `users-service.test.ts` · `registry.test.ts` (TM3) · e2e `auth.e2e.ts` |
| CA7: desactivar/reactivar; no al último admin | `users-service`, `users:set-active`, `users:set-role` | `users-service.test.ts` (TM7) · e2e `users.e2e.ts` |
| CA8: cambiar mi contraseña; reglas junto al campo | `password-rules`, `auth:change-password`, `my-password-screen`, `field.tsx` | `password-rules.test.ts` · `auth-service.test.ts` · e2e `users.e2e.ts` (errores anunciados) |
| CA9 (abuso): operaciones de admin rechazadas y registradas; opciones ocultas al empleado | `policy.ts`, registro, `app-bar` | `access.test.ts` (TM2) · e2e `access.e2e.ts` |
| CA10 (abuso): contraseñas nunca legibles | `passwords`, canales, logger | `privacy.test.ts` (TM5) |
| CA11 (abuso): soporte con archivo firmado; sin él no funciona; queda en bitácora | `support-reset`, `index.ts`, `scripts/support/` | `support-reset.test.ts` (TM8, TM12; con archivos de `sign-reset.mjs`) · verificación manual: procedimiento de `deployment.md` con un archivo real en la PC de desarrollo (T090/T091) |
| CA12: marco por rol con teclado y atajos | `app-bar`, `use-shortcuts`, `app-shell` | e2e `users.e2e.ts`, `auth.e2e.ts` · evaluate.mjs con `criterios.json` · verificación manual: Marco con Usuarios a 1366 y 1920 px contra `candidatos/c6-marco.html` |
| CA13: cada evento queda en bitácora y en el log sin nombre | `audit-log`, servicios, registro (`onDenied`) | `auth-service.test.ts`, `users-service.test.ts`, `registry.test.ts`, `access.test.ts` (evento de bitácora y de log por operación) · `privacy.test.ts` |
| CA14: bitácora del más reciente al más antiguo; no editable | `audit-log`, `audit:list`, `audit-screen` | `audit-log.test.ts` (TM6; orden) · e2e `users.e2e.ts` |
| TM1: fuerza bruta | `auth-service` (bloqueo en la base) | `auth-service.test.ts` · e2e `auth.e2e.ts` |
| TM2: canales de admin sin permiso | `policy.ts`, registro | `access.test.ts` · e2e `access.e2e.ts` |
| TM3: saltarse la contraseña nueva | registro (`allowPendingPassword`) | `registry.test.ts` · e2e `auth.e2e.ts` |
| TM4: emisor IPC no confiable (001/R26) | registro (`isTrustedSender`), `index.ts` | `registry.test.ts` (emisor falso y frame ajeno → FORBIDDEN, `ipc.untrusted-sender`) · e2e `access.e2e.ts` (cableado real) |
| TM5: contraseñas legibles | `passwords`, canales, logger | `privacy.test.ts` · `passwords.test.ts` |
| TM6: editar o borrar la bitácora | triggers de `0002` | `audit-log.test.ts` |
| TM7: sin admin o sobre el límite | `users-service` (`BEGIN IMMEDIATE`) | `users-service.test.ts` |
| TM8: restablecimiento falso o reutilizado | `support-reset` | `support-reset.test.ts` |
| TM12: contraseña temporal legible en el archivo de soporte | `sign-reset.mjs`, `support-reset` | `support-reset.test.ts` |
| TM9: entrada malformada o enorme | esquemas zod | `auth-channels.test.ts`, `users-channels.test.ts` (tipos, longitudes, argumentos de más → INVALID_INPUT) |
| TM10: enumeración por mensajes | `auth:login` | `auth-service.test.ts` |
| TM11: inundar intentos | `auth-service` (en espera sin scrypt) | `auth-service.test.ts` |
| RNF: entrada < 2 s | scrypt N = 2^17 asíncrono | e2e `auth.e2e.ts` (medición) |
| RNF: WCAG 2.2 AA y todo con teclado | renderer | e2e axe en 6 pantallas · e2e sin ratón |
| RNF: sin red | — | e2e `offline.e2e.ts` |
| RNF: ni contraseñas ni nombres en el log | logger, servicios | `privacy.test.ts` |
| RNF: permisos en el main | registro, `policy.ts` | `access.test.ts` |

## Observabilidad
- **Logs nuevos** (siempre con `operationId` cuando vienen de IPC y `actorId` = `userId` si hay
  sesión; nunca nombres ni contraseñas):
  - `auth.setup` (info);
  - `auth.login.ok` (info); `auth.login.failed` (warn) con `{targetId, attempts}`;
  - `auth.login.locked` (warn) con `{targetId}`; `auth.lockout` (warn) con `{targetId}`;
  - `auth.logout` (info); `auth.password.changed` (info);
  - `user.created`, `user.role-changed`, `user.deactivated`, `user.reactivated`,
    `user.password-reset` (info) con `{targetId}`;
  - `access.denied` (warn) con `{channel}`; `ipc.untrusted-sender` (warn) con `{channel}`;
  - `support.reset.applied` (warn); `support.reset.rejected` (warn) con `{reason}`.
- **Eventos de auditoría** (`audit_events`, en la misma transacción que el cambio):
  `auth.setup`, `auth.login` (ok/rechazado, detalle `{reason: 'wrong-password'|'locked'}`),
  `auth.lockout`, `auth.logout`, `account.password-changed`, `user.created`, `user.role-changed`
  (`{from, to}`), `user.deactivated`, `user.reactivated`, `user.password-reset`, `access.denied`
  (`{channel}`), `support.admin-reset` (ok/rechazado). Cada uno con su test (Trazabilidad CA13).
  Se añaden a `.ai/project.yaml → observability.audit.events` y a la tabla de
  `docs/observability.md` (OB1.a y OB1.b dentro).
- **Métricas y alertas:** no aplica (sin servidor).
- **Verificación tras entregar:** en la PC del taller, entrar, fallar una vez, salir; la Bitácora
  muestra los tres eventos y `logs/app.log` tiene `auth.login.ok`/`auth.login.failed` sin nombres.

## Rollout
- **Feature flag:** no aplica (app offline sin canal remoto). Lo compensa la prueba de
  actualización desde v0.1.0 antes de entregar (P6). RD1.c es un paso de `/release` (T095); esta
  spec no la declara ni la mitiga.
- **Orden:** una sola versión (0.2.0, minor). Al arrancar, el migrador respalda y aplica `0002`;
  sin perfiles, la app abre «Crear administrador».
- **Primer administrador en el taller:** quien abra primero la versión nueva crea el admin. La
  entrega la hace soporte junto al dueño, que crea su perfil en ese momento (paso añadido a
  `deployment.md` → Cómo desplegar).
- **Compatibilidad:** v0.1.0 no conoce la migración 2; volver a 0.1.0 exige restaurar el
  respaldo previo.
- **Rollback:** desinstalar 0.2.0 → instalar 0.1.0 → copiar
  `backups/refaccionaria-…-esquema-1.sqlite` sobre `data/refaccionaria.sqlite` con la app
  cerrada. Se pierden los perfiles y la bitácora creados (no hay datos de negocio aún). < 15 min.
- **Vigilar tras entregar:** `db.migration.applied` versión 2 en el log; ningún `ipc.failed`; la
  entrada tarda < 2 s en la PC del taller.

## Decisiones (→ ADR si son arquitectónicas)
- **Tamaño:** 14 criterios y ~45 archivos; se mantiene junta (decisión del usuario al aprobar la spec, 2026-12-13).
- **Huella de contraseña** → ADR 0007: scrypt N = 2^17, r = 8, p = 1, asíncrono (comprobado con una prueba de concepto el 2026-12-14: 0.87 s). Alternativa argon2 descartada por ser módulo nativo.
- **Sesión** → ADR 0007: objeto en memoria del main; sin token en el renderer; sin expiración por inactividad (decisión del usuario, 2026-12-13).
- **Restablecimiento de soporte (RS2.b, CA11)** → ADR 0007: archivo firmado Ed25519 (decisión del usuario, 2026-12-14). Opciones descartadas: «ejecutar como administrador», procedimiento manual con SQLite.
- **Bloqueo en la base** y no en memoria: reiniciar la app no reinicia el contador (TM1).
- **Resultados de negocio dentro de `data`** (`status`) y no como `IpcErrorCode`: el renderer distingue «contraseña incorrecta» de un fallo del sistema sin ampliar los códigos de infraestructura.
- **Matriz de permisos en `src/shared`** (RS3.a): una tabla acción → roles que usan el registro y el renderer (para mostrar u ocultar); el control real es el del main.
- **Emisor confiable** (deuda 001/R26) dentro de esta spec: antes de que existan canales con rol.
- **Navegación sin router** → ADR 0008: máquina de estados en `app-shell` (6 pantallas, sin URLs); sin dependencia nueva (/analyze A1).
- **Archivo de soporte con huella, no contraseña** → ADR 0007 (decisión del usuario, 2026-12-14, /analyze A6).
- **Cuenta de fallos:** vuelve a 0 con un acierto o al terminar la espera (decisión del usuario, 2026-12-14, /analyze A10).
- **Límite de 3 perfiles activos** (decisión del usuario, 2026-12-14, /analyze A12).
- **Vista de diseño aparte** (`vite.design.config.ts`, `src/renderer/design-preview/`): `evaluate.mjs` necesita una página servida sin Electron; se compila con un `window.api` falso y nunca entra al bundle de la app (el test de empaquetado lo comprueba).
- **El admin no puede desactivarse, quitarse el rol ni restablecerse a sí mismo** desde Usuarios: evita perder la sesión a media operación; otro admin sí puede. Ya está en CA7 (decisión del usuario, 2026-12-14, /analyze A7).
- **Nombres únicos entre todos los perfiles** (también desactivados): la bitácora no queda ambigua.
- **Pantalla inicial del empleado:** «Mi contraseña» con un aviso de que las secciones del negocio llegan después (no hay más secciones aún; sin prometer acciones).
- **Cobertura de riesgos de la spec:** RS2.a, RS2.b, RS3.a, RS3.b, OB1.a y OB1.b dentro; RS1.a y RS1.b fuera (spec 005 / objetivo 5 y spec propia). `/release` las marca por corrección.

## Impacto en arquitectura
- `docs/architecture.md`: Módulos (auth, users, audit, support, design-preview), Datos
  (entidades Usuario y Evento de auditoría existentes; `install_id`), Backend → Autenticación
  (nombre + contraseña, sin inactividad, ADR 0007), Frontend → Routing (máquina de estados, ADR
  0008), Contrato entre capas (canales nuevos, matriz
  de permisos, emisor confiable).
- `docs/security.md`: Autenticación (identificación por nombre, sesión sin expiración, bloqueo 5
  / 5 min), clasificación (clave privada de soporte: restringida, fuera del equipo del cliente).
- `docs/observability.md`: tabla de auditoría, eventos de log nuevos, estado «en uso».
- `docs/deployment.md`: primer admin en la entrega; procedimiento de soporte; rollback a 0.1.0.

## Riesgos y mitigaciones
- **Los e2e de la 001 cambian de pantalla** (ya no abre la provisional): el helper crea el admin;
  se adaptan en la misma tarea que cambia `app-shell`.
- **scrypt más lento en la PC del taller:** si la entrada supera 2 s allí, se baja N a 2^16 (el
  formato guarda los parámetros; las huellas viejas siguen verificando). Se mide en la prueba
  de actualización.
- **Pérdida de la clave privada de soporte:** sin ella no hay restablecimiento; se documenta su
  respaldo y la rotación (nueva versión con otra clave pública).
- **Quien tenga el `.sqlite` puede quitar triggers o perfiles:** fuera de alcance (RS1); la
  recomendación de BitLocker y cuenta con contraseña es RS1.a.
- **Primer admin creado por la persona equivocada:** se mitiga con el paso de entrega.
- **Spec grande:** riesgo de rondas extra en `/analyze`; las tareas se agrupan por historia.
