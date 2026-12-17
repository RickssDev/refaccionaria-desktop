---
spec: 002-usuarios-sesion
plan: plan.md
status: approved
impl_base: 47b8a2e
---

# Tareas · 002 Usuarios y sesión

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

Línea base (2026-12-14): `pnpm test` 103/103 en verde en dos corridas seguidas; la primera corrida en frío dio 1 fallo intermitente que no se repitió (vigilarlo).

## Constitution Check
Revisión del desglose contra [plan.md](plan.md) → Constitution Check (constitución 1.0.0, en `draft`).

| Principio | Resultado | Cómo lo respetan las tareas |
|---|---|---|
| P1 Spec aprobada | ✅ | Todas las tareas salen del plan aprobado; commits `feat(002): T0xx …` |
| P2 Test primero | ✅ | Fase Tests (T010–T028) antes de Implementación; cada tarea de implementación `depende:` de su test; los tests de seguridad se comprueban rompiendo el control |
| P3 Dependencias verificadas | ✅ | Ninguna tarea añade dependencias; T054 solo añade un script a `package.json` (T010 de la 001 lo sigue vigilando) |
| P4 Secretos fuera | ✅ | T043 genera el par de claves y deja la privada **fuera** del repo; T018 prueba que no hay clave privada en el repo; gitleaks en CI |
| P5 ADR | ✅ | ADR 0007 y ADR 0008 aceptados antes de T032, T043 y T053; T090 actualiza Frontend → Routing |
| P6 Entrega con aprobación | ✅ | T096 exige aprobación; T095 incluye la prueba de actualización desde 0.1.0 |
| P7 Respaldo antes de cambiar la base | ✅ | T011 y T018 antes de T030 y T044 |
| P8 Migraciones versionadas | ✅ | T011 (base vacía y `schema-1.sqlite`) antes de T030; solo expand |
| P9 Autorización por canal | ✅ | T019 y T021 antes de T040–T042 |
| P10 Entrada validada, SQL parametrizado | ✅ | T020 antes de T035; el lint de SQL de la 001 corre en cada tarea |
| P11 Electron endurecido | ✅ | T019 (emisor) antes de T040; T023 mantiene la lista cerrada del puente |
| P12 Offline | ✅ | T027 amplía `offline.e2e.ts` antes de T053 |
| P13 Centavos | ➖ | Sin importes |
| P14 Existencias por movimientos | ➖ | Sin inventario |
| P15 Auditoría | ✅ | T012 (triggers) antes de T030/T033; eventos por operación en T016, T017, T021 |
| P16 Logs sin datos sensibles | ✅ | T022 antes de T038, T039 y T045 |
| P17 Sin datos de tarjeta | ➖ | Sin cobros |
| P18 Costo cero | ✅ | Ninguna tarea añade servicios ni licencias |
| P19 Vulnerabilidades y amenazas | ✅ | Cada TM# con test y control (tabla de Cobertura); SCA en CI sin cambios |
| P20 Contrato renderer ↔ main | ✅ | T035 y T036 crean el contrato antes de canales, preload y pantallas |
| P21 Accesibilidad y teclado | ✅ | T024–T026 (sin ratón, axe en las 6 pantallas) antes de las pantallas T056–T061 |
| P22 Solo tokens | ✅ | T001 incorpora los cambios al sistema primero; T010 compara tokens; stylelint en cada tarea de UI; `evaluate.mjs` en T057 y T059 |

## Preparación
- [x] T001 Incorporar los «Cambios a incorporar al sistema» de `design.md`: token `--sheet-max` (56rem), componentes «Barra de la app», «Renglón elegible», variante «Botón de renglón» y la regla «los estados se escriben» — `docs/design/system.md`, `docs/design/system.html`, `src/renderer/styles/tokens.css` — hecho cuando: `system.md` y `system.html` muestran los tres componentes y la regla, `tokens.css` tiene `--sheet-max: 56rem`, `pnpm lint` limpio y `python .ai/bin/aidd.py validate` sin errores
  - nota: system.html muestra Barra de la app y Renglón elegible (con botones de renglón) en #componentes; --sheet-max en tokens.css y en la vista

## Tests (antes de implementar)
- [x] T010 [P] Test: cada token de la tabla de `docs/design/system.md` existe en `tokens.css` con el mismo valor, incluido `--sheet-max` — `test/repo/design-tokens.test.ts` — hecho cuando: pasa con T001 y falla al cambiar un valor en `tokens.css` (comprobado rompiendo) — depende: T001
  - nota: A17 — guarda: pasa con T001; comprobado rompiendo --sheet-max (50rem) y --color-rule en tokens.css → 2 fallos; restaurado. Lee tablas de Color, Tipografía y Movimiento (sin «No se usa»/«Reservado») y la prosa de Espaciado
- [x] T011 [P] Test de la migración 0002: aplica 0001+0002 sobre base vacía y 0002 sobre `test/fixtures/schema-1.sqlite`; existen `users` (con `name_key` único y CHECK de rol) y `audit_events` con su índice y sus dos triggers; respaldo previo creado — `src/main/db/migrations.test.ts` — hecho cuando: falla porque `0002-usuarios-y-bitacora.sql` no existe — cubre: CA5, CA14
  - nota: falló por la razón esperada (bundle sin 0002: no such table users/audit_events)
- [x] T012 [P] Test de la bitácora: anexar dentro de una transacción del llamador; UPDATE y DELETE sobre `audit_events` abortan (TM6); `list` devuelve del más reciente al más antiguo, pagina con `before` y `limit ≤ 100` — `src/main/audit/audit-log.test.ts`, `src/main/audit/audit-log.ts` (esqueleto) — hecho cuando: falla en sus aserciones («sin implementar») — cubre: CA13, CA14, TM6
  - nota: falló por «sin implementar»; TM6 comprobado rompiendo: sin los triggers de 0002 → falla «la base rechaza modificar o borrar eventos»; restaurado
- [x] T013 [P] Tests de huellas e identificadores: `hashPassword` produce `scrypt$131072$8$1$<sal>$<huella>`, dos huellas de la misma contraseña difieren, `verifyPassword` acepta la correcta y rechaza otra, acepta huellas con otros parámetros guardados; UUID v7 válido y ordenable — `src/main/auth/passwords.test.ts`, `src/main/db/ids.test.ts` — hecho cuando: fallan porque los módulos no existen — cubre: CA10, TM5
  - nota: falló por módulos inexistentes; control TM5 comprobado rompiendo: verificación sin timingSafeEqual (acepta cualquiera) y sal fija → 1 fallo cada uno; restaurado
- [x] T014 [P] Tests de reglas compartidas: contraseña ≥ 8 y ≤ 128, distinta del nombre (sin mayúsculas ni acentos), confirmación igual; matriz `PERMISSIONS`: admin puede todo, empleado solo `session.logout` y `account.change-password`, acción desconocida → denegada — `src/shared/domain/password-rules.test.ts`, `src/shared/access/policy.test.ts` — hecho cuando: fallan en sus aserciones — cubre: CA8, CA9
  - nota: falló por módulo inexistente y matriz ausente; TM2 comprobado rompiendo: dar audit.read al empleado → 2 fallos; restaurado
- [x] T015 [P] Test de la sesión: empieza vacía, `start` la crea, `end` la borra, no caduca al avanzar el reloj, `mustChangePassword` se limpia — `src/main/auth/session.test.ts` — hecho cuando: falla porque `session.ts` no existe — cubre: CA4
  - nota: falló por módulo inexistente
