---
spec: 005-respaldo-restauracion
status: approved   # aprobado por el usuario 2026-12-23 (corregido tras /analyze)
constitution_version: 1.0.0
created: 2026-12-23
---

# Plan · 005 Respaldo y restauración

> La constitución sigue en `draft`: este Constitution Check se hizo contra la versión 1.0.0 sin aprobar.

## Enfoque técnico
Un servicio de **respaldos** en el main hace las tres operaciones (diaria, a USB y restaurar), una a la
vez. Toda copia se escribe con nombre provisional, se comprueba y solo entonces recibe su nombre. Para
restaurar, el archivo se copia aparte, se valida y se migra; después, con el resto del programa detenido,
se respalda lo actual, se une la bitácora y se publica sobre la base viva en una sola transacción de SQLite (ADR 0009). No hay migración ni
dependencias nuevas: lo poco que hay que recordar va en `app_meta`. Las pantallas siguen c2 y su
"Pendiente del evaluador". Lo delicado se comprobó con pruebas de concepto el 2026-12-23.

## Constitution Check
| Principio | Resultado | Justificación / ajuste | Cómo se verifica |
|---|---|---|---|
| P1 Ninguna implementación sin spec aprobada | ✅ | Spec 005 y `design.md` aprobados | manual: `python .ai/bin/aidd.py drift` en `/review` |
| P2 Test primero | ✅ | Cada tarea de comportamiento empieza por su test | manual: orden de tareas en `/implement` |
| P3 Dependencias verificadas y registradas | ✅ | Ninguna dependencia nueva | test: `test/repo/dependencies.test.ts` |
| P4 Secretos fuera del repositorio | ✅ | La spec no maneja secretos | test: `gitleaks detect` en CI |
| P5 Arquitectura con ADR | ✅ | ADR 0009: restaurar en caliente y uso de `powershell.exe` | manual: `/analyze` y `/review` |
| P6 Entrega solo con aprobación humana | ➖ | Lo aplica `/release` | — |
| P7 Respaldo antes de cambiar la base | ✅ | Restaurar exige antes un respaldo comprobado; el de migrar no cambia; se añade el manual | test: `restore-service.test.ts` y `migrator.test.ts` |
| P8 Migraciones versionadas y compatibles | ✅ | Sin migración; un respaldo antiguo pasa por el mismo migrador | test: `backup-file.test.ts` con `schema-1` a `schema-4` |
| P9 Autorización en el proceso main, por rol | ✅ | Permiso `backups.manage` (admin). Los dos canales de primer arranque son públicos y se niegan, con registro, si ya hay perfiles | test: `access.test.ts` y `backups-channels.test.ts` · e2e: `access.e2e.ts` |
| P10 Entrada validada, consultas parametrizadas | ✅ | zod estricto; ningún canal acepta rutas; `ATTACH` no se usa | lint: regla de SQL · test: `backups-channels.test.ts` |
| P11 Electron endurecido | ✅ | Los diálogos de archivos los abre el main; siete funciones más en la lista cerrada | e2e: `security.e2e.ts` |
| P12 100 % offline | ✅ | No se copia a carpetas de red (`\\servidor`) ni a unidades de red, aunque falle la consulta del disco | test: `disk.test.ts` · e2e: `offline.e2e.ts` |
| P13 Dinero en centavos enteros | ➖ | No calcula importes | — |
| P14 Existencias solo por movimientos | ✅ | Se publica la base entera, con sus movimientos; la estructura se compara y ningún trigger puede faltar | test: `restore-service.test.ts` |
| P15 Auditoría de lo que mueve dinero o inventario | ✅ | Copia y restauración se auditan. Al restaurar se unen la bitácora del respaldo y la actual: ningún evento se pierde | test: `restore-service.test.ts` y `backup-service.test.ts` |
| P16 Logs locales sin datos sensibles | ✅ | Solo tipo, motivo y versión; nunca rutas elegidas, nombres ni contraseñas | test: `privacy.test.ts` |
| P17 Sin datos de tarjeta | ➖ | La spec no toca cobros | — |
| P18 Costo cero | ✅ | Sin licencias ni servicios | manual: `/review` |
| P19 Vulnerabilidades y modelo de amenazas | ✅ | Modelo abajo. `pnpm audit` del 2026-12-23: ninguna alta ni crítica (3 moderadas y 1 baja, de desarrollo) | test: SCA en CI |
| P20 Contrato entre renderer y main | ✅ | Canales y esquemas solo en `src/shared` | test: `pnpm typecheck` · e2e: `security.e2e.ts` |
| P21 Accesibilidad y teclado | ✅ | Copiar y restaurar sin ratón; el diálogo de Windows también se usa con teclado | e2e: `backups.e2e.ts` sin ratón y con axe |
| P22 La interfaz usa solo el sistema de diseño | ✅ | Sin tokens nuevos; la primera tarea ajusta la Barra en `system.md` | lint: stylelint · test: `evaluate.mjs` con los dos `criterios*.json` |

