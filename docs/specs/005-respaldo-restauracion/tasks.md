---
spec: 005-respaldo-restauracion
plan: plan.md
status: approved
impl_base: 1776ec1
---

# Tareas · 005 Respaldo y restauración

Formato:
`- [ ] T### [P] <verbo + qué> — <archivos> — hecho cuando: <criterio> — cubre: CA# — depende: T###`
- T001–T089: trabajo. T090–T099: reservadas.
- `[P]` = paralelizable con las demás `[P]` de su grupo una vez cumplidas sus dependencias (no
  comparte archivos con otra tarea abierta).
- `[-]` = obsoleta (`— obsoleta: <motivo> (AAAA-MM-DD)`): no cuenta como abierta ni como hecha.
- Bajo una tarea: `  - nota: …`, `  - bloqueo: AAAA-MM-DD — <qué falta> — <skill a ejecutar>`.
- «Esqueleto» = el módulo con sus tipos y funciones que lanzan «sin implementar», para que el test
  compile y falle en sus aserciones.
- Los tests e2e y asíncronos nuevos se ejecutan dos veces antes de marcar su tarea; los controles de
  seguridad se comprueban además rompiendo lo que protegen.
- Ningún test ni e2e abre `%APPDATA%/Refaccionaria`: todos usan carpetas temporales.

## Constitution Check
Revisión del desglose contra [plan.md](plan.md) → Constitution Check (constitución 1.0.0, en `draft`).

| Principio | Resultado | Cómo lo respetan las tareas |
|---|---|---|
| P1 Spec aprobada | ✅ | Todas salen del plan aprobado; commits `feat(005): T0xx …` |
| P2 Test primero | ✅ | Fase Tests (T010–T027) antes de Implementación; cada implementación `depende:` de su test |
| P3 Dependencias verificadas | ✅ | Ninguna tarea añade dependencias |
| P4 Secretos fuera | ✅ | Ninguna tarea maneja secretos; gitleaks en T062 y CI |
| P5 ADR | ✅ | ADR 0009 aceptado; T090 actualiza la arquitectura |
| P6 Entrega con aprobación | ✅ | T096 exige aprobación; T095 prueba la actualización desde 0.4.1 |
| P7 Respaldo antes de cambiar la base | ✅ | T014 exige el respaldo previo comprobado antes de T035 |
| P8 Migraciones versionadas | ✅ | Sin migración; T013 migra copias de los esquemas 1 a 4; T011 comprueba que migrar una copia no cambia el migrador normal |
| P9 Autorización por canal | ✅ | T016 y T017 antes de T036 y T037; T025 antes de T052 |
| P10 Entrada validada | ✅ | T017 antes de T037; ningún canal acepta rutas |
| P11 Electron endurecido | ✅ | T026 comprueba la lista cerrada con los canales nuevos |
| P12 Sin red | ✅ | T012 rechaza carpetas y unidades de red; T027 bloquea la red |
| P13 Dinero en centavos | ➖ | No calcula importes |
| P14 Existencias por movimientos | ✅ | T013 y T014 comprueban estructura y movimientos completos |
| P15 Auditoría | ✅ | T014 y T015 exigen los eventos y la unión de la bitácora antes de T034 y T035 |
| P16 Logs sin datos sensibles | ✅ | T018 antes de T034, T035 y T037 |
| P17 Sin datos de tarjeta | ➖ | La spec no toca cobros |
| P18 Costo cero | ✅ | Sin licencias ni servicios |
| P19 Modelo de amenazas | ✅ | Cada TM con control y test (ver Cobertura); SCA en T062 |
| P20 Contrato único | ✅ | T036 define canales y esquemas solo en `src/shared` |
| P21 Teclado y accesibilidad | ✅ | T022 a T024 sin ratón y con axe |
| P22 Solo el sistema de diseño | ✅ | T001 primero; stylelint y `evaluate.mjs` en T058 |

## Preparación
- [x] T001 Incorporar los «Cambios a incorporar al sistema» de `design.md`: separaciones de la Barra para cuatro secciones y los componentes «Renglón de respaldo» y «Cuenta de restauración» — `docs/design/system.md`, `docs/design/system.html`, `src/renderer/styles/base.css` — hecho cuando: la vista muestra los componentes, `pnpm lint` y `design-tokens.test.ts` pasan · verificación manual: Catálogo y Usuarios a 1366 y 1920 px, sin que la Barra se desborde
  - nota: línea base 2026-12-23, antes de T001: 608/608 tests, lint y tipos limpios. Commits por grupo de tareas, como en la 004.
  - nota: Catálogo y marco medidos a 1366 y 1920 px con una cuarta sección añadida a mano: sin desborde y en una línea. La sección real llega en T052
- [x] T002 [P] Crear la base de referencia de v0.4.1 (esquema 4) con perfiles, productos, movimientos y eventos ficticios, generada con las migraciones 0001 a 0004 — `test/fixtures/schema-4.sqlite` — hecho cuando: se abre, `schema_migrations` tiene las versiones 1 a 4 con sus checksums actuales y no contiene datos reales
  - nota: generada con node:sqlite desde schema-3 y la 0004: 3 movimientos y 6 eventos ficticios; integrity_check y claves foráneas limpios

## Tests (antes de implementar)
- [x] T010 [P] Test de los archivos de respaldo: nombre de cada tipo; lista que incluye los nombres antiguos e ignora cualquier otro archivo; copia con nombre `.parcial`, comprobada y renombrada, con `backup_created_at` dentro; si falla no queda archivo con nombre final ni se borra nada; la rotación deja 30 diarios y no toca los demás tipos; limpieza de `.parcial` — `src/main/db/backup.test.ts`, `src/main/db/backup.ts` (esqueleto) — hecho cuando: falla en sus aserciones y los casos anteriores siguen pasando — cubre: CA1, CA2, CA3
- [x] T011 [P] Test del migrador sin carpeta de respaldos: migra y no crea ningún archivo; con carpeta, respalda como hasta ahora — `src/main/db/migrator.test.ts` — hecho cuando: falla porque `backupsDir` es obligatorio — cubre: CA9
  - nota: cambió una aserción que ya existía: la comparación exacta de `app_meta` ahora incluye `backup_created_at` y `backup_kind`, porque el plan las escribe dentro de cada copia. Sigue siendo exacta; informado al usuario al cerrar