- [x] T016 Test del servicio de autenticación (reloj inyectado, `node:sqlite` en carpeta temporal): `getState` con y sin perfiles, y lista solo los perfiles activos (A9); `setupAdmin` solo sin perfiles (CA1); `login` correcto, «wrong-password» con un único mensaje (TM10); 5 fallos → `locked` 5 min, el 6.º intento correcto se rechaza y **no** ejecuta scrypt (TM1, TM11); un servicio nuevo sobre la misma base conserva la espera; la cuenta de fallos vuelve a 0 con un acierto y al terminar la espera, de modo que tras la espera hacen falta otros 5 fallos (A10); perfil desactivado no entra; `logout`; `changePassword` exige la actual salvo pendiente, aplica las reglas y limpia `must_change_password` (CA6, CA8); cada operación anexa su evento de auditoría sin contraseña y deja su evento de log (`auth.setup`, `auth.login.ok`, `auth.login.failed`, `auth.login.locked`, `auth.lockout`, `auth.logout`, `auth.password.changed`) con `targetId` y sin nombre, comprobado con un logger de prueba (CA13, OB1.a) — `src/main/auth/auth-service.test.ts`, `src/main/auth/auth-service.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA1, CA2, CA3, CA6, CA8, CA13, TM1, TM10, TM11 — depende: T012, T013
  - nota: falló por «sin implementar» (18/18)
  - nota: A16 — «crear el administrador abre su sesión y deja el marco listo»: tras setupAdmin hay sesión de admin y getState().session la refleja (el marco lo comprueba T024)
  - nota: caso añadido: cinco intentos simultáneos cuentan los cinco (TM1)
- [x] T017 Test del servicio de perfiles: crear con contraseña temporal (`must_change_password = 1`); límite de 3 activos y 2 admins (`limit`); nombre repetido ignorando mayúsculas y acentos, también contra desactivados (`duplicate-name`); no quitar rol ni desactivar al último admin (`last-admin`); `self` en rol, desactivar y restablecer propios; reactivar respeta los límites; dos conexiones que crean a la vez no superan el límite (`BEGIN IMMEDIATE`, TM7); cada cambio anexa su evento (`user.created`, `user.role-changed` con `{from,to}`, `user.deactivated`, `user.reactivated`, `user.password-reset`) y deja el log `user.*` equivalente con `targetId` y sin nombre, comprobado con un logger de prueba (OB1.a) — `src/main/users/users-service.test.ts`, `src/main/users/users-service.ts` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA5, CA6, CA7, CA13, TM7 — depende: T012, T013
  - nota: falló por «sin implementar» (18/18); la alta rechazada por límite también queda en bitácora (rechazado, con el motivo)
- [x] T018 Test del restablecimiento de soporte con archivos generados por `sign-reset.mjs` y un par Ed25519 de prueba creado en el test (A5): archivo válido → respaldo antes de tocar la base, contraseña temporal con cambio obligatorio, `support.admin-reset` ok en bitácora y archivo borrado; firma alterada, otro código de equipo, caducado, `nonce` ya usado o JSON malformado → rechazado, auditado, registrado (`support.reset.rejected`) y borrado sin cambiar la base; ni el archivo generado ni la base contienen la contraseña temporal en claro, y la contraseña temporal entra después con cambio obligatorio (TM12, A6); el repositorio no contiene ninguna clave privada (`BEGIN PRIVATE KEY` ni PKCS8 en archivos versionados) — `src/main/support/support-reset.test.ts`, `src/main/support/support-reset.ts` (esqueleto), `scripts/support/sign-reset.mjs` (esqueleto) — hecho cuando: falla en sus aserciones — cubre: CA11, TM8, TM12 — depende: T012
  - nota: falló por «sin implementar» (16/16); el caso del repositorio pasa por sí solo y se comprobó registrando un .pem de prueba (lo detecta; retirado)
  - nota: A21 — sign-reset.mjs rechaza una temporal de menos de 8 caracteres o igual al nombre del admin (caso «herramienta sign-reset.mjs»)
  - nota: A23 — el caso válido comprueba el log support.reset.applied con solo targetId, sin nombre ni contraseña
  - nota: formato del archivo: { payload (JSON en base64, se firma tal cual), signature }; campos de más fuera de la firma → malformed
- [x] T019 Ampliar el test del registro IPC: emisor que no es la ventana principal o frame fuera de `isAppUrl` → FORBIDDEN y `ipc.untrusted-sender` sin ejecutar el handler (TM4); con `mustChangePassword` solo pasan los canales `allowPendingPassword` (TM3); un rechazo por permiso llama a `onDenied` con canal y sesión y deja el log `access.denied` con el canal (CA9, CA13, OB1.a) — `src/main/ipc/registry.test.ts` — hecho cuando: los casos nuevos fallan y los de la 001 siguen pasando — cubre: CA6, CA9, CA13, TM3, TM4
  - nota: 4 casos nuevos fallaron (sin isTrustedSender, onDenied ni allowPendingPassword); los 11 de la 001 siguieron pasando. Añadidos: un isTrustedSender que lanza se trata como no confiable, y un onDenied que falla deja la respuesta en FORBIDDEN
- [x] T020 [P] Tests de los canales: cada canal de `auth:*`, `users:*` y `audit:list` (`limit` 1–100, `before` con formato de id) rechaza con INVALID_INPUT tipos erróneos, nombre > 40, contraseña > 128, campos de más y más de un argumento (TM9); ninguna salida contiene `password_hash`, `failed_attempts` ni contraseñas (TM5); los resultados de negocio vuelven como `status` en `data` — `src/main/ipc/channels/auth-channels.test.ts`, `src/main/ipc/channels/users-channels.test.ts`, `src/main/ipc/channels/audit-channels.test.ts` — hecho cuando: fallan porque los canales no existen — cubre: CA10, TM5, TM9
  - nota: fallaron porque los módulos de canales no existían (Cannot find module ./auth, ./users, ./audit)
  - nota: TM9 y TM5 comprobados rompiendo: sin .strict() (1 fallo), sin longitudes máximas (2), audit:list sin límites ni formato de id (1), servicio que filtra la huella y canal sin esquema de salida (2); con solo el servicio roto el esquema de salida la quita (pasa)
- [x] T021 Test de acceso: recorre **todos** los canales de `CHANNELS` contra la matriz con cuatro sesiones (ninguna, empleado, admin, admin con contraseña pendiente); cada rechazo es FORBIDDEN y anexa `access.denied` con el canal — `src/main/ipc/access.test.ts` — hecho cuando: falla porque los canales nuevos no existen — cubre: CA9, CA13, TM2 — depende: T019
  - nota: falló porque buildChannels (la fábrica de canales de T045) no existía; la matriz esperada se escribe a mano y debe cubrir exactamente CHANNELS
  - nota: TM2 comprobado rompiendo: dar users.manage al empleado (falla) y no escribir access.denied en la bitácora (falla); restaurado
- [x] T022 Test de privacidad con logger real en carpeta temporal: crea perfiles, entra, falla, cambia y restablece contraseñas con un nombre y una contraseña marcados; ninguno aparece en `app.log`; la contraseña tampoco en la base (fuera de la huella) ni en `audit_events` — `src/main/privacy.test.ts` — hecho cuando: falla porque los servicios no existen — cubre: CA10, CA13, TM5 — depende: T016, T017
  - nota: falló porque buildChannels no existía; usa la scrypt real y el logger real en carpeta temporal; revisa también el archivo de la base tras un checkpoint
  - nota: comprobado rompiendo: un nombre de perfil en el contexto de un log user.* hace fallar el caso; restaurado
- [x] T023 Adaptar el lanzador e2e y la prueba de seguridad: `launch.ts` ofrece `createAdmin` y `loginAs` solo con teclado y una espera de arranque que no depende de «Base lista · esquema N»; `security.e2e.ts` exige que `window.api` sea exactamente la lista de `Api` y que el main atienda solo `CHANNELS`; `single-instance.e2e.ts` usa esa espera — `e2e/helpers/launch.ts`, `e2e/security.e2e.ts`, `e2e/single-instance.e2e.ts` — hecho cuando: `security.e2e.ts` falla porque el puente aún expone solo `getStatus` y `quit` — cubre: CA9
  - nota: no falló al escribirlo: T036 ya había ampliado el puente. Comprobado rompiendo: un preload que expone además ipcRenderer.invoke hace fallar el caso; restaurado
  - nota: launch.ts: waitForApp (espera un h1, sin depender del esquema), createAdmin y loginAs solo con teclado; las pruebas de navegación bloqueada comparan el h1 antes y después
  - nota: security.e2e.ts y single-instance.e2e.ts pasan (9/9) con la app actual
  - nota: ampliada durante /implement (2026-12-14, decisión del usuario): single-instance.e2e.ts esperaba «Base lista · esquema 1», que cambió con la 0002 (T030) y desaparece con T053; ninguna tarea lo cubría
- [x] T024 e2e de acceso y sesión, todo sin ratón: primer arranque solo ofrece «Crear administrador» (CA1); entrar eligiendo con ↑ ↓ y Enter, tiempo de Enter al marco < 2 s (CA2); «Contraseña incorrecta» en la región de alerta; tras 5 fallos «En espera» con cuenta atrás (CA3); `Ctrl+Q` sale; cerrar y reabrir pide contraseña (CA4); contraseña temporal obliga a «Contraseña nueva» y no deja navegar (CA6); empleado ve la barra sin Usuarios ni Bitácora y el texto de próximas versiones; axe sin violaciones serias o críticas en Crear administrador, Entrada y Contraseña nueva; dos pasadas — `e2e/auth.e2e.ts` — hecho cuando: falla porque las pantallas no existen — cubre: CA1, CA2, CA3, CA4, CA6, CA12, TM1, TM3 — depende: T023
  - nota: falló porque las pantallas no existen (4/4: la app abre la pantalla provisional y no aparece «Crear administrador»)
  - nota: A16 — el caso de primer arranque crea el admin con teclado y comprueba que entra al marco (navegación «Secciones», Usuarios con aria-current, nombre y rol en la barra)
  - nota: CA2 se mide desde Enter hasta el marco (< 2 s), sin contar el tecleo; datos de apoyo (crear empleado) por window.api, no es lo que se prueba
- [x] T025 e2e de administración, todo sin ratón: `Ctrl+N` crea perfil y, al salir, la Entrada lo muestra; tras desactivarlo ya no aparece y tras reactivarlo vuelve (A9); el cuarto perfil o el tercer admin muestran el límite en `role="alert"` (CA5); `Alt+D`/`Alt+E` desactivan y reactivan, el último admin muestra la nota escrita (CA7); `Alt+A` cambia rol; `Alt+R` restablece; «Mi contraseña» (`Alt+C`) anuncia errores junto al campo y el guardado (CA8); Bitácora (`Alt+B`) lista los eventos del recorrido del más reciente al más antiguo (CA14); atajos visibles en `<kbd>` (CA12); axe en Usuarios, Mi contraseña y Bitácora; dos pasadas — `e2e/users.e2e.ts` — hecho cuando: falla porque las pantallas no existen — cubre: CA5, CA7, CA8, CA12, CA13, CA14 — depende: T023
  - nota: falló porque las pantallas no existen (3/3)
  - nota: A20 — axe se pasa con el diálogo «Crear perfil» abierto; Esc lo cierra
  - nota: textos fijados como contrato para T059–T061: «Ya hay 3 perfiles activos», «Ya hay 2 administradores activos», «Contraseña restablecida», «Contraseña guardada», «La contraseña actual no es correcta.», etiquetas de bitácora «Administrador creado», «Perfil creado», «Contraseña cambiada», «Contraseña restablecida»
- [x] T026 e2e de abuso: como empleado, `Alt+U`/`Alt+B` no hacen nada y los enlaces no existen en el DOM; llamar `users:create` y `audit:list` desde la consola del renderer devuelve FORBIDDEN; sin sesión, igual; el admin ve después `access.denied` en la Bitácora; una llamada IPC desde otra `webContents` creada en la app real se rechaza con FORBIDDEN y deja `ipc.untrusted-sender` en el log (TM4, A13) — `e2e/access.e2e.ts` — hecho cuando: falla porque los canales no existen — cubre: CA9, CA12, TM2, TM4 — depende: T023
  - nota: falló porque las pantallas no existen (2/2; los canales ya existían desde T041/T042)
  - nota: 9 rechazos esperados en la bitácora («Acceso denegado»): 3 sin sesión, 3 con contraseña pendiente, 3 como empleado; la otra webContents usa el mismo preload y la misma página
- [x] T027 Adaptar los e2e de la 001 al nuevo arranque: `startup.e2e.ts` espera «Crear administrador» con la base lista y conserva la pantalla de arranque fallido; `offline.e2e.ts` recorre crear admin, entrar y Usuarios sin ninguna petición de red — `e2e/startup.e2e.ts`, `e2e/offline.e2e.ts` — hecho cuando: fallan porque la app aún abre la pantalla provisional — cubre: CA1 — depende: T023
  - nota: startup: con la base lista se espera «Crear administrador» (reemplaza «Base lista · esquema N» de la 001, que solo era la pantalla provisional); preparando, arranque fallido y error de actualización se conservan y pasan (6/6); el caso de regiones vivas suelta un estado migration-failed en lugar de ready, con las mismas aserciones sobre los nodos
  - nota: offline: crear admin, salir, entrar, Usuarios y Bitácora sin peticiones externas; falla porque las pantallas no existen
- [x] T028 [P] e2e de empaquetado: el `app.asar` no contiene `design-preview` ni el `window.api` falso — `e2e/packaged.e2e.ts` — hecho cuando: el caso nuevo pasa hoy y falla si se copia la vista de diseño a `out/renderer` (comprobado rompiendo)
  - nota: A17 — comprobado rompiendo lo que protege (vista de diseño copiada al paquete: el caso falla por la ruta y por la marca)
  - nota: pasó con el dist/win-unpacked existente; comprobado rompiendo con un paquete --dir en el scratchpad (fuera de OneDrive) con out/renderer/design-preview: falla por la ruta y, sin esa aserción, por la marca VISTA-DE-DISEÑO-API-FALSA; restaurado
  - nota: lee la cabecera del app.asar sin dependencias nuevas; la vista de diseño de T055 debe llevar esa marca en su window.api falso
  - nota: pendiente operativo: OneDrive bloqueó dist/win-unpacked.tmp al reempaquetar y dist/win-unpacked quedó sin el ejecutable (los e2e de empaquetado se saltan hasta correr electron-builder --dir de nuevo)

## Implementación

### Datos y dominio
- [x] T030 Crear la migración `0002-usuarios-y-bitacora.sql` tal como la fija el plan (tablas, índice, triggers) — `migrations/0002-usuarios-y-bitacora.sql` — hecho cuando: T011 pasa — cubre: CA5, CA14, TM6 — depende: T011
  - nota: archivo extra justificado: src/main/db/migrator.test.ts asumía que el bundle solo tenía la 0001; las pruebas del mecanismo usan ahora solo la 0001 real (v1()) con migraciones de prueba desde la 2, y startDatabase espera esquema 2. Ninguna aserción se quitó
- [x] T031 [P] Crear UUID v7 con `node:crypto` — `src/main/db/ids.ts` — hecho cuando: la parte de ids de T013 pasa — depende: T013
- [x] T032 [P] Crear `hashPassword`/`verifyPassword` con scrypt asíncrono N = 2^17, r = 8, p = 1, sal de 16 bytes y `timingSafeEqual` (ADR 0007) — `src/main/auth/passwords.ts` — hecho cuando: la parte de huellas de T013 pasa — cubre: CA10, TM5 — depende: T013
  - nota: verifyPassword rechaza costes manipulados (N > 2^20, r > 32, p > 16) antes de derivar
- [x] T033 Implementar anexar y listar de la bitácora — `src/main/audit/audit-log.ts` — hecho cuando: T012 pasa — cubre: CA13, CA14, TM6 — depende: T012, T030, T031
  - nota: el detalle rechaza claves de contraseña o huella a cualquier profundidad (comprobado quitando la guarda → falla el caso CA10)
- [x] T034 [P] Crear la matriz `PERMISSIONS` y `can()`, añadir `mustChangePassword` a `Session`, y las reglas de contraseña compartidas — `src/shared/access/policy.ts`, `src/shared/domain/password-rules.ts` — hecho cuando: T014 pasa y `pnpm typecheck` limpio — cubre: CA8, CA9, TM2 — depende: T014
  - nota: archivo extra: src/main/ipc/registry.test.ts añade mustChangePassword: false a las dos sesiones de prueba de la 001 (el tipo Session lo exige; sin cambio de aserciones). Acceso por canal: rolesFor(acción) devuelve la regla de la matriz; Access sigue igual

### Contrato
- [x] T035 Crear los esquemas zod de entrada y salida de `auth`, `users` y `audit` con las longitudes máximas del plan (`.strict()`) — `src/shared/schemas/auth.ts`, `src/shared/schemas/users.ts`, `src/shared/schemas/audit.ts` — hecho cuando: `pnpm typecheck` limpio y los casos de esquema de T020 pasan al cablearlos en T041/T042 — cubre: TM9 — depende: T020, T034
  - nota: los esquemas de salida se aplican con parse en cada canal: lo que no está en el contrato no llega al renderer (defensa de TM5)
- [x] T036 Añadir los canales nuevos a `CHANNELS` y `Api`, y exponerlos en el preload como funciones explícitas — `src/shared/ipc/channels.ts`, `src/preload/index.ts` — hecho cuando: `pnpm typecheck` limpio — cubre: CA9 — depende: T035
  - nota: el preload envía como mucho un argumento por función

### Servicios del main
- [x] T037 [P] Implementar el almacén de sesión en memoria — `src/main/auth/session.ts` — hecho cuando: T015 pasa — cubre: CA4 — depende: T015, T034
- [x] T038 Implementar el servicio de autenticación: estado inicial, primer admin, entrada con bloqueo guardado en la base (sin scrypt durante la espera), salida y cambio de contraseña, con evento de auditoría y log (`auth.*` con `targetId`, sin nombres) en la misma transacción — `src/main/auth/auth-service.ts` — hecho cuando: T016 pasa (controles TM1, TM10, TM11 comprobados rompiendo) — cubre: CA1, CA2, CA3, CA6, CA8, CA13, TM1, TM10, TM11 — depende: T016, T032, T033, T037
  - nota: TM1, TM10 y TM11 comprobados rompiendo: sin espera tras 5 fallos (3 fallos), comparar durante la espera (3), mensaje distinto para perfil desconocido (2), cuenta leída fuera de la transacción (1); restaurado
  - nota: log extra auth.password.rejected (warn, sin nombre) cuando la contraseña actual no coincide; se añade a observability.md en T091
- [x] T039 Implementar el servicio de perfiles con las reglas 3/2, nombre único por `name_key`, último admin y `self` dentro de `BEGIN IMMEDIATE`, con evento y log `user.*` — `src/main/users/users-service.ts` — hecho cuando: T017 pasa (TM7 comprobado rompiendo) — cubre: CA5, CA6, CA7, CA13, TM7 — depende: T017, T032, T033
  - nota: TM7 comprobado rompiendo: sin límite de 3 (2 fallos), cuenta leída antes del hash fuera de la transacción (falla la alta simultánea), sin regla del último admin (1); restaurado. Un perfil inexistente lanza error (INTERNAL en el canal): el renderer solo envía ids de la lista

### Registro y canales
- [x] T040 Ampliar el registro: `isTrustedSender` (ventana principal y `senderFrame.url` con `isAppUrl`), bloqueo por contraseña pendiente con `allowPendingPassword`, hook `onDenied`, log `ipc.untrusted-sender` y `access.denied` — `src/main/ipc/registry.ts` — hecho cuando: T019 pasa (TM3 y TM4 comprobados rompiendo) — cubre: CA6, CA9, CA13, TM2, TM3, TM4 — depende: T019, T034
  - nota: TM4 y TM3 comprobados rompiendo: sin comprobar el emisor (2 fallos), sin bloqueo por contraseña pendiente (1), isTrustedSender siempre true (2); restaurado
  - nota: archivo extra justificado: src/main/index.ts pasa isTrustedSender (ventana principal, frame principal y isAppUrl) porque ahora es obligatorio; los canales públicos siguen disponibles con la contraseña pendiente
  - nota: e2e: la ventana real sigue recibiendo app:get-status (muestra «Base lista · esquema 2»); los e2e de la 001 fallan desde T030 solo por esperar «esquema 1», lo adapta T027
- [x] T041 Crear los canales `auth:*` con el permiso de la matriz y `allowPendingPassword` donde el plan lo marca; salidas sin huella — `src/main/ipc/channels/auth.ts` — hecho cuando: la parte `auth` de T020 pasa — cubre: CA1, CA2, CA4, CA8, CA10, TM5, TM9 — depende: T036, T038, T040
  - nota: auth:logout y auth:change-password con allowPendingPassword; get-state, setup-admin y login públicos
- [x] T042 Crear los canales `users:*` y `audit:list` (permiso `users.manage` / `audit.read`) — `src/main/ipc/channels/users.ts`, `src/main/ipc/channels/audit.ts` — hecho cuando: las partes `users` y `audit` de T020 pasan — cubre: CA5, CA7, CA10, CA14, TM2, TM5, TM9 — depende: T036, T039, T040
  - nota: archivo extra justificado: registry.test.ts (caso de la 001 «son exactamente CHANNELS») ahora compara la unión de app, auth, users y audit con CHANNELS; la igualdad exacta se conserva

### Soporte
- [x] T043 Crear las herramientas de soporte (generar el par Ed25519; firmar un `restablecer-soporte.json` con código de equipo, nombre del admin, **huella scrypt** de la contraseña temporal —nunca la contraseña—, `nonce` y caducidad de 24 h) y la clave pública de la app; la clave privada se guarda **fuera del repo** en la ruta que indique el usuario — `scripts/support/generate-keys.mjs`, `scripts/support/sign-reset.mjs`, `src/main/support/public-key.ts` — hecho cuando: `node scripts/support/generate-keys.mjs <carpeta fuera del repo>` escribe la privada ahí y la pública en `public-key.ts`; `git status` no muestra ninguna clave privada; `gitleaks detect` limpio y T018 pasa en lo que toca a `sign-reset.mjs` — cubre: CA11, TM8, TM12 — depende: T018
  - nota: par generado el 2026-12-14; la privada está en C:\Users\ricar\.refaccionaria-soporte (fuera del repo y de OneDrive, ruta elegida por el usuario); la pública en public-key.ts
  - nota: A21 — sign-reset.mjs aplica las reglas de CA8 (mín. 8, máx. 128, distinta del nombre) antes de firmar; la temporal se pide por teclado, nunca como argumento
  - nota: A22 — cerrada sin T044 con: un archivo firmado con la clave real verifica con SUPPORT_PUBLIC_KEY y no contiene la contraseña temporal en claro (comprobado a mano) y el caso «herramienta sign-reset.mjs» de T018
  - nota: generate-keys.mjs se niega a escribir dentro del repositorio y a sobrescribir una privada existente; git status sin claves privadas. gitleaks no está instalado en esta PC (status en-ci): corre en CI
- [x] T044 Implementar el restablecimiento: código de equipo en `app_meta` y `codigo-equipo.txt`; verificar firma, equipo, caducidad y `nonce`; respaldar, aplicar, auditar, registrar y borrar el archivo — `src/main/support/support-reset.ts` — hecho cuando: T018 pasa (TM8 comprobado rompiendo la verificación de firma) — cubre: CA11, TM8, TM12 — depende: T018, T033, T039, T043
  - nota: TM8 comprobado rompiendo: sin verificar la firma (2 fallos), sin comprobar el equipo (1), sin caducidad (1), sin nonce (1); restaurado
  - nota: el admin se busca por nombre comparable entre los de rol admin; un perfil empleado → unknown-admin. Si el respaldo falla, el archivo no se borra (se puede reintentar)
  - nota: lleva el código de equipo con ensureInstallId (app_meta install_id + codigo-equipo.txt) y los nonce usados en app_meta support_nonces_used
- [x] T045 Cablear el main: soporte al arrancar tras las migraciones, sesión, servicios, `getSession` real, `isTrustedSender` con la ventana principal y `onDenied` → bitácora; si la base no migró, solo los canales `app:*` (como en la 001) — `src/main/index.ts`, `src/main/bootstrap.ts` — hecho cuando: T021 y T022 pasan, `src/main/bootstrap.test.ts` sigue en verde y `pnpm typecheck` limpio — cubre: CA9, CA11, CA13, TM4 — depende: T021, T022, T041, T042, T044
  - nota: buildChannels en bootstrap.ts arma sesión, servicios, canales y onDenied → access.denied en la bitácora; con migration-failed solo app:*
  - nota: archivo extra justificado: src/main/db/startup.ts devuelve la base abierta (db) cuando está lista; bootstrap.test.ts sigue en verde
  - nota: soporte al arrancar: ensureInstallId + applySupportReset tras las migraciones; un fallo deja support.reset.failed y la app abre igual. e2e: la app real arranca y responde app:get-status

### Interfaz
- [x] T050 Crear la Barra de la app (nombre, rol, secciones según `can()`, «Mi contraseña» `Alt+C`, «Salir» `Ctrl+Q`, `nav aria-label="Secciones"`, `aria-current`) y el gestor de atajos con su `<kbd>` visible — `src/renderer/components/app-bar.tsx`, `src/renderer/components/use-shortcuts.ts`, `src/renderer/styles/base.css` — hecho cuando: `pnpm typecheck` y `pnpm lint` limpios (solo tokens) — cubre: CA4, CA9, CA12 — depende: T001, T036
  - nota: sin token para el fondo del diálogo: se deja el ::backdrop del navegador en lugar de inventar un valor; .sr-only usa --border-width (stylelint no admite px)
  - nota: useShortcuts ignora los atajos con un <dialog> abierto; el ref se actualiza en useLayoutEffect (regla del compilador de React)
- [x] T051 Crear el Renglón elegible (abre en su sitio; `radio` o `option` según el contenedor; ↑ ↓) y la variante «Botón de renglón» (alto `--touch-min`, `--text-small`, borde `--color-border`) — `src/renderer/components/selectable-row.tsx`, `src/renderer/components/button.tsx`, `src/renderer/styles/base.css` — hecho cuando: `pnpm typecheck` y `pnpm lint` limpios — cubre: CA2, CA12 — depende: T050
  - nota: solo radios en un fieldset (refinado 2026-12-15: listbox/option con botones dentro falla axe; decisión del usuario)
- [x] T052 Crear el campo con error junto al campo (`aria-describedby`, `role="alert"` montado antes del texto) y el diálogo modal (foco atrapado, `Esc`, retorno del foco) — `src/renderer/components/field.tsx`, `src/renderer/components/dialog.tsx`, `src/renderer/styles/base.css` — hecho cuando: `pnpm typecheck` y `pnpm lint` limpios — cubre: CA5, CA8 — depende: T051
  - nota: Dialog usa <dialog>.showModal() (foco atrapado y fondo inerte del navegador) y devuelve el foco al desmontarse
- [x] T053 Crear la máquina de estados de pantallas (sin perfiles → Crear administrador; sin sesión → Entrada; pendiente → Contraseña nueva; sesión → Marco; arranque fallido → pantalla de la 001) — `src/renderer/app/app-shell.tsx`, `src/renderer/main.tsx` — hecho cuando: T023 pasa, la pantalla de arranque fallido de `startup.e2e.ts` sigue pasando y `pnpm typecheck` limpio — cubre: CA1, CA4, CA6, CA12 — depende: T024, T027, T045, T050
  - nota: StartupScreen avisa onReady con la base lista; las pantallas de fallo de la 001 se conservan (startup.e2e 7/7)
  - nota: e2e: loginAs espera por condición (pantalla, alerta o perfil en espera; sondeo por intervalo) y el lanzador desactiva el frenado de ventanas en segundo plano solo en los tests: axe y las esperas se colgaban; con eso la suite pasó de 18 a ~2,5 min
  - nota: Usuarios también usa radios: users.e2e espera «¿Quién atiende?» tras Ctrl+Q y elige dentro del grupo «Elige un perfil»
  - nota: privacy.test.ts con margen de 30 s (scrypt N=2^17, igual que passwords.test.ts): rozaba los 5 s por defecto con la suite en paralelo
- [x] T054 Configurar la vista de diseño compilada aparte (`out-design/`, nunca en `out/`) y su script `design:preview` — `vite.design.config.ts`, `package.json` — hecho cuando: `pnpm design:preview` compila y `pnpm build` deja `out/` sin `design-preview` — depende: T028
  - nota: pnpm build deja out/ sin design-preview (comprobado); out-design/ en .gitignore y en los ignores de ESLint; design:serve sirve la vista en 127.0.0.1:4178
- [x] T055 Crear la vista de diseño: `app-shell` con un `window.api` falso y la pantalla elegida por `?pantalla=entrada|marco|…` — `src/renderer/design-preview/index.html`, `src/renderer/design-preview/main.tsx` — hecho cuando: `pnpm design:preview` genera una página servible que muestra cada pantalla existente y T028 sigue pasando — depende: T053, T054
  - nota: ?pantalla=crear-admin|entrada|entrada-espera|contrasena-nueva|marco|bitacora|mi-contrasena|empleado; entrada-espera envía un intento fallido al cargar para ver los dos estados de c6 (K2)
  - nota: T028: dist/win-unpacked sigue bloqueado por OneDrive (EBUSY); comprobado sobre un empaquetado en el scratchpad: el app.asar lleva el renderer y ni la marca ni rutas design-preview/out-design
- [x] T056 Construir «Crear administrador» (nombre, contraseña, confirmación; foco en Nombre; errores por campo) — `src/renderer/auth/setup-admin-screen.tsx` — hecho cuando: el caso de primer arranque de T024 pasa (crear admin → marco) — cubre: CA1 — depende: T052, T053
  - nota: e2e de primer arranque (auth, startup) en verde dos pasadas
- [x] T057 Construir la Entrada como el candidato c6 (renglones elegibles en `radiogroup`, contraseña en el renglón abierto, «Contraseña incorrecta» en alerta, espera en `role="status"` sin anunciar cada segundo), aplicando las observaciones 1 y 2 del evaluador (`design.md`) — `src/renderer/auth/login-screen.tsx` — hecho cuando: los casos de entrada, error y espera de T024 pasan (dos pasadas) y `evaluate.mjs` con `design/criterios-entrada.json` pasa todas las puertas y KPIs sobre `pnpm design:preview` · verificación manual: Entrada a 1366 y 1920 px contra `design/candidatos/c6-entrada.html` — cubre: CA2, CA3, TM1 — depende: T051, T055, T056
  - nota: evaluate.mjs con criterios-entrada.json sobre pnpm design:preview (?pantalla=entrada-espera): PASA, puertas 9/9, KPIs 6/6 — design/evaluacion-build-entrada.md; G-sin-js retirada por decisión del usuario (design.md, refinado 2026-12-15)
  - nota: observaciones 1 y 2: sin «nombres de ejemplo»; la espera va como metadato «En espera m:ss · tras 5 intentos fallidos» con el reloj en Mono, fuera de las regiones vivas; un role=status (solo lector de pantalla) dice una vez quién quedó en espera
  - nota: casos de entrada, error y espera de auth.e2e en verde en dos pasadas
  - nota: verificación manual OK 2026-12-15 (usuario)
- [x] T058 Construir «Contraseña nueva» obligatoria (sin navegación; solo «Salir») — `src/renderer/auth/new-password-screen.tsx` — hecho cuando: el caso de contraseña temporal de T024 pasa (restablecer desde Usuarios → entrar → Contraseña nueva) — cubre: CA6, TM3 — depende: T052, T053, T057, T059
  - nota: caso de contraseña temporal de auth.e2e en verde dos pasadas; sin «Secciones» ni «Mi contraseña», Ctrl+Q sale
- [x] T059 Construir Usuarios como el candidato c6 (radios en un `fieldset` —refinado 2026-12-15, antes `listbox`/`option`—, renglón abierto con acciones en una columna fija —observación 3—, atajos `Ctrl+N`, `Alt+R`, `Alt+A`, `Alt+D`, `Alt+E`, nota escrita del último admin, «3 perfiles, 2 administradores») y su diálogo de crear o restablecer con el límite en `role="alert"` — `src/renderer/users/users-screen.tsx`, `src/renderer/users/user-dialog.tsx` — hecho cuando: los casos de perfiles de T025 que no entran con otro perfil pasan (dos pasadas), T027 completo pasa y `evaluate.mjs` con `design/criterios.json` pasa todas las puertas y KPIs sobre `pnpm design:preview` · verificación manual: Marco con Usuarios a 1366 y 1920 px contra `design/candidatos/c6-marco.html` — cubre: CA5, CA7, CA12 — depende: T052, T055, T056, T057
  - nota: evaluate.mjs con criterios.json sobre pnpm design:preview (?pantalla=marco): PASA, puertas 9/9, KPIs 6/6 — design/evaluacion-build-marco.md; G-sin-js retirada por decisión del usuario
  - nota: radios en fieldset (refinado 2026-12-15); observación 3: acciones del elegido en .row-actions de columnas fijas; users.e2e 3/3 en dos pasadas
  - nota: verificación manual OK 2026-12-15 (usuario)
- [x] T060 Construir «Mi contraseña» (actual, nueva, confirmación; reglas junto al campo; guardado en `role="status"`) y, para el empleado, el aviso «Las secciones del negocio llegan en próximas versiones.» — `src/renderer/account/my-password-screen.tsx` — hecho cuando: los casos de «Mi contraseña» de T025 y de pantalla inicial del empleado de T024 pasan — cubre: CA8, CA12 — depende: T052, T053, T058, T059
  - nota: casos de Mi contraseña (users.e2e) y pantalla inicial del empleado (access.e2e) en verde dos pasadas
- [x] T061 Construir la Bitácora (fecha y hora en Mono, del más reciente al más antiguo, «Aún no hay eventos», «Cargar más») — `src/renderer/audit/audit-screen.tsx` — hecho cuando: T024, T025 y T026 completos pasan (dos pasadas) — cubre: CA9, CA13, CA14 — depende: T053, T058, T059, T060
  - nota: auth, users y access e2e completos en verde dos pasadas (la 2.ª corrida completa 26/26; en la 1.ª fallaron dos casos con la CPU ocupada por compilaciones paralelas, que aislados pasaron 4/4)

### Documentación de seguridad
- [x] T062 Actualizar `security.md` (identificación por nombre, sesión sin expiración por inactividad, sin correo, bloqueo 5 / 5 min, clave privada de soporte como dato restringido fuera del equipo del cliente; describir RS2.a, RS2.b, RS3.a y RS3.b como «implementadas en 002», sin marcarlas mitigadas: lo hace `/release`) y marcar 001/R26 como atendida en el roadmap — `docs/security.md`, `docs/roadmap.md` — hecho cuando: `python .ai/bin/aidd.py validate` sin errores y ningún riesgo cambia a «mitigada»
  - nota: RS2.a, RS2.b, RS3.a y RS3.b descritas como «implementadas en 002» sin cambiar su estado; 001/R26 tachada en el roadmap; añadidos la clave privada de soporte (restringida) y el archivo de restablecimiento a la superficie de ataque

### Correcciones de /review (ronda 1)
- [x] T063 Escribir el test de auditoría de rechazos en Usuarios: cada intento rechazado (nombre repetido al crear; límite de perfiles o de administradores al crear, cambiar rol o reactivar; último administrador al cambiar rol o desactivar; el propio perfil al cambiar rol, activar o restablecer) deja exactamente un evento `rechazado` con `detail.reason` (`duplicate-name`, `limit-profiles`, `limit-admins`, `last-admin`, `self`), quién y sobre qué perfil, y un log equivalente sin nombres — `src/main/users/users-service.test.ts` — hecho cuando: el test falla hoy por los rechazos sin evento (no por un error de sintaxis) — cubre: CA13
  - nota: falla hoy por los rechazos sin evento (solo existe el de límite al crear); los estados devueltos ya eran los correctos
  - nota: log de rechazo: <acción>.rejected (warn) con reason y targetId, sin nombres
  - nota: añadida por /review: R1
- [x] T064 Auditar y registrar en el log cada rechazo de `create`, `setRole`, `setActive` y `resetPassword` — `src/main/users/users-service.ts` — hecho cuando: T063 pasa, el resto de `users-service.test.ts`, `users-channels.test.ts`, `access.test.ts` y `privacy.test.ts` siguen en verde — cubre: CA13 — depende: T063
  - nota: un ayudante reject() deja el evento rechazado (acción intentada + detail.reason) y el log <acción>.rejected; dentro de la transacción cuando ya había una
  - nota: eventos de log nuevos documentados en docs/observability.md
  - nota: deuda aceptada por el usuario (2026-12-15), para /review: la Bitácora (audit-screen.tsx) rotula un cambio de rol, desactivación, reactivación o restablecimiento rechazado igual que uno hecho y sin el motivo; solo el alta rechazada tiene rótulo propio, «Alta de perfil rechazada (límite)», que ahora también sale para un nombre repetido
  - nota: añadida por /review: R1
- [x] T065 Escribir los tests de intentos simultáneos con `passwords.verify` controlado por el test: (a) 7 fallos simultáneos dejan el perfil en espera y la contraseña correcta responde `locked`; (b) con 4 fallos previos, un fallo y un acierto en vuelo a la vez, cuando el fallo termina primero, el acierto responde `locked`, no abre sesión ni reinicia la cuenta — `src/main/auth/auth-service.test.ts` — hecho cuando: los dos casos fallan hoy por la espera borrada o la sesión abierta — cubre: CA3
  - nota: fallan hoy por lo esperado: (a) con 7 fallos simultáneos locked_until queda vacío; (b) el acierto en vuelo responde ok y abre sesión
  - nota: verify controlado con vi.fn (promesas que el test resuelve en orden), sin esperas por tiempo
  - nota: añadida por /review: R2
- [x] T066 Releer la fila dentro de la transacción en las dos ramas de `login`: con `locked_until > now` responde `locked` sin tocar la cuenta ni abrir sesión; la cuenta solo vuelve a 0 si la espera ya terminó y nunca se borra una espera vigente — `src/main/auth/auth-service.ts` — hecho cuando: T065 pasa y el resto de `auth-service.test.ts` sigue en verde — cubre: CA3 — depende: T065
  - nota: las dos ramas releen la fila en su transacción; con espera vigente responden locked (evento rechazado 'locked'), sin tocar la cuenta ni abrir sesión
  - nota: control comprobado rompiendo cada relectura: quitar la del acierto hace fallar (b) y quitar la del fallo hace fallar (a)
  - nota: añadida por /review: R2
- [x] T067 Escribir el e2e de doble envío: en Mi contraseña, `Enter` dos veces seguidas con datos válidos muestra «Contraseña guardada», ningún error en los campos y la Bitácora tiene un solo «Contraseña cambiada» y ningún «Cambio de contraseña rechazado»; en «Crear perfil», `Enter` dos veces crea el perfil sin alerta de nombre repetido — `e2e/users.e2e.ts` — hecho cuando: el caso falla hoy (dos pasadas) — cubre: CA5, CA8, CA13
  - nota: falla hoy en dos pasadas: 1.ª «Alta de perfil rechazada» por el segundo envío del diálogo; 2.ª dos «Contraseña cambiada» (los dos envíos verificaron la actual a la vez y ambos cambiaron)
  - nota: la Bitácora se lee tras pasar por otra sección, sin esperas por tiempo
  - nota: añadida por /review: R3
- [x] T068 Ignorar el segundo envío mientras hay uno en curso (`busy` y botón deshabilitado, como en la Entrada) en Mi contraseña, Contraseña nueva y los diálogos de Usuarios — `src/renderer/account/my-password-screen.tsx`, `src/renderer/auth/new-password-screen.tsx`, `src/renderer/users/user-dialog.tsx` — hecho cuando: T067 pasa (dos pasadas), axe sin violaciones serias en esas pantallas y el resto de e2e en verde — cubre: CA5, CA6, CA8 — depende: T067
  - nota: guarda con ref (corta el segundo envío antes del render) + estado busy que deshabilita el botón, en Mi contraseña, Contraseña nueva, Crear perfil y Restablecer
  - nota: de paso, sin los espacios al final de línea de my-password y new-password (R25)
  - nota: añadida por /review: R3
- [x] T069 Escribir el e2e de la Entrada estable: se marca la región `role="status"` de la Entrada antes del 5.º fallo; tras él, ese mismo nodo (no uno nuevo) contiene «En espera» y la Entrada no se vuelve a montar (otro nodo marcado y el texto escrito en el campo de contraseña de otro perfil siguen ahí tras la actualización de la lista) — `e2e/auth.e2e.ts` — hecho cuando: el caso falla hoy (dos pasadas) — cubre: CA3, CA12
  - nota: falla hoy en dos pasadas: tras el 5.º fallo la región marcada ya no existe (la Entrada se volvió a montar)
  - nota: reloj falso de Playwright solo en el renderer para llegar al final de la espera; la cuenta que reaparece prueba que hubo actualización
  - nota: añadida por /review: R4
- [x] T070 Actualizar la Entrada sin volver a montarla: quitar el `key` del app-shell, sincronizar las esperas con la lista dentro de la misma instancia y conservar el perfil elegido, lo escrito y el foco; la región de estado montada desde el principio recibe el texto de la espera — `src/renderer/auth/login-screen.tsx`, `src/renderer/app/app-shell.tsx` — hecho cuando: T069 pasa (dos pasadas) y `auth.e2e.ts` completo sigue en verde — cubre: CA3, CA12 — depende: T069
  - nota: sin key: el app-shell pasa la hora en que llegó la lista (receivedAt, fijada en refresh) y la Entrada deriva las esperas con useMemo; si el elegido queda en espera pasa al primero disponible y le da el foco (ajuste en render por cambio de prop)
  - nota: comprobado que el reloj falso avanza: sin el onDone del intervalo el caso falla al no reaparecer la cuenta
  - nota: añadida por /review: R4
- [x] T071 Escribir el e2e de foco: al entrar al Marco el foco queda en el `h1` «Usuarios» (empleado: «Mi contraseña» en su primer campo); `Alt+B` y `Alt+U` llevan el foco al `h1` de la sección; tras pulsar con el ratón «Desactivar» o «Reactivar» el foco queda en el radio de ese perfil — `e2e/users.e2e.ts` — hecho cuando: el caso falla hoy (dos pasadas) — cubre: CA12
  - nota: falla hoy en dos pasadas: al entrar al Marco el foco no está en el h1 «Usuarios»
  - nota: 
  - nota: añadida por /review: R5, R6
- [x] T072 Llevar el foco al `h1` (`tabIndex={-1}`) al montar Usuarios y Bitácora y al cambiar de sección, y devolverlo al radio del perfil tras una acción de renglón — `src/renderer/app/app-shell.tsx`, `src/renderer/users/users-screen.tsx`, `src/renderer/audit/audit-screen.tsx` — hecho cuando: T071 pasa (dos pasadas), axe sin violaciones serias y el resto de e2e en verde — cubre: CA12 — depende: T071
  - nota: el h1 de Usuarios y de Bitácora (tabIndex -1) recibe el foco al montar; cada cambio de sección monta su pantalla, así que app-shell no necesitó cambios; las acciones de renglón devuelven el foco al radio del perfil
  - nota: comprobado rompiendo: sin focusRow el caso falla tras Desactivar con el ratón; e2e completo 33/33
  - nota: añadida por /review: R5, R6
- [x] T073 Registrar en `.gitleaksignore` las 4 huellas exactas de las contraseñas inventadas de los tests (no un permiso general por ruta) — `.gitleaksignore` — hecho cuando: gitleaks 8.30.1 `detect --no-banner --redact --source .` termina con 0 hallazgos
  - nota: gitleaks 8.30.1 detect --no-banner --redact --source . → 91 commits, no leaks found
  - nota: huellas ligadas a sus commits: siguen válidas mientras no se reescriba la historia
  - nota: añadida por /review: R7

- [x] T074 Escribir el e2e de foco con todos los perfiles en espera: con un solo administrador, tras 5 fallos y cuando termina la espera y la lista nueva trae al perfil disponible, el radio del perfil queda enfocado y se puede escribir la contraseña con `Tab` — `e2e/auth.e2e.ts` — hecho cuando: el caso falla hoy (dos pasadas) porque el foco queda en `body` — cubre: CA3, CA12
  - nota: falla hoy en dos pasadas: el perfil vuelve a estar habilitado pero el foco no está en su radio
  - nota: la espera vence en el main escribiendo locked_until en la base temporal (preparación de datos, como startup.e2e.ts); el renderer llega a la hora límite con el reloj falso
  - nota: añadida por /review: R32
- [x] T075 Devolver el foco al radio del elegido cuando pasa de en espera a disponible en una lista nueva — `src/renderer/auth/login-screen.tsx` — hecho cuando: T074 pasa (dos pasadas), axe sin violaciones serias en la Entrada y `auth.e2e.ts` completo en verde — cubre: CA3, CA12 — depende: T074
  - nota: en la sincronización, si el elegido estaba en espera en la lista anterior y en la nueva está disponible, se le devuelve el foco
  - nota: e2e completo 34/34; axe de la Entrada en auth.e2e.ts:54
  - nota: añadida por /review: R32
## Integración y documentación
- [x] T090 Actualizar `docs/architecture.md` según «Impacto en arquitectura» del plan (módulos auth, users, audit, support y design-preview; Datos; Backend → Autenticación; Frontend → Routing con ADR 0008; Contrato entre capas) — depende: T061
  - nota: Módulos (auth, users, audit, support, vista de diseño), Datos (users, audit_events solo anexada, install_id), Frontend → Routing (ADR 0008), Backend → Autenticación (ADR 0007) y Contrato entre capas (13 canales y orden del registro)
- [x] T091 Actualizar `docs/deployment.md` (primer admin en la entrega, procedimiento de soporte con el archivo firmado, rollback a 0.1.0), `docs/observability.md` (eventos de log y de auditoría nuevos; registro de auditoría «en uso»; OB1.a y OB1.b descritas por corrección) y `.ai/project.yaml → observability.audit.events` · verificación manual: seguir el procedimiento de soporte en la PC de desarrollo con un archivo firmado real: restablece al admin, pide contraseña nueva y queda en la Bitácora; repetir el mismo archivo → rechazado — depende: T044, T045, T058, T061
  - nota: deployment.md: primer admin en la entrega, «Restablecer al administrador (soporte)» y rollback de 0.2.0 a 0.1.0; observability.md: eventos 002, tabla de auditoría, estado «en uso», OB1.a/OB1.b descritas por corrección; project.yaml: audit.events
  - nota: la Bitácora muestra el motivo de un restablecimiento de soporte rechazado (archivo dañado, firma no válida, de otro equipo, vencido, ya usado, administrador desconocido)
  - nota: sign-reset.mjs usa readline: muestra la contraseña al teclearla (dicho en deployment.md) y con entrada por tubería pierde la segunda respuesta; en terminal funciona
  - nota: verificación manual OK 2026-12-15 (usuario): recorrido con la app compilada, carpeta de datos temporal y la clave real: firma → aplica → Contraseña nueva → Bitácora → archivo borrado; el mismo archivo otra vez → rechazado «ya usado»
- [x] T092 Marcar spec como `implemented`
  - nota: suite final 2026-12-15: Vitest 249/249, lint y typecheck limpios, e2e 26 pasan y 4 omitidos (los empaquetados: dist/win-unpacked bloqueado por OneDrive; T028 comprobado sobre un empaquetado en el scratchpad)
  - nota: el bloqueo de dist/ no era OneDrive sino VS Code (Electron abre los .asar del workspace); tras recargarlo, dist/win-unpacked regenerado: packaged.e2e 4/4 en dos pasadas y la suite e2e completa 30/30 sin omitidos (2026-12-15)
  - nota: gitleaks 8.30.1 (binario oficial de Windows, SHA-256 comprobado con el checksums.txt de la release, que coincide con el hash de ADR 0006 para linux) sobre todo el historial, 2026-12-15: 4 hallazgos `generic-api-key`, todos contraseñas inventadas de tests (falsos positivos), que harían fallar el job de secretos de CI; decide /review (p. ej. `.gitleaksignore` con estas huellas): 20d04762eb2b6bdde7b1d13b3c5bb8676369fb45:src/main/ipc/channels/users-channels.test.ts:generic-api-key:31 · 408a6ea2f93fac83d974b15d068c94f4f3777fd1:src/main/auth/auth-service.test.ts:generic-api-key:153 · 408a6ea2f93fac83d974b15d068c94f4f3777fd1:src/main/auth/auth-service.test.ts:generic-api-key:201 · 408a6ea2f93fac83d974b15d068c94f4f3777fd1:src/main/auth/auth-service.test.ts:generic-api-key:244

## Despliegue (lo ejecuta `/release`)
- [x] T095 Desplegar a staging y verificar criterios de aceptación — en esta app, "staging" es la PC de prueba con Windows:
  - Instalar 0.2.0 sobre 0.1.0 → existe el respaldo `…-esquema-1.sqlite`, `db.migration.applied` versión 2 y abre «Crear administrador» (P6, P7).
  - Crear el admin, salir y entrar → de Enter al marco en < 2 s en la PC de prueba (RNF).
  - Rollback de ensayo: reinstalar 0.1.0 y copiar el respaldo → abre «Base lista · esquema 1».
  - nota: prueba de entrega OK 2026-12-16 (agente, a petición del usuario) en esta PC con `Refaccionaria Setup 0.2.0.exe` (SHA-256 6299a49d…236c3, commit c656029, tag local v0.2.0-rc.1) sobre `Refaccionaria Setup 0.1.0.exe` (SHA-256 7eb1c3d8…fd89a), con la carpeta de datos real apartada antes y restaurada después:
  - 0.1.0 instalada en silencio abre con «Versión 0.1.0 · Base lista · esquema 1».
  - 0.2.0 encima: log `app.start` 0.2.0 → `db.backup.created` `refaccionaria-20261216-201305-esquema-1.sqlite` → `db.migration.applied` versión 2; abre «Crear administrador» con el foco en Nombre.
  - Admin creado con teclado, `Ctrl+Q` y entrada: de `Enter` a `auth.login.ok` 1,12 s (incluye SendKeys y scrypt); el Marco abre en Usuarios. Log sin nombres ni contraseña.
  - Rollback de ensayo: 0.1.0 reinstalada y el respaldo copiado sobre `data/refaccionaria.sqlite` (comprobado: solo migración 1) → «Versión 0.1.0 · Base lista · esquema 1».
  - Desinstalación silenciosa: borra solo `%LOCALAPPDATA%\Programs\Refaccionaria`; repos y datos intactos.
  - Método: el ejecutable empaquetado no admite depuración remota (fuses, TM7), así que no se puede manejar con Playwright; se usó teclado por SendKeys, capturas de pantalla, el log y la base. Prueba **con red**; la entrega al taller se prueba sin red (T097).
- [x] T096 Aprobación humana para producción
  - aprobado por RickssDev el 2026-12-16 20:22 para v0.2.0 («desplegar v0.2.0 a produccion»)
- [x] T097 Desplegar a producción y vigilar métricas del plan (Rollout) — entrega en la PC del taller junto al dueño, que crea su perfil; verificar Bitácora y `logs/app.log` sin nombres
  - nota: PR #3 fusionado en `main` (a18377a); etiqueta anotada `v0.2.0` sobre c656029 (el commit del instalador probado, SHA-256 6299a49d…236c3) y `v0.2.0-rc.1` subidas el 2026-12-16; CI de `main` en verde. La instalación física en el taller (sin red, con el dueño creando su perfil, Bitácora y `logs/app.log` sin nombres) la hace el usuario con ese instalador
- [x] T098 Marcar spec como `released`

## Cobertura
| Criterio | Tarea(s) de test | Tarea(s) de implementación |
|---|---|---|
| CA1 | T016, T024, T027 | T038, T041, T053, T056 |
| CA2 | T016, T024 | T038, T041, T051, T057 |
| CA3 | T016, T024, T065, T069, T074 | T038, T057, T066, T070, T075 |
| CA4 | T015, T024 | T037, T041, T050, T053 |
| CA5 | T011, T017, T025, T067 | T030, T039, T042, T052, T059, T068 |
| CA6 | T016, T017, T019, T024 | T038, T039, T040, T053, T058, T068 |
| CA7 | T017, T025 | T039, T042, T059 |
| CA8 | T014, T016, T025, T067 | T034, T038, T041, T052, T060, T068 |
| CA9 | T014, T019, T021, T023, T026 | T034, T036, T040, T045, T050, T061 |
| CA10 | T013, T020, T022 | T032, T041, T042 |
| CA11 | T018 | T043, T044, T045 |
| CA12 | T024, T025, T026, T069, T071, T074 | T050, T051, T053, T059, T060, T070, T072, T075 |
| CA13 | T012, T016, T017, T019, T021, T022, T025, T063, T067 | T033, T038, T039, T040, T045, T061, T064 |
| CA14 | T011, T012, T025 | T030, T033, T042, T061 |

| Amenaza (TM#) | Tarea(s) de control | Tarea(s) de test |
|---|---|---|
| TM1 | T038, T057, T066 | T016, T024, T065 |
| TM2 | T034, T040, T042 | T021, T026 |
| TM3 | T040, T058 | T019, T024 |
| TM4 | T040, T045 | T019, T026 |
| TM5 | T032, T041, T042 | T013, T020, T022 |
| TM6 | T030, T033 | T012 |
| TM7 | T039 | T017 |
| TM8 | T043, T044 | T018 |
| TM9 | T035, T041, T042 | T020 |
| TM10 | T038 | T016 |
| TM11 | T038, T066 | T016, T065 |
| TM12 | T043, T044 | T018 |

| Cambio del plan (módulo) | Tarea(s) |
|---|---|
| docs/design/system.md, system.html, src/renderer/styles/tokens.css | T001, T010 |
| migrations/0002-usuarios-y-bitacora.sql | T011, T030 |
| src/main/db/ids.ts | T013, T031 |
| src/main/auth/passwords.ts | T013, T032 |
| src/main/auth/session.ts | T015, T037 |
| src/main/auth/auth-service.ts | T016, T038, T065, T066 |
| src/main/users/users-service.ts | T017, T039, T063, T064 |
| src/main/audit/audit-log.ts | T012, T033 |
| src/main/support/support-reset.ts, public-key.ts | T018, T043, T044 |
| src/main/ipc/registry.ts | T019, T040 |
| src/main/ipc/channels/auth.ts, users.ts, audit.ts | T020, T021, T041, T042 |
| src/main/index.ts | T045 |
| src/shared/access/policy.ts | T014, T034 |
| src/shared/ipc/channels.ts | T036 |
| src/shared/schemas/auth.ts, users.ts, audit.ts | T035 |
| src/shared/domain/password-rules.ts | T014, T034 |
| src/preload/index.ts | T036 |
| src/renderer/main.tsx, src/renderer/app/app-shell.tsx | T053, T070, T072 |
| src/renderer/components/ | T050, T051, T052 |
| src/renderer/auth/ | T056, T057, T058, T068, T070, T075 |
| src/renderer/users/, src/renderer/account/, src/renderer/audit/ | T059, T060, T061, T068, T072 |
| src/renderer/styles/base.css | T050, T051, T052 |
| src/renderer/design-preview/, vite.design.config.ts, script design:preview | T028, T054, T055 |
| scripts/support/generate-keys.mjs, sign-reset.mjs | T018, T043 |
| e2e/auth.e2e.ts, users.e2e.ts, access.e2e.ts; security, offline, startup, helpers/launch.ts | T023, T024, T025, T026, T027, T067, T069, T071, T074 |
| .gitleaksignore | T073 |
| docs/security.md, docs/observability.md, .ai/project.yaml, docs/architecture.md, docs/deployment.md, docs/roadmap.md | T062, T090, T091 |

| Requisito no funcional | Tarea(s) de test o verificación manual (T095) |
|---|---|
| Entrada < 2 s | T024 · T095 |
| WCAG 2.2 AA y todo con teclado | T024, T025, T026 |
| Sin red | T027 |
| Ni contraseñas ni nombres en el log | T022 |
| Permisos en el main | T021 |