## Cambios por módulo
| Módulo | Cambio | Riesgo |
|---|---|---|
| `docs/design/system.md`, `docs/design/system.html`, `src/renderer/styles/base.css` | Barra para cuatro secciones; «Renglón de respaldo» y «Cuenta de restauración» | medio: la Barra está en todas las pantallas |
| `src/main/db/backup.ts` | Tipo en el nombre, copia provisional → comprobada → definitiva, lista y rotación | alto |
| `src/main/db/migrator.ts` | `backupsDir` opcional: migrar la copia preparada no genera otro respaldo | medio |
| `src/main/support/support-reset.ts` | Su respaldo lleva su propio tipo | bajo |
| `src/main/backups/backup-service.ts` (nuevo) | Diario, a USB, estado y turno único | alto |
| `src/main/backups/backup-file.ts` (nuevo) | Copiar aparte, validar y resumir un archivo | alto |
| `src/main/backups/restore-service.ts` (nuevo) | Contraseña, espera, respaldo previo y unión de la bitácora | alto |
| `src/main/backups/publish.ts` (nuevo), `test/fixtures/publish-child.mjs` (nuevo) | Publicar sobre la base viva: función sin alias ni imports de Vite, que el proceso del test ejecuta tal cual | alto |
| `src/main/backups/disk.ts` (nuevo) | Disco físico de una carpeta, espacio libre y motivo de cada falla | medio |
| `src/main/ipc/channels/backups.ts` (nuevo), `src/main/ipc/registry.ts`, `src/main/bootstrap.ts`, `src/main/index.ts` | Canales, modo exclusivo al restaurar, diálogos y reloj diario | alto |
| `src/shared/access/policy.ts`, `src/shared/ipc/channels.ts`, `src/shared/schemas/backups.ts` (nuevo), `src/preload/index.ts` | Permiso, 7 canales, esquemas y API | medio |
| `src/renderer/backups/` (nuevo): `backups-screen.tsx`, `restore-screen.tsx`, `backup-text.ts`, `backup-notice.tsx` | Pantallas, textos y aviso del catálogo | medio |
| `src/renderer/app/app-shell.tsx`, `src/renderer/app/ipc.ts`, `components/app-bar.tsx`, `auth/setup-admin-screen.tsx`, `auth/login-screen.tsx`, `catalog/catalog-screen.tsx` | Sección `Alt+P`, primer arranque, mensaje al entrar y aviso | medio |
| `src/renderer/audit/audit-text.ts`, `src/renderer/design-preview/main.tsx` | Textos de la bitácora; vistas nuevas | bajo |
| `e2e/backups.e2e.ts` (nuevo); `access`, `offline`, `security` y `auth`; `src/main/privacy.test.ts`; `test/fixtures/schema-4.sqlite` (nuevo) | Flujos y datos | medio |
| `docs/architecture.md`, `docs/security.md`, `docs/observability.md`, `docs/deployment.md`, `docs/roadmap.md`, `.ai/project.yaml` | Ver Impacto en arquitectura | bajo |

## Contratos y datos