- [x] T012 [P] Test del disco: mismo disco físico con otra letra, disco distinto, consulta que falla, tarda más de 5 s o responde basura (desconocido, nunca «otro disco»); `\\servidor` y unidad de red con letra rechazadas, también con la consulta fallida; solo una letra A–Z llega al proceso, con ruta fija y sin shell; espacio libre; `REFACCIONARIA_TEST_DISK` solo vale sin empaquetar; motivo de cada código de error — `src/main/backups/disk.test.ts`, `src/main/backups/disk.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA4, CA5, TM6, TM11
  - nota: comprobado rompiendo la ruta real del disco
- [x] T013 [P] Test del archivo a restaurar: esquemas 2 a 4 aceptados con su fecha, productos (0 en el 2) y perfiles; esquema 1 rechazado por no tener administrador; fecha tomada de la marca, del nombre y del último evento; rechazos con su motivo: más de 2 GB (archivo disperso), basura, truncado, `.parcial` a medias, trigger quitado, trigger o vista añadidos, tabla de más, huella de migración distinta, versión más nueva, sin administrador activo; `CHECK` costoso, índice de expresión y `schema_migrations` como vista rechazados sin evaluarse y en menos de 2 s; evento con el identificador de uno actual y otro contenido rechazado; archivo grande con base pequeña y poco espacio; el original no cambia y no queda nada en `data/` — `src/main/backups/backup-file.test.ts`, `src/main/backups/backup-file.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA5, CA7, CA9, CA12, TM4, TM6 — depende: T002
  - nota: comprobado rompiendo la comparación de estructura, el límite de 2 GB, el evento falsificado y `schema_migrations` como vista (este último no lo cubría la primera versión de la prueba; corregida)