### Archivos
| Tipo | Nombre | Se borra solo |
|---|---|---|
| Diario | `refaccionaria-AAAAMMDD-HHmmss-esquema-N-diario.sqlite` | los que pasan de 30 |
| Antes de actualizar | el actual, sin sufijo | nunca |
| Antes de restaurar | `…-antes-de-restaurar.sqlite` | nunca |
| Antes de un restablecimiento de soporte | `…-antes-de-soporte.sqlite` (hasta 0.4.1, sin sufijo) | nunca |
| Copia en USB | `Refaccionaria AAAA-MM-DD HHmmss.sqlite`; si existe, « (2)» | nunca |
| Provisional | el nombre final con `.parcial` | al terminar y al abrir el programa, solo en `backups/` |
| Preparado para restaurar | `data/restaurar.tmp` (y sus `-wal`, `-shm`) | al cancelar, terminar, salir y abrir |

La lista y la rotación solo miran nombres con ese formato exacto: cualquier otro archivo de la carpeta se ignora.

### `app_meta` (sin migración)
| Clave | Contenido | Al restaurar |
|---|---|---|
| `backup_created_at`, `backup_kind`, `backup_by` | fecha, tipo y quién, escritos **dentro** de cada copia | se quitan |
| `usb_copy_last` | `{at, by}` de la última copia en USB | queda la de esta PC |
| `restore_attempts` | `{count, until}`: fallos de contraseña al restaurar | se pone a cero |
| `install_id`, `support_nonces_used` | los de la 002 | queda el código de esta PC; los usados se unen (CA12) |

En una PC nueva, si el archivo es una copia en USB (`backup_kind`), esa pasa a ser la última; si no, se conserva la que traiga. La fecha de un respaldo sin
`backup_created_at` sale de su nombre o, si no, del último evento de su bitácora.

### Reglas
- **Diario:** con la base lista y al menos un perfil, después de abrir la ventana; un reloj de un minuto detecta el cambio de día. «Hoy» es la fecha local. Tras una falla no se reintenta hasta abrir otra vez o cambiar de día.
- **A USB:** el main abre el selector de **carpetas** y pone el nombre, así nunca reemplaza nada. Copia provisional → `backup_created_at` → sin WAL → `integrity_check` tras vaciar a disco → nombre final → `usb_copy_last` y evento en una transacción.
- **¿Cuenta como USB?** Solo si el disco físico es distinto al de los datos. Si es el mismo, o Windows no lo dice, la copia se hace, se avisa cuál de los dos casos es y la fecha no cambia. Las carpetas y unidades de red se rechazan por su ruta real, sin depender de esa consulta.
- **Espacio:** se comprueba antes. Para copiar, 1.1 veces la base actual en el destino. Para restaurar, en el disco de los datos, 2.2 veces el archivo elegido más 3.3 veces la base actual: su respaldo previo y lo que crecen la copia preparada y la publicada al unir la bitácora.
- **Validar un archivo,** en este orden: tamaño ≤ 2 GB → copia a `data/` → abre como base → `schema_migrations` es la tabla del programa (si no, `altered`) → versión (más nueva: `newer`) → estructura idéntica → huellas de las migraciones → `integrity_check` y `foreign_key_check` → migrar la copia → al menos un administrador activo (`no-admin`; siempre en el esquema 1) → ningún evento con el identificador de uno actual y otro contenido (si no, `altered`) → contar productos y perfiles. Antes de aceptar la estructura solo se leen el catálogo de SQLite y esa tabla: ninguna expresión del archivo se evalúa.
- **Restaurar:** contraseña → **modo exclusivo** → en PC nueva, volver a comprobar que no hay perfiles → respaldo «antes de restaurar» comprobado (no en PC nueva: no hay información) → en la copia preparada, en una transacción: ajustar `app_meta`, añadir los eventos actuales que no tenga y anexar el de la restauración → publicar → cerrar la sesión → salir del modo exclusivo. Cualquier falla antes de publicar deja todo igual. Si falla desde el respaldo previo en adelante, el `token` deja de valer y la copia preparada se borra (una contraseña incorrecta, la espera o `busy` no lo gastan): reintentar empieza por elegir otra vez el respaldo, así nunca se publica el evento de un intento fallido.
- **Modo exclusivo:** el registro deja de aceptar llamadas (`BUSY`, salvo `app:*`) y espera a que terminen las demás que estaban en curso, también las que calculan contraseñas; hasta entonces no se respalda ni se publica nada. Así ninguna escritura cae entre el respaldo previo y la publicación, ni sobre lo restaurado.
- **Turno único:** copiar, abrir y restaurar toman el mismo turno al empezar, también mientras el selector de Windows está abierto o se comprueba la contraseña; quien llega después recibe `busy` y no espera. La restauración espera como mucho 30 s a las demás llamadas; si no terminan, sale del modo exclusivo sin cambiar nada y responde `busy`. Solo el diario espera su turno.
- **Marco mientras se restaura:** la Barra y los atajos no responden, tampoco `Ctrl+Q`. Cerrar la ventana es seguro: queda lo anterior o lo restaurado.
- **`token`:** vale hasta que se restaura, falla la restauración, se descarta, se abre otro archivo, termina la sesión que lo pidió o se cierra el programa. Después, `expired`: «Vuelve a elegir el respaldo.»
- **Contraseña:** 5 fallos seguidos → 5 minutos de espera, guardada en la base, en los dos casos (con sesión y en PC nueva).
- **Aviso del catálogo:** última copia hace más de 7 días, o ninguna y el administrador más antiguo tiene más de 7 días. También muestra la falla del diario.

### Canales IPC
| Canal | Permiso | Entrada | Salida (`data`) |
|---|---|---|---|
| `backup:overview` | `backups.manage` | — | `{usb: {at, by} \| null, due, today: {at} \| null, dailyFailure: motivo \| null, items: [{file, at, kind, bytes}]}` |
| `backup:copy` | `backups.manage` | — | `ok {name, folder, counts}` · `cancelled` · `busy` · `failed {reason}` |
| `backup:open` | `backups.manage` | `{from: 'list', file}` o `{from: 'file'}` | `ready {token, at, kind, brings, now}` · `cancelled` · `busy` · `rejected {reason}` |
| `backup:restore` | `backups.manage` | `{token, password}` | `ok` · `wrong-password` · `locked {waitSeconds}` · `expired` · `busy` · `failed {reason}` |
| `backup:discard` | `backups.manage` | `{token}` | `null` |
| `setup:open-backup` | público, solo sin perfiles | — | como `backup:open`, sin `now`; + `not-allowed` |
| `setup:restore` | público, solo sin perfiles | `{token, name, password}` | como `backup:restore`; + `not-allowed` |

- `IpcErrorCode` gana `BUSY`: «Se está restaurando un respaldo. Espera un momento.» `busy` (otra copia o restauración en curso): «Hay una copia en curso. Espera a que termine e inténtalo de nuevo.»
- `setup:*` con perfiles creados responde `not-allowed` y deja `access.denied` en la bitácora con `{channel, reason: 'profiles-exist'}`, como los demás rechazos.
- `counts` es `yes`, `same-disk` o `unknown-disk`.
- `file` debe estar en la lista que ve el main; no se aceptan rutas. `token` es de un solo uso y vale para el archivo preparado.
- `brings` y `now` son `{products, users}` (activos e inactivos).
- Motivos al copiar: `no-space`, `read-only`, `disconnected`, `network`, `unknown`. Al abrir: `too-big`, `not-backup`, `damaged`, `altered`, `newer`, `no-admin`, `no-space`, `unreadable`.

### Qué ve cada rol
| Pantalla / elemento | admin | empleado | Test |
|---|---|---|---|
| «Respaldos» `Alt+P`, copiar, restaurar y avisos | ✓ | — (no están en el DOM; el atajo no hace nada) | e2e `access.e2e.ts` |
| «Restaurar un respaldo» en el primer arranque | solo sin perfiles | — | e2e `backups.e2e.ts` |
| Llamar los canales `backup:*` desde la consola | permitido | `FORBIDDEN` y bitácora | e2e `access.e2e.ts` |