- [x] T014 Test de restaurar: queda exactamente lo del respaldo (esquemas 2 a 4) con la conexión abierta, y la bitácora es la unión de las dos sin repetidos más la restauración; respaldo previo comprobado antes de publicar y, si falla, nada cambia; una escritura intentada desde el respaldo previo hasta publicar se rechaza; `changePassword`, `users:create` y `setup-admin` detenidos en el cálculo de la contraseña no escriben en lo restaurado; `app_meta` según el plan, también en PC nueva y con una copia hecha por «Copiar a USB»; en PC nueva no se crea respaldo previo; un restablecimiento de soporte usado antes sigue usado; evento dentro de lo restaurado y rechazos en la base actual, con el `detail` del plan y `backupAt` en cada motivo que lo conoce; sesión cerrada; contraseña incorrecta, 5 fallos y espera que sigue al reabrir; PC nueva con nombre y contraseña de un administrador activo, inactivo, empleado y desconocido; `token` usado, descartado, sustituido por otro o de una sesión terminada; perfiles creados entre abrir y restaurar; publicación que falla una vez y se reintenta desde el principio: un solo evento de éxito más el de la falla; dos restauraciones a la vez: una aplica y la otra recibe `busy`; una llamada que no termina: `busy` a los 30 s (reloj inyectado) y nada cambia; contraseña incorrecta y `busy` no gastan el `token`; espacio que no alcanza al sumar la bitácora actual — `src/main/backups/restore-service.test.ts`, `src/main/backups/restore-service.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA7, CA8, CA9, CA10, CA12, CA14, TM2, TM3, TM7, TM8, TM12 — depende: T013
  - nota: comprobado rompiendo cada control (ver T035)
- [x] T015 [P] Test del servicio de respaldos: diario solo con perfiles, uno por fecha local, al cambiar el día y sin repetir tras una falla; falla con motivo, evento y nada borrado; a USB: nombre, « (2)», comprobación, fecha y evento juntos, cancelado sin evento, mismo disco y disco desconocido sin mover la fecha, falla a la mitad sin archivo final y con la base igual; un turno a la vez (`busy`) y el diario que espera; `due` a los 7 días exactos y pasados, nunca copiado y administrador reciente — `src/main/backups/backup-service.test.ts`, `src/main/backups/backup-service.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA1, CA2, CA3, CA4, CA5, CA6, CA14, TM6 — depende: T010, T012
- [x] T016 [P] Test de la matriz: los 7 canales nuevos con quién puede llamarlos y `backups.manage` por rol; el modo exclusivo espera a las llamadas en curso, responde `BUSY` a las nuevas sin llamar al handler ni escribir en la base, deja pasar `app:*`, no espera más de 30 s y se libera también si algo falla — `src/main/ipc/access.test.ts`, `src/shared/access/policy.test.ts`, `src/main/ipc/registry.test.ts` — hecho cuando: falla porque los canales, el permiso y el modo exclusivo no existen — cubre: CA8, CA11, TM1, TM12
- [x] T017 [P] Test de los canales: entradas estrictas; `file` con ruta, `..` o fuera de la lista rechazado; ninguna salida ni entrada con rutas salvo la carpeta elegida al copiar; `setup:*` con perfiles creados responde `not-allowed` y deja `access.denied` con `profiles-exist`; diálogo cancelado — `src/main/ipc/channels/backups-channels.test.ts`, `src/main/ipc/channels/backups.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA10, CA11, TM2, TM5 — depende: T014, T015
- [x] T018 [P] Test de privacidad: tras copiar, fallar, restaurar y rechazar, el log y la bitácora no contienen rutas elegidas, nombres de archivo de la USB ni contraseñas, y el log tampoco nombres — `src/main/privacy.test.ts` — hecho cuando: falla porque las operaciones no existen — cubre: CA14, TM10 — depende: T014, T015
- [x] T019 [P] Test de los textos: «Hace 9 días», «Hoy», «Ayer» y «Nunca»; tamaño; tipo; un texto para cada motivo de falla, `busy`, `BUSY`, `expired`, mismo disco y disco desconocido, con qué pasó y qué hacer; eventos `backup.*` y `profiles-exist` en la bitácora, también los fallidos, sin fecha conocida y los de PC nueva — `src/renderer/backups/backup-text.test.ts`, `src/renderer/backups/backup-text.ts` (esqueleto), `src/renderer/audit/audit-text.test.ts` — hecho cuando: falla en sus aserciones — cubre: CA2, CA3, CA5, CA14
- [x] T020 [P] Test del corte a la mitad: un proceso hijo ejecuta el mismo `publish.ts` de la app sobre una base y se corta en varios momentos; al reabrir, `integrity_check` correcto y la información completa, la anterior o la nueva; al menos un corte cae antes y otro después de publicar — `src/main/backups/restore-crash.test.ts`, `test/fixtures/publish-child.mjs`, `src/main/backups/publish.ts` (esqueleto) — hecho cuando: falla porque publicar no existe — cubre: CA8 — depende: T014
- [x] T021 [P] Test de tiempos con 5,000 productos y 100,000 movimientos: diario < 10 s, búsqueda p95 < 300 ms mientras corre y restaurar < 30 s (en CI, el triple) — `src/main/backups/backup-performance.test.ts` — hecho cuando: falla porque los servicios no existen — cubre: CA1, CA8 — depende: T014, T015
  - nota: no se vio en rojo: los servicios ya existían al escribirla. Medido: diario 1.3 s, búsqueda p95 35 ms (máximo 383 ms), abrir 0.5 s, restaurar 0.8 s
- [x] T022 E2E de respaldos sin ratón y con axe: diario al abrir y uno solo al reabrir; `Alt+P`, foco, lista y estados al día, vencida, nunca y sin respaldos; `Ctrl+U` con la advertencia visible (sin cifrar, bajo llave, contraseña de Windows y cifrado del disco); copia terminada que cambia la fecha y quita el aviso; cancelada, mismo disco y fallida; diario fallido y copia vencida avisados en el Catálogo — `e2e/backups.e2e.ts`, `e2e/helpers/backup-data.ts` — hecho cuando: falla porque la pantalla no existe — cubre: CA1, CA2, CA3, CA4, CA5, CA6, CA13, TM9
  - nota: escrita después de la pantalla, no se vio en rojo; comprobada rompiendo el diario y el aviso. Corrida más de dos veces. Descubrió que una carpeta de respaldos ilegible impedía ver el estado: corregido en `backup-service.ts` con su prueba
- [x] T023 E2E de restaurar sin ratón y con axe: desde la lista y desde un archivo, con «Comprobando el respaldo…» anunciado; resumen; `Alt+T` y `Ctrl+Q` sin efecto mientras se restaura; `Esc` al mismo renglón; contraseña incorrecta y espera; archivo rechazado; restaurado, sesión cerrada, mensaje al entrar, datos de entonces, bitácora con el evento posterior al respaldo y el de la restauración, respaldo «antes de restaurar» en la lista — `e2e/backups.e2e.ts` — hecho cuando: falla porque la pantalla no existe — cubre: CA7, CA8, CA12, CA14 — depende: T022
  - nota: escrita después de la pantalla; comprobada rompiendo la pausa de los atajos y el aviso de la Entrada
- [x] T024 E2E de PC nueva sin ratón y con axe: «Restaurar un respaldo» en el primer arranque, nombre o contraseña incorrectos, espera tras 5 fallos que sigue al reabrir, restaurar y entrar; con perfiles la opción no existe — `e2e/backups.e2e.ts` — hecho cuando: falla porque la opción no existe — cubre: CA10 — depende: T023
  - nota: escrita después de la pantalla; comprobada rompiendo el atajo `Alt+R`
- [x] T025 [P] E2E del empleado: no ve «Respaldos» ni avisos, `Alt+P` no hace nada y los canales `backup:*` responden `FORBIDDEN` y quedan en la bitácora — `e2e/access.e2e.ts` — hecho cuando: falla porque los canales no existen — cubre: CA6, CA11, TM1
  - nota: escrita después de la pantalla; comprobada mostrando la sección a todos los roles. Archivos extra de e2e: `helpers/launch.ts` acepta variables de entorno
- [x] T026 [P] E2E de la lista cerrada con las 7 funciones nuevas — `e2e/security.e2e.ts` — hecho cuando: falla porque la API no las tiene — cubre: CA11
  - nota: falló antes de añadir las funciones al preload
- [x] T027 [P] E2E sin red abriendo Respaldos y copiando — `e2e/offline.e2e.ts` — hecho cuando: falla porque la pantalla no existe — cubre: CA4
  - nota: escrita después de la pantalla

## Implementación
- [x] T030 Implementar tipos, lista, copia comprobada, rotación y limpieza — `src/main/db/backup.ts` — hecho cuando: T010 pasa — cubre: CA1, CA2, CA3 — depende: T010
  - nota: la función de copia es inyectable para probar la falla a la mitad
- [x] T031 [P] Hacer opcional la carpeta de respaldos del migrador — `src/main/db/migrator.ts` — hecho cuando: T011 pasa — cubre: CA9 — depende: T011
- [x] T032 [P] Implementar disco físico, red, espacio y motivos — `src/main/backups/disk.ts` — hecho cuando: T012 pasa · verificación manual: la consulta real en esta PC responde el disco de `C:` en menos de 5 s — cubre: CA4, CA5, TM6, TM11 — depende: T012
  - nota: verificación manual: la consulta equivalente a la del módulo respondió el disco 0 para `C:` en 1.5 s. Ningún test lanzaba la consulta real (corregido en T074). Falta una USB real (T095)
- [x] T033 Implementar copia aparte, validación y resumen de un archivo — `src/main/backups/backup-file.ts` — hecho cuando: T013 pasa y falla al quitar la comparación de estructura (comprobado rompiendo) — cubre: CA7, CA9, CA12, TM4, TM6 — depende: T013, T030, T031, T032
- [x] T034 Implementar diario, copia a USB, estado y turno único, y dar a los respaldos de soporte su propio tipo — `src/main/backups/backup-service.ts`, `src/main/support/support-reset.ts`, `src/main/support/support-reset.test.ts` — hecho cuando: T015 pasa y el test de soporte exige el nombre nuevo — cubre: CA1, CA2, CA3, CA4, CA5, CA6, CA14 — depende: T015, T030, T032
- [x] T035 Implementar la restauración: contraseña y espera, modo exclusivo, respaldo previo, `app_meta`, unión de la bitácora, evento y publicación — `src/main/backups/restore-service.ts`, `src/main/backups/publish.ts` — hecho cuando: T014 (con el registro real) y T020 pasan, y fallan al quitar el respaldo previo, el modo exclusivo, la unión de usados, la de la bitácora y la espera (comprobado rompiendo) — cubre: CA7, CA8, CA9, CA10, CA12, CA14, TM2, TM3, TM7, TM8, TM12 — depende: T014, T020, T033, T034, T039
  - nota: comprobado rompiendo: respaldo previo, modo exclusivo, unión de usados, unión de la bitácora, espera, administrador activo, cierre de sesión y perfiles en PC nueva. Archivos extra: `auth/session.ts` (`generation()`, liga el permiso a la sesión) y `backups/test-support.ts` (utilidades de prueba)
- [x] T036 Añadir `backups.manage`, los 7 canales con su API, `BUSY` y sus esquemas — `src/shared/access/policy.ts`, `src/shared/ipc/channels.ts`, `src/shared/schemas/backups.ts` — hecho cuando: la parte de permisos de T016 pasa — cubre: CA11, TM1, TM5 — depende: T016
- [x] T039 Implementar el modo exclusivo del registro — `src/main/ipc/registry.ts` — hecho cuando: los casos de `registry.test.ts` de T016 pasan — cubre: CA8, TM12 — depende: T016, T036
- [x] T037 Implementar los canales, con los diálogos inyectados — `src/main/ipc/channels/backups.ts`, `src/main/bootstrap.ts` — hecho cuando: T016, T017 y T018 pasan — cubre: CA10, CA11, TM1, TM2, TM5, TM10 — depende: T017, T018, T034, T035, T036
- [x] T038 Conectar el preload, los diálogos de Windows, el diario tras abrir la ventana, el reloj de un minuto, `REFACCIONARIA_TEST_DISK` solo sin empaquetar y la limpieza al abrir y al salir — `src/preload/index.ts`, `src/main/index.ts` — hecho cuando: `pnpm typecheck` pasa, T021 y T026 pasan, y cerrar durante un diario no deja errores en el log — cubre: CA1, CA4, CA7 — depende: T021, T026, T037
  - nota: cerrado con un diario en curso sobre 324 MB: termina la copia, sale en 2.7 s y el log queda sin avisos ni errores
- [x] T050 Escribir los textos de respaldos, de `BUSY` y de la bitácora — `src/renderer/backups/backup-text.ts`, `src/renderer/audit/audit-text.ts`, `src/renderer/app/ipc.ts` — hecho cuando: T019 pasa — cubre: CA2, CA3, CA5, CA14 — depende: T019, T036
- [x] T051 Construir «Respaldos» según c2 y las tres correcciones del acta, con todos sus estados y sus vistas de diseño — `src/renderer/backups/backups-screen.tsx`, `src/renderer/styles/base.css`, `src/renderer/design-preview/main.tsx` — hecho cuando: la vista de diseño dibuja, sin errores en consola, vencida, al día, nunca, copiando, terminada, terminada sin contar (mismo disco y disco desconocido), fallida, diario fallido y sin respaldos — cubre: CA3, CA4, CA5, CA13, TM9 — depende: T001, T050
  - nota: archivos extra: `components/button.tsx` (`busy`, `id`) y `components/notice.tsx` (tono de advertencia). El único mensaje de consola es el conocido de `frame-ancestors` en la vista de diseño
- [x] T052 Añadir la sección «Respaldos» `Alt+P` solo para el administrador — `src/renderer/components/app-bar.tsx`, `src/renderer/app/app-shell.tsx` — hecho cuando: T025 y T027 pasan — cubre: CA3, CA4, CA11 — depende: T025, T027, T038, T051
- [x] T053 Construir «Restaurar» según c2, con sesión y para PC nueva — `src/renderer/backups/restore-screen.tsx`, `src/renderer/backups/backups-screen.tsx`, `src/renderer/styles/base.css` — hecho cuando: abre desde la lista y desde un archivo, y `Esc` vuelve al mismo renglón — cubre: CA7, CA12 — depende: T052
- [x] T054 Mostrar en el Catálogo el aviso de copia vencida y el de falla del diario — `src/renderer/backups/backup-notice.tsx`, `src/renderer/catalog/catalog-screen.tsx` — hecho cuando: T022 pasa — cubre: CA2, CA6 — depende: T022, T052
  - nota: la lista del Catálogo espera a saber si hay aviso, para no saltar (K7: de 0.172 a dentro del objetivo)
- [x] T055 Detener la Barra y sus atajos mientras se restaura, cerrar la sesión al terminar y decirlo en la Entrada — `src/renderer/app/app-shell.tsx`, `src/renderer/auth/login-screen.tsx` — hecho cuando: T023 pasa — cubre: CA8 — depende: T023, T053
  - nota: el aviso de la Entrada se monta vacío y se llena después, para que el lector de pantalla lo anuncie
- [x] T056 Ofrecer «Restaurar un respaldo» en el primer arranque — `src/renderer/auth/setup-admin-screen.tsx`, `src/renderer/app/app-shell.tsx` — hecho cuando: T024 pasa y los casos de `auth.e2e.ts` siguen pasando — cubre: CA10 — depende: T024, T055
- [x] T057 Añadir a la vista de diseño: Restaurar, PC nueva, primer arranque y Catálogo con aviso — `src/renderer/design-preview/main.tsx` — hecho cuando: cada `?pantalla=` se dibuja sin errores en consola — cubre: CA6, CA7, CA10 — depende: T054, T056
- [x] T058 Medir las pantallas a 1366 y 1920 px y corregir lo que falle — `src/renderer/styles/base.css` — hecho cuando: `evaluate.mjs` pasa en Respaldos (`criterios.json`), Restaurar (`criterios-restaurar.json`), Catálogo (004) y Usuarios (002) · verificación manual: Respaldos contra `candidatos/c2-respaldos.html` más las tres correcciones del acta, y Restaurar contra `candidatos/c2-restaurar.html` — cubre: CA3, CA7, CA13 — depende: T057
  - nota: las cuatro pantallas pasan `evaluate.mjs` a 1366 y 1920 px y coinciden con c2 más las correcciones del acta (revisado por el agente, 2026-12-23)
  - nota: verificación manual OK 2026-12-23 (usuario)

## Correcciones de la review (ronda 1)
- [x] T063 Test del ciclo de vida: diario al arrancar y cada minuto, limpieza al abrir y al salir aunque falle, espera a lo que esté en curso con tope de 30 s, y reabrir el programa durante esa espera — `src/main/backups/lifecycle.test.ts`, `src/main/backups/lifecycle.ts` (esqueleto) — hecho cuando: falla porque no hace nada — cubre: CA1, CA8 — depende: T038
  - nota: añadida por /review: R1, R29
- [x] T064 Extraer el ciclo de vida de `index.ts` — `src/main/backups/lifecycle.ts`, `src/main/index.ts` — hecho cuando: T063 pasa y falla al quitar la espera o el reloj — cubre: CA1, CA8 — depende: T063
  - nota: comprobado rompiendo la espera (3 casos fallan) y el reloj (2). Con la app real y 324 MB: al abrirla durante la copia, termina la copia y se vuelve a abrir sola
  - nota: añadida por /review: R1, R29
- [x] T065 Tomar del contrato los tres tipos repetidos — `src/main/backups/backup-file.ts`, `src/main/backups/disk.ts`, `src/main/db/backup.ts` — hecho cuando: ninguno se redefine en `src/main` y `pnpm typecheck` pasa — cubre: CA3, CA5, CA12 — depende: T036
  - nota: añadida por /review: R2
- [x] T066 Test del archivo no confiable: una protección o una columna escondida en un comentario, un texto con otros espacios y un evento ilegible se rechazan; la Bitácora abre aunque ya haya uno guardado; un archivo de la red se rechaza sin leerlo — `src/main/backups/backup-file.test.ts`, `src/main/audit/audit-log.test.ts`, `src/main/backups/restore-service.test.ts` — hecho cuando: falla porque se aceptan — cubre: CA12, CA14, TM4, TM8 — depende: T033
  - nota: archivo extra: `privacy.test.ts`, que dejaba «la red» encendida al abrir después un respaldo bueno; ahora exige los dos motivos por separado
  - nota: añadida por /review: R3, R4, R5
- [x] T067 Comparar la estructura sin comentarios y validar los eventos — `src/main/backups/backup-file.ts`, `src/main/audit/audit-log.ts`, `src/renderer/audit/audit-text.ts` — hecho cuando: los casos de R3 y R4 de T066 pasan — cubre: CA12, TM4, TM8 — depende: T065, T066
  - nota: comprobado rompiendo: comentarios, textos con otros espacios, evento ilegible y fecha imposible
  - nota: añadida por /review: R3, R4
- [x] T068 Rechazar archivos de la red con su motivo y su texto — `src/main/backups/restore-service.ts`, `src/shared/schemas/backups.ts`, `src/renderer/backups/backup-text.ts` — hecho cuando: el caso de R5 de T066 pasa — cubre: CA12 — depende: T066
  - nota: comprobado rompiendo el rechazo; de la red ni siquiera se pregunta la ruta real (`disk.ts`)
  - nota: añadida por /review: R5
- [x] T069 Test de los casos límite del servicio: reloj atrasado con 30 diarios, última copia con fecha futura, disco lleno al anotar el resultado y copia preparada que no sobrevive a la sesión — `src/main/db/backup.test.ts`, `src/main/backups/backup-service.test.ts`, `src/main/backups/restore-service.test.ts` — hecho cuando: falla por cada caso — cubre: CA1, CA5, CA6, CA10 — depende: T034, T035
  - nota: añadida por /review: R6, R8, R15, R16
- [x] T070 Proteger el diario recién hecho, tratar como vencida una fecha futura y no perder el resultado de una copia — `src/main/db/backup.ts`, `src/main/backups/backup-service.ts`, `src/renderer/backups/backup-text.ts` — hecho cuando: los casos de R6, R8 y R15 de T069 pasan — cubre: CA1, CA5, CA6 — depende: T069
  - nota: si la copia se hizo pero no se pudo anotar, el resultado es `not-noted` y la pantalla lo dice. Comprobado rompiendo la rotación
  - nota: añadida por /review: R6, R8, R15
- [x] T071 Descartar la copia preparada al cambiar la sesión y no perder el motivo de una restauración fallida — `src/main/backups/restore-service.ts`, `src/main/auth/session.ts` — hecho cuando: los casos de R15 y R16 de T069 pasan — cubre: CA8, CA10 — depende: T069
  - nota: comprobado rompiendo el descarte al terminar la sesión y a media comprobación. Al releer se encontró que un archivo ocupado por Windows hacía fallar el cierre de sesión: `forget` ya no falla, con su test
  - nota: añadida por /review: R15, R16
- [x] T072 Exigir el texto exacto de cada motivo en la bitácora — `src/renderer/audit/audit-text.test.ts` — hecho cuando: pasa y falla al quitar un motivo — cubre: CA14 — depende: T050
  - nota: comprobado quitando un motivo. «carpeta de red» pasa a «está en la red», que también sirve para un archivo
  - nota: añadida por /review: R11
- [x] T073 Cortar la publicación cuando el destino ya empezó a cambiar — `src/main/backups/restore-crash.test.ts` — hecho cuando: al menos un corte cae a media escritura y deja la anterior completa, dos corridas seguidas — cubre: CA8 — depende: T020
  - nota: añadida por /review: R14
- [x] T074 Probar la consulta real del disco en Windows y corregir el comentario del e2e y la nota de T032 — `src/main/backups/disk.test.ts`, `src/main/backups/disk.ts`, `e2e/backups.e2e.ts` — hecho cuando: el test lanza la consulta real y lee el disco de `C:` — cubre: CA4, TM11 — depende: T032
  - nota: el test pregunta de verdad a Windows por `C:`
  - nota: añadida por /review: R18
- [x] T075 E2E de los casos de la review: cambiar de sección durante una copia, foco al copiar y al quinto fallo, aviso tras una restauración fallida, Barra detenida con la restauración retenida, y ausencias comprobadas con la lista visible — `e2e/backups.e2e.ts`, `e2e/helpers/backup-data.ts` — hecho cuando: falla por R7, R9 y R16 — cubre: CA4, CA5, CA6, CA8 — depende: T023
  - nota: no se vieron fallar antes de T076–T078: se comprobaron rompiendo R7, R9, R10, R13 y R16 uno a uno, y los cinco fallan
  - nota: añadida por /review: R7, R9, R10, R12, R13, R16, R17, R20
- [x] T076 Llevar al marco el estado de la copia y del respaldo abierto, y actualizar «Respaldos» cada minuto — `src/renderer/backups/use-backup-work.ts`, `src/renderer/backups/backups-screen.tsx`, `src/renderer/app/app-shell.tsx` — hecho cuando: los casos de R7, R9, R16 y R17 de T075 pasan — cubre: CA3, CA4, CA5 — depende: T075
  - nota: el descarte ocurre al cambiar de sección, no al cerrar sesión: ahí ya lo hace el main, y pedirlo sin sesión anotaría un «Acceso denegado» falso (con su test)
  - nota: añadida por /review: R7, R9, R16, R17
- [x] T077 Anunciar los avisos al volver, conservar el foco y asociar la advertencia a la contraseña — `src/renderer/backups/restore-screen.tsx`, `src/renderer/auth/setup-admin-screen.tsx`, `src/renderer/components/notice.tsx` — hecho cuando: los casos de R10 y R20 de T075 pasan — cubre: CA7, CA10 — depende: T075
  - nota: archivo extra: `components/field.tsx` (`describedBy`)
  - nota: añadida por /review: R10, R20, R21
- [x] T078 Un solo estilo de botón deshabilitado, el del sistema — `src/renderer/styles/base.css`, `src/renderer/components/button.tsx` — hecho cuando: `evaluate.mjs` pasa en Respaldos y Restaurar y no queda un estilo propio de `.bk` — cubre: CA7 — depende: T077
  - nota: archivos extra: `tokens.css` y `docs/design/system.md` (`--opacity-disabled` 50%). Las cuatro pantallas pasan `evaluate.mjs` a 1366 y 1920 px
  - nota: añadida por /review: R22
- [x] T079 Repetir la suite completa y los e2e dos veces sobre un build actual, sin generar instaladores — `e2e/packaged.e2e.ts` — hecho cuando: todo en verde y `%APPDATA%/Refaccionaria` e instaladores idénticos — cubre: CA8, CA11 — depende: T064, T065, T067, T068, T070, T071, T072, T073, T074, T076, T077, T078
  - nota: 79/79 e2e dos veces seguidas sobre el código final, incluidos los empaquetados; 759 pruebas, lint y tipos; instaladores y datos reales idénticos. En una corrida anterior falló una vez `stock.e2e.ts:184` (la lista desapareció tras buscar) mientras corrían otras pruebas en la misma PC; no se repitió en 24 intentos, 12 de ellos con carga, ni en estas dos corridas. Causa sin determinar
  - nota: añadida por /review

## Correcciones de la review (ronda 2)
- [x] T080 Test: SQL con un byte NUL o de tamaño absurdo, evento con id de otro formato, copia preparada ocupada, recordatorio con el administrador creado en el futuro, y la red sin pedir la ruta real — `src/main/backups/backup-file.test.ts`, `src/main/backups/backup-service.test.ts`, `src/main/backups/disk.test.ts` — hecho cuando: falla por cada caso; el de la red, al romperlo — cubre: CA6, CA12, TM4, TM6, TM8 — depende: T067, T068, T070
  - nota: el caso de la red pasaba desde el principio: comprobado rompiéndolo
  - nota: añadida por /review: R30, R31, R32, R33, R34, R36
- [x] T081 Rechazar esos archivos y avisar aunque el reloj estuviera adelantado — `src/main/backups/backup-file.ts`, `src/main/backups/backup-service.ts` — hecho cuando: T080 pasa — cubre: CA6, CA12, TM4, TM6, TM8 — depende: T080
  - nota: comprobado rompiendo cada control: byte NUL, tope de tamaño (10 000 caracteres; el SQL más largo del programa mide 1 078), id, copia ocupada y reloj del administrador
  - nota: añadida por /review: R30, R31, R33, R34, R36
- [x] T082 Test: un detalle con otra forma no impide dibujar la Bitácora — `src/renderer/audit/audit-text.test.ts` — hecho cuando: falla porque lanza un error — cubre: CA14, TM8 — depende: T067
  - nota: añadida por /review: R31
- [x] T083 Mostrar sin detalle un evento inesperado — `src/renderer/audit/audit-text.ts` — hecho cuando: T082 pasa — cubre: CA14, TM8 — depende: T082
  - nota: añadida por /review: R31
- [x] T084 E2E: quinto fallo enviado desde el botón, lista que se actualiza al minuto, advertencia asociada a la contraseña y respaldo elegido al volver mientras se comprueba — `e2e/backups.e2e.ts` — hecho cuando: falla por R35, y al romper R17, R20 y R21 — cubre: CA3, CA7 — depende: T076, T077
  - nota: comprobado rompiendo R17, R20, R21 y R35, uno a uno
  - nota: añadida por /review: R32, R35
- [x] T085 Conservar el respaldo elegido mientras se comprueba — `src/renderer/backups/use-backup-work.ts`, `src/renderer/backups/backups-screen.tsx` — hecho cuando: T084 pasa — cubre: CA7 — depende: T084
  - nota: añadida por /review: R35
- [x] T086 Repetir la suite completa y los e2e dos veces sobre un build actual, sin generar instaladores — `e2e/packaged.e2e.ts` — hecho cuando: todo en verde y `%APPDATA%/Refaccionaria` e instaladores idénticos — cubre: CA8, CA11 — depende: T081, T083, T085
  - nota: 79/79 e2e dos veces, incluidos los empaquetados; 772 pruebas, lint y tipos; instaladores y datos reales idénticos
  - nota: añadida por /review
- [x] T087 Dejar en verde la búsqueda de secretos del PR #7: huellas exactas de los dos falsos positivos — `.gitleaksignore` — hecho cuando: gitleaks 8.30.1 no encuentra fugas
  - nota: añadida durante /release (2026-12-24), con permiso del usuario. Son `Temporal-2026`, contraseña inventada de los e2e, y un identificador inventado de la prueba de canales; ninguno se usa fuera de las pruebas. Solo esas dos huellas: cualquier otro hallazgo sigue fallando

## Integración y documentación
- [x] T060 Actualizar `docs/security.md` (respaldos como superficie validada; RS1.a en pantalla y pendiente su texto en el manual, objetivo 5; RS1.b sigue pendiente), `docs/roadmap.md` (la Barra no admite una quinta sección a 1366 px) y los eventos `backup_copy` y `backup_restore` — `docs/security.md`, `docs/roadmap.md`, `.ai/project.yaml` — hecho cuando: los estados cambian por corrección y `python .ai/bin/aidd.py validate` no añade errores — depende: T058
- [x] T061 Correr la suite completa: tests, lint y tipos; los e2e dos veces y los de la app empaquetada sobre un build actual sin generar ni ejecutar instaladores — `e2e/packaged.e2e.ts` — hecho cuando: todo en verde, ninguno omitido, los instaladores entregados siguen intactos y `%APPDATA%/Refaccionaria` queda idéntica (archivos, tamaño, fecha y hash) — cubre: CA8, CA11 — depende: T058
  - nota: 78 e2e en verde dos veces, incluidos los empaquetados, ninguno omitido; 719 pruebas, lint y tipos. Instaladores y datos reales idénticos
- [x] T062 Correr gitleaks, semgrep y SCA sobre lo tocado — `.ai/inspect/005-seguridad.md` — hecho cuando: sin hallazgos nuevos ni vulnerabilidades altas; lo que no esté instalado en local se anota y queda para el CI — depende: T058
  - nota: gitleaks, semgrep y osv-scanner no están en esta PC: quedan para el CI
- [x] T090 Actualizar `docs/architecture.md` según «Impacto en arquitectura» del plan — `docs/architecture.md` — hecho cuando: cada punto de esa sección está reflejado y los canales suman 34 — depende: T058
- [x] T091 Actualizar `docs/deployment.md` (RD1.b y RD2.a por corrección, rollback de 0.5.0 a 0.4.1, restaurar desde la pantalla) y `docs/observability.md` (eventos, logs y aviso de copia externa en uso) — `docs/deployment.md`, `docs/observability.md` — hecho cuando: los estados cambian por corrección y RD1.c y RD2.b siguen pendientes — depende: T058
- [x] T092 Marcar spec como `implemented` — `docs/specs/005-respaldo-restauracion/spec.md`, `docs/specs/README.md` — hecho cuando: todas las tareas anteriores están hechas y el validador no marca errores — depende: T060, T061, T062, T090, T091

## Despliegue (lo ejecuta `/release`)
- [x] T095 Desplegar a staging y verificar criterios de aceptación — la PC de prueba con Windows
  - Instalar sobre v0.4.1 con perfiles, productos, movimientos y respaldos anteriores: se conserva todo, sin respaldo de migración, y los anteriores aparecen en «Respaldos».
  - Con una USB real (la conecta el usuario): copiar, expulsar, volver a conectar y restaurar desde ella; la fecha de la última copia cambia.
  - Retirar la USB a la mitad de una copia: mensaje claro, la fecha no cambia, la información sigue igual y el archivo incompleto se rechaza al restaurar.
  - Restaurar esa copia en una instalación sin datos, como PC nueva.
  - Volver a v0.4.1 encima: entra y conserva la información.
  - nota: decisión del usuario, 2026-12-28: se entrega junto con la 006 en la v0.6.0
  - nota: 2026-12-28, instalador 0.5.0 con datos de prueba: el usuario copió a una USB real (FAT32) y restauró desde ella; «todo salió bien», y el log lo confirma. Datos reales sin cambios. Faltan los demás puntos, que se prueban con la 0.6.0
  - nota: 2026-12-28, instalador 0.6.0: actualizar desde 0.4.1 y volver a ella conserva todo. El usuario restauró la copia de la USB en una carpeta sin datos, pero creando antes un administrador: el camino directo de PC nueva solo está probado en los e2e. Retirar la USB a media copia, solo simulado: la USB disponible es un instalador de Windows y podía dañarse
  - nota: 2026-12-28 — se entrega dentro de la 0.7.0. Falta retirar una USB real a media copia (solo simulado) y restaurar en una PC de verdad sin datos (solo en e2e). El usuario aprobó la entrega sabiéndolo
- [x] T096 Aprobación humana para producción
  - aprobado por RickssDev el 2026-12-28 16:13 para v0.7.0 («desplegar v0.7.0 a produccion»)
- [x] T097 Desplegar a producción y vigilar métricas del plan (Rollout)
  - nota: PR #9 fusionado en `main` (953a68d) con el CI en verde; etiqueta anotada `v0.7.0` sobre e5abd3e, el commit del instalador probado (SHA-256 a9ea3c9030fdfc6e2ac601b2546d4de837cd3e5dd4516251f497fe3328fbfda0). La instalación física en el taller, sin red, la hace el usuario; revisar después `ipc.failed` y `app.fatal` en `logs/app.log`
- [x] T098 Marcar spec como `released`

## Cobertura
| Criterio | Tarea(s) de test | Tarea(s) de implementación |
|---|---|---|
| CA1 | T010, T015, T021, T022, T063, T069 | T030, T034, T038, T064, T070 |
| CA2 | T010, T015, T019, T022 | T030, T034, T050, T054 |
| CA3 | T010, T015, T019, T022, T075, T084 | T030, T034, T050, T051, T052, T058, T065, T076 |
| CA4 | T012, T015, T022, T027, T074, T075 | T032, T034, T038, T051, T052, T076 |
| CA5 | T012, T013, T015, T019, T022, T069, T075 | T032, T034, T050, T051, T065, T070, T076 |
| CA6 | T015, T022, T025, T069, T075, T080 | T034, T054, T057, T070, T081 |
| CA7 | T013, T014, T023, T075, T084 | T033, T035, T038, T053, T057, T058, T077, T078, T085 |
| CA8 | T014, T016, T020, T021, T023, T061, T063, T073, T075, T079, T086 | T035, T039, T055, T064, T071 |
| CA9 | T011, T013, T014 | T031, T033, T035 |
| CA10 | T014, T017, T024, T069 | T035, T037, T056, T057, T071, T077 |
| CA11 | T016, T017, T025, T026, T061 | T036, T037, T052 |
| CA12 | T013, T014, T023, T066, T080 | T033, T035, T053, T065, T067, T068, T081 |
| CA13 | T022 | T051, T058 |
| CA14 | T014, T015, T018, T019, T023, T066, T072, T082 | T034, T035, T050, T067, T083 |

| Amenaza (TM#) | Tarea(s) de control | Tarea(s) de test |
|---|---|---|
| TM1 | T036, T037 | T016, T025 |
| TM2 | T035, T037 | T014, T017 |
| TM3 | T035 | T014 |
| TM4 | T033 | T013 |
| TM5 | T036, T037 | T017 |
| TM6 | T032, T033 | T012, T013, T015 |
| TM7 | T035 | T014 |
| TM8 | T035 | T014 |
| TM9 | T051 | T022 |
| TM10 | T037 | T018 |
| TM11 | T032 | T012 |
| TM12 | T035, T039 | T014, T016 |

| Cambio del plan (módulo) | Tarea(s) |
|---|---|
| docs/design/system.md, docs/design/system.html, src/renderer/styles/base.css | T001, T051, T053, T058 |
| src/main/db/backup.ts | T010, T030 |
| src/main/db/migrator.ts | T011, T031 |
| src/main/support/support-reset.ts | T034 |
| src/main/backups/backup-service.ts | T015, T021, T034 |
| src/main/backups/backup-file.ts | T013, T033 |
| src/main/backups/restore-service.ts | T014, T021, T035 |
| src/main/backups/publish.ts, test/fixtures/publish-child.mjs | T020, T035 |
| src/main/backups/disk.ts | T012, T032 |
| src/main/ipc/channels/backups.ts, src/main/ipc/registry.ts, src/main/bootstrap.ts, src/main/index.ts | T016, T017, T037, T038, T039 |
| src/shared/access/policy.ts, src/shared/ipc/channels.ts, src/shared/schemas/backups.ts, src/preload/index.ts | T016, T036, T038 |
| src/renderer/backups/ | T019, T050, T051, T053, T054 |
| src/renderer/app/app-shell.tsx, src/renderer/app/ipc.ts, components/app-bar.tsx, auth/setup-admin-screen.tsx, auth/login-screen.tsx, catalog/catalog-screen.tsx | T050, T052, T054, T055, T056 |
| src/renderer/audit/audit-text.ts, src/renderer/design-preview/main.tsx | T019, T050, T051, T057 |
| e2e/, src/main/privacy.test.ts, test/fixtures/schema-4.sqlite | T002, T018, T022, T023, T024, T025, T026, T027, T061 |
| docs/architecture.md, docs/security.md, docs/observability.md, docs/deployment.md, docs/roadmap.md, .ai/project.yaml | T060, T090, T091 |

| Requisito no funcional | Tarea(s) de test o verificación manual (T095) |
|---|---|
| Tiempos con 5,000 productos y 100,000 movimientos | T021 |
| Avance visible y una operación a la vez | T015, T022, T023 |
| WCAG 2.2 AA, teclado y anuncios | T022, T023, T024 |
| Sin red | T012, T027 |
| Actualizar desde v0.4.1 conserva datos y respaldos | T010 · T095 |