### Pantallas y estados (`design.md`, c2)
| Pantalla | Estados | Accesibilidad medible |
|---|---|---|
| Respaldos | al día · vencida · nunca · copiando · terminada · fallida · diario fallido · sin respaldos | foco inicial en el `h1`; radios en `fieldset`; resultado en `role="status"`, fallas en `role="alert"` |
| Restaurar | listo · contraseña incorrecta · en espera · restaurando · rechazado | foco en la contraseña; tabla con encabezados; `Esc` vuelve al mismo renglón |
| Primer arranque | crear administrador · restaurar en PC nueva | error de nombre o contraseña sin decir cuál falló |
| Catálogo | aviso de copia vencida o de falla del diario | texto, no solo color |

Al terminar la copia: «Copia guardada: … en E:\. Expulsa la USB desde Windows antes de retirarla.» (más
seguro que el texto del acta, «Ya puedes retirar la USB»).

## Estrategia de pruebas
- **Integración con `node:sqlite` y archivos temporales:** `backup.test.ts`, `backup-service.test.ts` (reloj inyectado: cambio de día, 30, fallas), `backup-file.test.ts` (truncado, basura, trigger quitado, trigger añadido, tabla de más, más nuevo, 2 GB con archivo disperso), `restore-service.test.ts` (esquemas 2 a 4, orden, respaldo previo fallido, unión de usados, evento), `disk.test.ts` (lanzador inyectado), `backups-channels.test.ts`, `access.test.ts`, `privacy.test.ts`.
- **Corte a la mitad:** `restore-crash.test.ts` mata un proceso hijo en varios momentos; la base queda íntegra y completa, la anterior o la nueva.
- **Rendimiento:** `backup-performance.test.ts` con 5,000 productos y 100,000 movimientos: diario < 10 s, búsqueda p95 < 300 ms mientras corre, restaurar < 30 s. En CI, el triple.
- **Disco en los e2e:** origen y destino son carpetas del mismo disco. Sin empaquetar, `REFACCIONARIA_TEST_DISK=other` hace que el destino cuente como otro disco, igual que `REFACCIONARIA_USER_DATA`; la app empaquetada la ignora. Lo decide una función de `disk` que recibe el entorno y si la app está empaquetada, con su test en `disk.test.ts`: el ejecutable entregado no se puede manejar desde Playwright.
- **e2e (Electron):** `backups.e2e.ts` sin ratón y con axe, dos pasadas, con carpetas temporales y el selector de Windows sustituido desde el test; `access`, `offline`, `security`.
- **Diseño:** `evaluate.mjs` sobre la vista de diseño: Respaldos con `criterios.json` y Restaurar con `criterios-restaurar.json`; Catálogo y Usuarios con los suyos, por el cambio de la Barra.

## Modelo de amenazas
Flujo: administrador → renderer → preload → registro IPC → servicio de respaldos → archivos (carpeta, USB)
y SQLite. Límites de confianza: renderer → main y **archivo externo → main**. Actores: empleado con la
sesión del administrador abierta; quien encuentra la USB; quien prepara un archivo; renderer comprometido.

| ID | Amenaza (STRIDE) | Categoría OWASP | Componente | Control | Test |
|---|---|---|---|---|---|
| TM1 | Elevación: un empleado copia o restaura | A01:2025 | registro IPC, `policy.ts` | Permiso por canal, con registro | `access.test.ts` · e2e `access.e2e.ts` |
| TM2 | Elevación: usar los canales del primer arranque con perfiles ya creados | A01:2025 | `setup:*` | Se comprueba que no hay perfiles al abrir y otra vez en modo exclusivo; rechazo registrado | `backups-channels.test.ts` |
| TM3 | Suplantación: probar contraseñas con la sesión abierta o con una USB ajena | A07:2025 | `restore-service` | 5 fallos y 5 minutos, guardado en la base | `restore-service.test.ts` |
| TM4 | Manipulación: base alterada con triggers, vistas o tablas propias | A08:2025 | `backup-file` | Estructura idéntica a la de las migraciones, comparada antes de evaluar nada del archivo; copia aislada | `backup-file.test.ts` |
| TM5 | Manipulación: el renderer pide leer o escribir una ruta cualquiera | A01:2025 | canales | Ningún canal acepta rutas; nombre contra la lista; diálogos en el main | `backups-channels.test.ts` |
| TM6 | DoS: archivo enorme, truncado o disco lleno | A10:2025 | `backup-file`, `disk` | Tope de 2 GB, espacio comprobado, provisionales que se limpian | `backup-file.test.ts` · `backup-service.test.ts` |
| TM7 | Manipulación: restaurar para reutilizar un restablecimiento de soporte | A08:2025 | `restore-service` | Los usados se unen | `restore-service.test.ts` |
| TM8 | Repudio: restaurar para borrar el rastro | A09:2025 | `restore-service` | La bitácora actual se une a la restaurada, con su evento; respaldo previo que no se borra solo | `restore-service.test.ts` |
| TM9 | Divulgación: la USB se lee sin el programa | A04:2025 | copia | Riesgo aceptado (RS1.b fuera de alcance); se advierte antes de copiar | e2e `backups.e2e.ts` |
| TM10 | Divulgación: rutas, nombres o contraseñas en el log o la bitácora | A09:2025 | servicio, logger | Solo tipo, motivo y versión | `privacy.test.ts` |
| TM11 | Manipulación: inyectar órdenes al consultar el disco | A05:2025 | `disk` | Ruta fija del sistema, sin shell; solo una letra A–Z validada | `disk.test.ts` |
| TM12 | Manipulación: una operación en curso escribe entre el respaldo previo y la publicación, o sobre lo restaurado | A08:2025 | `registry`, `restore-service` | Modo exclusivo que espera a las llamadas en curso | `restore-service.test.ts` · `registry.test.ts` |

Casos de abuso de la spec → TM1, TM2 y TM5 (CA11), TM3 (CA7, CA10), TM4, TM6 y TM7 (CA12), TM8 y TM12 (CA8, CA14). Fuera del
modelo: quien edita los **datos** de una USB sin cifrar y logra que un administrador la restaure, o quien
modifica la carpeta de datos con acceso a la cuenta de Windows (RS1).

## Trazabilidad
| Criterio de aceptación | Cambio(s) | Test(s) |
|---|---|---|
| CA1: diario, uno por día, 30 | `backup-service`, `backup` | `backup-service.test.ts` · `backup.test.ts` · e2e `backups.e2e.ts` |
| CA2: el diario falla | `backup-service`, `backup-notice` | `backup-service.test.ts` · e2e `backups.e2e.ts` |
| CA3: última copia y lista | `backup:overview`, `backups-screen` | `backup-service.test.ts` · e2e `backups.e2e.ts` · evaluate.mjs con `criterios.json` · verificación manual: Respaldos a 1366 y 1920 px contra `candidatos/c2-respaldos.html` y las correcciones del acta |
| CA4: copiar a USB | `backup-service`, `disk` | `backup-service.test.ts` · `disk.test.ts` · e2e `backups.e2e.ts` · verificación manual: con una USB real, en T095 |
| CA5: la copia falla | `backup-service`, `disk`, `backup-text` | `backup-service.test.ts` · `backup-file.test.ts` (parcial rechazado) · verificación manual: retirar la USB a la mitad, en T095 |
| CA6: recordatorio de 7 días | `backup-service`, `backup-notice` | `backup-service.test.ts` · e2e `backups.e2e.ts` · e2e `access.e2e.ts` |
| CA7 (abuso): resumen y contraseña | `restore-service`, `restore-screen` | `restore-service.test.ts` · e2e `backups.e2e.ts` · evaluate.mjs con `criterios-restaurar.json` · verificación manual: Restaurar a 1366 y 1920 px contra `candidatos/c2-restaurar.html` |
| CA8: respaldo previo y todo o nada | `restore-service` | `restore-service.test.ts` · `restore-crash.test.ts` · e2e `backups.e2e.ts` |
| CA9: versiones anteriores y más nuevas | `backup-file`, `migrator` | `restore-service.test.ts` · `backup-file.test.ts` |
| CA10 (abuso): PC nueva | `setup:*`, `setup-admin-screen` | `restore-service.test.ts` (la espera sigue al reabrir) · `backups-channels.test.ts` · e2e `backups.e2e.ts` |
| CA11 (abuso): solo el administrador | `policy.ts`, canales | `access.test.ts` · e2e `access.e2e.ts` |
| CA12 (abuso): archivos malos; soporte usado | `backup-file`, `restore-service` | `backup-file.test.ts` · `restore-service.test.ts` |
| CA13: advertencia sin cifrar | `backups-screen` | e2e `backups.e2e.ts` · evaluate.mjs con `criterios.json` |
| CA14: bitácora | `backup-service`, `restore-service`, `audit-text` | `backup-service.test.ts` · `restore-service.test.ts` · `audit-text.test.ts` · `privacy.test.ts` |
| TM1: copiar o restaurar sin permiso | `policy.ts` | `access.test.ts` |
| TM2: canales del primer arranque | `setup:*` | `backups-channels.test.ts` |
| TM3: probar contraseñas | `restore-service` | `restore-service.test.ts` |
| TM4: base alterada | `backup-file` | `backup-file.test.ts` |
| TM5: rutas desde el renderer | canales | `backups-channels.test.ts` |
| TM6: tamaño y espacio | `backup-file`, `disk` | `backup-file.test.ts` · `backup-service.test.ts` |
| TM7: soporte reutilizado | `restore-service` | `restore-service.test.ts` |
| TM8: borrar el rastro | `restore-service` | `restore-service.test.ts` |
| TM9: USB sin cifrar | `backups-screen` | e2e `backups.e2e.ts` |
| TM10: datos en el log | servicio | `privacy.test.ts` |
| TM11: órdenes al consultar el disco | `disk` | `disk.test.ts` |
| TM12: escrituras simultáneas | `registry`, `restore-service` | `registry.test.ts` · `restore-service.test.ts` |
| RNF: tiempos con 5,000 productos y 100,000 movimientos | `backup-service`, `restore-service` | `backup-performance.test.ts` |
| RNF: avance visible y una operación a la vez | turno único, pantallas | `backup-service.test.ts` · e2e `backups.e2e.ts` |
| RNF: WCAG 2.2 AA, teclado y anuncios | pantallas | e2e `backups.e2e.ts` con axe y sin ratón |
| RNF: sin red | `disk` | `disk.test.ts` · e2e `offline.e2e.ts` |
| RNF: actualizar desde v0.4.1 conserva datos y respaldos | — | `backup.test.ts` (nombres antiguos en la lista) · verificación manual: instalar sobre v0.4.1 (prueba de entrega) |

## Observabilidad
- **Logs nuevos** (`operationId`, `actorId` si hay sesión, `kind`, `reason`, `schemaVersion`): `backup.created`, `backup.failed`, `backup.usb.created`, `backup.usb.failed`, `backup.rotated`, `restore.done`, `restore.rejected`, `restore.failed`, `restore.locked`.
- **Eventos de auditoría.** La base solo admite `ok` y `rechazado`: una falla es `rechazado` con su `reason`.
  - `backup.daily` (solo fallas; actor «programa»): `{reason}`.
  - `backup.usb-copied`: `{backupAt, counts}` o `{reason, backupAt}`: la copia a medias ya tiene fecha. Cancelar el selector no genera evento.
  - `backup.restored`: `{backupAt, kind, from: 'pc' | 'archivo', newEquipment?}`, dentro de lo restaurado; rechazos y fallas con `{reason, backupAt?}`, en la base actual. `backupAt` va siempre que se conozca (contraseña, espera, más nuevo, falla al publicar); si no, el texto dice «de fecha desconocida».
  - Una falla al escribir el evento de un diario fallido solo queda en el log: con el disco lleno no hay dónde.
  - Tests en la fila CA14.
- **Métricas y alertas:** «Último respaldo externo > 7 días» de `docs/observability.md` pasa a en uso.
- **Verificación tras la entrega:** abrir la app, ver el diario de hoy en «Respaldos», copiar a una USB y ver el evento en «Bitácora».

## Rollout
- Feature flag: no aplica; un solo equipo y una versión completa.
- Orden de despliegue: un instalador (v0.5.0), sin migración.
- Compatibilidad: 0.4.1 lee la misma base; ignora las claves nuevas y muestra los eventos nuevos con su nombre interno.
- Rollback: reinstalar v0.4.1, sin restaurar nada. Los respaldos ya hechos siguen en su carpeta.
- Métricas a vigilar tras el deploy: `backup.failed`, `restore.failed`, `ipc.failed` y `app.fatal` en el log local.

## Decisiones (→ ADR si son arquitectónicas)
- **Publicar en caliente con la copia en línea de SQLite**, frente a sustituir el archivo y reiniciar → ADR 0009. Prueba de concepto del 2026-12-23: 52 MB en 0.4 s; cortada en cinco momentos, siempre íntegra.
- **Comparar la estructura completa** del archivo → ADR 0009. Prueba de concepto: coincide con las bases de v0.1.0 a v0.3.0 y detecta un trigger quitado.
- **Preguntar a Windows por el disco físico** → ADR 0009. Prueba de concepto: 0.8 a 1 s, sin ser administrador. Falta probarlo con una USB real (T095).
- **Elegir carpeta, no archivo:** el programa pone el nombre y no hay forma de reemplazar una copia.
- **Una sola cuenta de fallos** al restaurar, también con sesión abierta: amplía CA7 con la espera de CA10.
- **Modo exclusivo desde antes del respaldo previo** (A2, A3): pausar solo al publicar dejaría escrituras fuera de las dos copias.
- **Unir la bitácora** en vez de volver a la de esa fecha (decisión del usuario, 2026-12-23; A6): cumple P15 sin excepción.
- **Si Windows no dice el disco, la copia no cuenta** (A10), frente a comparar letras: un recordatorio de más es mejor que uno de menos.
- **Tipo propio para los respaldos de soporte:** los distingue CA3; llamarlos «antes de actualizar» sería falso.
- **Una sola spec**, aunque pase de 10 criterios (aprobada así por el usuario, 2026-12-23): respaldar sin poder restaurar no se entrega.

## Impacto en arquitectura
- ADR nuevo: [0009](../../adr/0009-restauracion-en-caliente.md).
- `docs/architecture.md`: módulo Main · respaldos, modo exclusivo del registro y código `BUSY`, nombres de archivo, claves de `app_meta`, canales (27 → 34), sección «Respaldos», `powershell.exe` en dispositivos locales.
- `docs/security.md`: respaldos como superficie con validación; RS1.a mitigada en el programa; RS1.b sigue pendiente.
- `docs/observability.md`: eventos, logs y aviso en uso. `.ai/project.yaml`: `backup_copy` y `backup_restore`.
- `docs/deployment.md`: RD1.b y RD2.a; rollback de 0.5.0 a 0.4.1; restaurar desde la pantalla.
- `docs/roadmap.md` → Pendientes: la Barra no admite una quinta sección a 1366 px (objetivo 3).

## Riesgos y mitigaciones
- **Restaurar mal destruye datos reales:** respaldo previo comprobado, publicación en una transacción y test que corta el proceso.
- **Una USB que miente o se retira:** vaciar a disco, comprobar leyendo y pedir que se expulse; ninguna app puede garantizar más.
- **`powershell.exe` bloqueado o lento:** 5 s de tope; la copia se hace, pero no cuenta y se avisa. Si una PC lo bloquea siempre, el recordatorio no se quita: se vería en la prueba de entrega.
- **La Barra cambia en todas las pantallas:** se vuelve a medir el Catálogo y Usuarios.
- **Tamaño:** cerca de 40 archivos; las tareas van de archivos a servicio, canales y pantallas, con los tests en verde en cada bloque.
