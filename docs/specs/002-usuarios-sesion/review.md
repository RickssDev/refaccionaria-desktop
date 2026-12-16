---
spec: 002-usuarios-sesion
verdict: changes_requested
round: 1
date: 2026-12-15
base: 47b8a2e
head: db4ca0e
human_signoff: pending
---

# Review · 002 Usuarios y sesión

## Resumen
Cambios pedidos. CA13 no se cumple: los intentos rechazados en Usuarios (último administrador,
límite, el propio perfil, nombre repetido) no quedan en la bitácora ni en el log. Además, el
usuario decidió corregir antes de liberar los seis importantes: la carrera del bloqueo con intentos
simultáneos (TM1), el doble envío en las pantallas de contraseña, la Entrada que se vuelve a montar,
el foco al cambiar de sección o tras una acción de renglón, y los falsos positivos de gitleaks que
harían fallar el CI. Los 24 menores se aceptan como deuda.
Conteo: bloqueante 1 · importante 6 · menor 24

Revisión con cuatro subagentes de contexto limpio (Spec, Constitución + Calidad, Seguridad y
Accesibilidad), con el diff repartido por módulo (286 KB: main 175 KB, renderer 69 KB, e2e 41 KB).
El plugin `design` de Anthropic no está habilitado: la accesibilidad se revisó con la lista de la
skill.

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` | ✅ 249/249 (24 archivos; sin línea base de fallos) |
| `pnpm lint` | ✅ 0 errores (ESLint + stylelint) |
| `pnpm typecheck` | ✅ |
| `pnpm build` | ✅ |
| `pnpm test:e2e` | ✅ 30/30 en dos pasadas, también los 4 del paquete (`dist/win-unpacked` regenerado) |
| `python .ai/bin/aidd.py validate docs/specs/002-usuarios-sesion` | ✅ 0 errores |
| `evaluate.mjs` (Entrada y Marco, 1366 y 1920 px) | ✅ 9/9 puertas · 6/6 KPIs (`design/evaluacion-build-*.md`; G-sin-js retirada por decisión del usuario) |

## Criterios de aceptación
| CA | Test | Estado | Nota |
|---|---|---|---|
| CA1 | `auth-service.test.ts`, `e2e/auth.e2e.ts`, `e2e/startup.e2e.ts` | ✅ | |
| CA2 | `auth-service.test.ts`, `e2e/auth.e2e.ts` (entrar en < 2 s con teclado) | ✅ | |
| CA3 | `auth-service.test.ts` («intentos simultáneos»), `e2e/auth.e2e.ts` | ⚠ | En secuencia se cumple; con intentos simultáneos la espera se puede borrar (R2). La Entrada no anuncia el 5.º fallo (R4) |
| CA4 | `session.test.ts`, `e2e/auth.e2e.ts` | ✅ | |
| CA5 | `users-service.test.ts`, `e2e/users.e2e.ts` | ✅ | Doble envío del diálogo (R3) |
| CA6 | `users-service.test.ts`, `auth-service.test.ts`, `e2e/auth.e2e.ts` | ✅ | El e2e no entra con la contraseña restablecida (R10) |
| CA7 | `users-service.test.ts`, `e2e/users.e2e.ts` | ✅ | |
| CA8 | `password-rules.test.ts`, `auth-service.test.ts`, `e2e/users.e2e.ts` | ✅ | Doble envío (R3); errores buscados en toda la página (R9) |
| CA9 | `access.test.ts`, `registry.test.ts`, `e2e/access.e2e.ts` | ✅ | El e2e no comprueba la ausencia de cambios (R11) |
| CA10 | `passwords.test.ts`, `privacy.test.ts` | ✅ | |
| CA11 | `support-reset.test.ts`; verificación manual de T091 | ✅ | Acepta un administrador desactivado (R8) |
| CA12 | `e2e/auth.e2e.ts`, `e2e/users.e2e.ts`, `e2e/access.e2e.ts` | ⚠ | Foco al cambiar de sección y tras acciones de renglón (R5, R6) |
| CA13 | `audit-log.test.ts`, `auth-service.test.ts`, `users-service.test.ts`, `access.test.ts` | ❌ | Rechazos de Usuarios sin evento ni log (R1) |
| CA14 | `audit-channels.test.ts`, `e2e/users.e2e.ts` | ✅ | |

## Conformidad con el plan
- Cambios fuera del plan: ninguno sin justificar. Los 6 archivos sin tarea que los cite vienen de
  tareas vecinas: `migrator.test.ts` (T011, migración 0002), `db/startup.ts` (T045), `.gitignore` y
  `eslint.config.js` (`out-design/`, T054), `startup-screen.tsx` (`onReady`, T053) y
  `renderer/app/ipc.ts` (ayudante de las pantallas).
- Partes del plan sin implementar: ninguna. T062 solo cambia docs.
- Sin cambios en `electron-builder.yml`, `.github/workflows/ci.yml` ni en los lockfiles.

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P2 Tests primero | ✅ | Pares test → implementación en `tasks.md`; controles comprobados rompiéndolos (notas de las tareas) |
| P4 Secretos fuera del repo | ✅ | Clave privada fuera del repo; `support-reset.test.ts` busca claves privadas en el repo; gitleaks: 4 falsos positivos (R7) |
| P5 Arquitectura con ADR | ✅ | ADR 0007 y 0008; `docs/architecture.md` actualizado (T090) |
| P7 / P8 Respaldo y migración atómica | ✅ | `migrations.test.ts`, `migrator.test.ts`; respaldo antes del restablecimiento de soporte |
| P9 Guarda de rol en cada canal | ✅ | `registry.ts`; `access.test.ts` recorre CHANNELS × 4 sesiones |
| P10 Validación zod y SQL parametrizado | ✅ | Esquemas `.strict()`; solo `prepare` con `?`; regla ESLint de SQL |
| P11 Electron endurecido | ✅ | Emisor confiable (`index.ts:38-42`); `e2e/security.e2e.ts` compara `window.api` con CHANNELS |
| P12 Sin red | ✅ | `e2e/offline.e2e.ts` recorre entrada y Usuarios |
| P13 / P14 Dinero y existencias | ➖ | No aplica en esta spec |
| P15 Auditoría solo anexada | ✅ / ❌ | Triggers y `audit-log.test.ts`; faltan los rechazos de Usuarios (R1) |
| P20 Contrato único | ✅ | `src/shared` como fuente; límites repetidos en la UI (R19, menor) |
| P21 Teclado y atajos visibles | ✅ | `<kbd>` en cada acción; e2e solo con teclado |
| P22 Sistema de diseño | ✅ | Solo tokens (stylelint); `evaluate.mjs` 9/9 · 6/6 |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks 8.30.1 (binario oficial, SHA-256 comprobado) | ⚠ 4 hallazgos `generic-api-key`: contraseñas inventadas de tests, falsos positivos que harían fallar el job de secretos del CI (R7) |
| semgrep 1.187.0 (`p/typescript`, `p/react`, `p/nodejs`, `--metrics=off --error`) | ✅ 0 hallazgos, 0 errores |
| pnpm audit `--audit-level=high` | ✅ crít: 0 · alta: 0 · media: 4 · baja: 1 (electron-builder y eslint, anteriores; lockfile sin cambios) |
| osv-scanner 2.7.1 (binario oficial, SHA-256 comprobado) | ✅ máximo 6.9, solo en dependencias de desarrollo anteriores (CI falla con ≥ 7.0) |
| contenedores, DAST | ➖ no aplica |

| Tema OWASP (2025) | Resultado | Evidencia |
|---|---|---|
| A01 Control de acceso | ✅ | `registry.ts:56,115`; `policy.ts:28-35` deniega por defecto; `access.test.ts`; emisor confiable `index.ts:38-42` |
| A02 Configuración | ✅ | Sin cambios en el endurecimiento de Electron; `e2e/security.e2e.ts` |
| A03 Cadena de suministro | ✅ | Sin dependencias nuevas; herramientas de seguridad fijadas por hash (ADR 0006) |
| A04 Fallas criptográficas | ✅ | scrypt N=2^17, `timingSafeEqual`; Ed25519 verificado antes de parsear; `maxmem` amplio con huella manipulada (R15, menor) |
| A05 Inyección | ✅ | SQL con `?`; sin `innerHTML` ni `eval` en el renderer |
| A06 Diseño inseguro | ❌ | Bloqueo TM1 eludible con intentos simultáneos (R2) |
| A07 Autenticación | ✅ / ❌ | Enumeración cubierta (TM10); carrera del bloqueo (R2); sin límite en «contraseña actual» (R12, menor) |
| A08 Integridad | ✅ | Archivo de soporte firmado, de un solo uso y ligado al equipo (TM8) |
| A09 Registro y alertas | ❌ | Rechazos de Usuarios sin evento (R1) |
| A10 Manejo de excepciones | ✅ | El renderer solo recibe código y `operationId`; `isTrustedSender` falla cerrado |

Controles del modelo de amenazas: TM2–TM12 existen y sus tests fallarían sin ellos. TM1 y TM11 se
cumplen en secuencia; el test de concurrencia lanza justo 5 intentos y no detecta R2.

## Observabilidad
- Eventos de auditoría de la spec emitidos y probados: sí para entrada, espera, salida, cambio de
  contraseña, altas y cambios correctos, accesos denegados y soporte (`auth-service.test.ts`,
  `users-service.test.ts`, `access.test.ts`, `support-reset.test.ts`); **no** para los rechazos de
  Usuarios (R1, bloqueante).
- Datos sensibles en logs del código tocado: ninguno. Los logs llevan ids y no nombres;
  `privacy.test.ts` revisa `app.log`, la base y la bitácora.
- `operation_id` (el `request_id` de esta app) presente en los logs nuevos de IPC: sí; los de
  soporte al arrancar no tienen llamada IPC (documentado en la migración 0002).

## Hallazgos
| ID | Severidad | Archivo:línea | Hallazgo | Sugerencia |
|---|---|---|---|---|
| R1 | bloqueante | `src/main/users/users-service.ts:118, 138, 143-144, 156, 162-165, 178` | CA13 pide que todo intento de alta, desactivación, reactivación, cambio de rol o restablecimiento quede con su resultado. Solo se audita el rechazo por límite al crear, y ese rechazo no va al log (`:132`). Nombre repetido, `self`, `last-admin` y `limit` en rol o reactivación no dejan rastro | Auditar cada rechazo con `detail.reason` y su log equivalente (T063, T064) |
| R2 | importante | `src/main/auth/auth-service.ts:170-196`; `auth-service.test.ts:272-279` | TM1: la espera se comprueba antes del `await verify` y no se relee en la rama de acierto. La línea 193 toma cualquier `locked_until` como espera terminada y la 196 la borra. Con 6+ llamadas simultáneas (renderer comprometido) se borra la espera o entra un acierto en vuelo. El test usa justo 5 intentos y no lo detecta | Releer la fila en la transacción en las dos ramas (T065, T066) |
| R3 | importante | `src/renderer/account/my-password-screen.tsx:24`; `auth/new-password-screen.tsx:33`; `users/user-dialog.tsx:28, 75` | Sin guarda de envío en curso: el doble `Enter` manda dos `auth:change-password`. El segundo falla con la contraseña ya cambiada, pinta un error falso y deja en la bitácora un «rechazado» falso | `busy` y botón deshabilitado como en la Entrada (T067, T068) |
| R4 | importante | `src/renderer/auth/login-screen.tsx:43, 68-70, 149`; `app/app-shell.tsx:54` | El `key={JSON.stringify(profiles)}` vuelve a montar la Entrada en cada actualización. La región de estado nace con el texto, así que el 5.º fallo no se anuncia. Cuando termina la espera de otro perfil se pierde lo escrito y el foco | Actualizar sin volver a montar (T069, T070) |
| R5 | importante | `src/renderer/app/app-shell.tsx:80`; `users/users-screen.tsx:71`; `audit/audit-screen.tsx:83` | Al entrar al Marco o cambiar de sección (`Alt+U`, `Alt+B`) el elemento con foco se desmonta y el foco cae en `body` | Foco al `h1` de la sección (T071, T072) |
| R6 | importante | `src/renderer/users/users-screen.tsx:47, 172` | Tras «Desactivar» o «Reactivar» con el ratón, el botón con foco desaparece y el foco cae en `body` | Devolver el foco al radio del perfil (T071, T072) |
| R7 | importante | `src/main/ipc/channels/users-channels.test.ts:31`; `src/main/auth/auth-service.test.ts:153, 201, 244` | gitleaks marca 4 contraseñas inventadas de tests (falsos positivos: bases temporales en `mkdtemp`). Sin `.gitleaksignore`, el job de secretos del CI fallará al hacer push, y `/release` exige CI en verde | Las 4 huellas exactas en `.gitleaksignore` (T073) |
| R8 | menor | `src/main/support/support-reset.ts:109` | La consulta del administrador no filtra `active = 1`: un archivo a nombre de un administrador desactivado se aplica, pero ese perfil no puede entrar | `AND active = 1` o un motivo `inactive-admin` |
| R9 | menor | `e2e/users.e2e.ts:148-151` | CA8: los errores se buscan en toda la página; no se comprueba que «No coincide…» esté asociado a «Confirmación» | `toHaveAccessibleDescription` por campo |
| R10 | menor | `e2e/users.e2e.ts:124-135` | CA6: tras restablecer, el e2e no entra con la contraseña temporal | Entrar como Luis y afirmar «Contraseña nueva» |
| R11 | menor | `e2e/access.e2e.ts:21-28` | CA9: solo comprueba FORBIDDEN; no comprueba que «Intruso» no se creó | Afirmar la ausencia como admin |
| R12 | menor | `src/main/auth/auth-service.ts:247-251` | Sin límite de fallos de la contraseña actual en «Mi contraseña», con una sesión que no caduca (cada fallo queda auditado) | Contador o espera, o cerrar la sesión tras N fallos |
| R13 | menor | `scripts/support/sign-reset.mjs:82-83`; `generate-keys.mjs:47` | El CLI muestra la contraseña temporal (documentado) y pierde la segunda respuesta si se le pasa por tubería; la clave privada es PKCS8 sin passphrase | Leer sin eco; cifrar el PEM o exigir volumen cifrado |
| R14 | menor | `src/main/support/support-reset.ts:141-143` | Sin test de «el respaldo falla → base intacta y archivo presente» | Test con `backupDatabase` que lance |
| R15 | menor | `src/main/auth/passwords.ts:7, 33` | `verifyPassword` acepta parámetros que llevan `maxmem` a unos 8 GiB con una huella manipulada (solo vía base o archivo firmado) | Bajar el tope de `r` o fijar `maxmem` |
| R16 | menor | `src/shared/schemas/users.ts:7-8` | zod cuenta unidades UTF-16 y las reglas cuentan puntos de código: más de 128 caracteres da un fallo de infraestructura en lugar del error junto al campo | Margen en zod o `maxLength` en el input; constantes compartidas |
| R17 | menor | `src/main/auth/auth-service.ts:72` | «Escribe tu nombre.» también al crear el perfil de otra persona | Texto neutro o por parámetro |
| R18 | menor | `src/renderer/audit/audit-screen.tsx:117` | «Cargar más» sin guarda: dos pulsaciones duplican la página y las `key` | Guarda de carga |
| R19 | menor | `users-screen.tsx:12, 80`; `user-dialog.tsx:11-14`; `audit-log.ts:27`; `auth-service.ts:12`; `audit-screen.tsx:43` | Límites 3/2, `AUDIT_PAGE_MAX`, `NAME_MAX` y etiquetas de rol repetidos a mano | Constantes en `src/shared` y `ROLE_LABEL` |
| R20 | menor | `src/main/auth/auth-service.ts:78` | `inTransaction` vive en auth-service y otros módulos dependen de él solo por eso | Moverlo a `src/main/db/` |
| R21 | menor | `use-shortcuts.ts:13`; `base.css:413-423`; `e2e/access.e2e.ts:75, 86` | Código muerto: parámetro `enabled`, CSS de `.r[role="option"]`, `void electronApp` | Quitarlo |
| R22 | menor | `users-service.test.ts:188-192`; `support-reset.test.ts:212, 229`; `auth-service.test.ts:251` | Tests mejorables: escenario difícil de leer, nombre que promete más de lo que prueba, «verifica con la clave pública» sin verificar la firma, «sin sesión no cambia nada» sin comparar | Ajustar aserciones y nombres |
| R23 | menor | `scripts/support/sign-reset.mjs:17, 22` | Repite `PARAMS` y `comparableKey` (`\p{Mn}` frente al rango combinante del main) sin test de paridad | Unificar y probar la paridad |
| R24 | menor | `src/main/auth/auth-service.ts:184` | Un `auth:login` con sesión abierta la sustituye sin registrar la salida anterior | Registrar el cierre o rechazar |
| R25 | menor | `my-password-screen.tsx:22`; `new-password-screen.tsx:31` | Espacios al final de línea | Quitarlos |
| R26 | menor | `src/renderer/components/field.tsx:48` | Cada campo tiene su `role="alert"` además del del formulario: anuncios redundantes con varios errores | Error sin `alert` (el foco y `aria-describedby` ya lo leen) |
| R27 | menor | `src/renderer/app/app-shell.tsx:46` | La pantalla de fallo nace con el texto dentro de `role="alert"` | Foco en el `h1` |
| R28 | menor | `src/renderer/auth/new-password-screen.tsx:51` | El `h1` es «Contraseña nueva»; `design.md` dice «Elige tu contraseña nueva» | Registrar la decisión o alinear |
| R29 | menor | `src/renderer/styles/base.css:152-158` | Sin estilo de botón deshabilitado (system.md: 50 %); `:hover` y `:active` siguen activos | `.button:disabled` con token |
| R30 | menor | `src/renderer/styles/base.css:491` | Las etiquetas de los radios de Rol miden menos que `--touch-min` | `min-height: var(--touch-min)` |
| R31 | menor | `src/renderer/components/use-shortcuts.ts:6` | `comboOf` ignora Shift y Meta, `repeat` e `isComposing` | Incluir Shift y filtrar |

Descartado: «`auth.password.rejected` fuera del plan»; está documentado en `docs/observability.md`
(T091).

## Preparación para release
- Rollback factible: sí. `0002` solo crea tablas y triggers; el migrador respalda antes de
  aplicarla y `deployment.md` describe la vuelta a 0.1.0 restaurando el respaldo de esquema 1.
- Migraciones compatibles con la versión anterior: solo *expand*; ninguna fase *contract*.
- Feature flags: el plan no pide ninguno (app offline sin canal remoto).
- Docs actualizadas: `architecture.md` (T090), `deployment.md`, `observability.md` y
  `project.yaml` (T091), `security.md` y roadmap (T062). Los riesgos RS2, RS3 y OB1 siguen
  «pendiente (implementada en 002)»; `/release` los marca.
- SCA: sin vulnerabilidades críticas ni altas.

## Tareas añadidas
- T063, T064 ← R1
- T065, T066 ← R2
- T067, T068 ← R3
- T069, T070 ← R4
- T071, T072 ← R5, R6
- T073 ← R7

## Aceptados sin tarea
Aceptados por el usuario el 2026-12-15 como deuda:
- **R8** → roadmap: el restablecimiento de soporte acepta un administrador desactivado
- **R9** → roadmap: e2e de CA8 con errores buscados en toda la página
- **R10** → roadmap: e2e de CA6 sin entrar con la contraseña restablecida
- **R11** → roadmap: e2e de CA9 sin comprobar que no hubo cambios
- **R12** → roadmap: sin límite de fallos de la contraseña actual en «Mi contraseña»
- **R13** → roadmap: el CLI de soporte muestra la contraseña; clave privada sin passphrase
- **R14** → roadmap: sin test del fallo de respaldo en el restablecimiento de soporte
- **R15** → roadmap: tope de memoria de scrypt con una huella manipulada
- **R16** → roadmap: longitud en zod (UTF-16) frente a las reglas (puntos de código)
- **R17** → roadmap: «Escribe tu nombre.» al crear el perfil de otra persona
- **R18** → roadmap: «Cargar más» sin guarda de carga
- **R19** → roadmap: límites, tamaños y etiquetas de rol repetidos
- **R20** → roadmap: `inTransaction` a `src/main/db/`
- **R21** → roadmap: código muerto (parámetro `enabled`, CSS de `option`, `void electronApp`)
- **R22** → roadmap: aserciones y nombres de tests mejorables
- **R23** → roadmap: paridad de `sign-reset.mjs` con el main
- **R24** → roadmap: un login con sesión abierta no registra la salida anterior
- **R25** → roadmap: espacios al final de línea
- **R26** → roadmap: `role="alert"` por campo además del del formulario
- **R27** → roadmap: pantalla de fallo con la alerta ya rellena
- **R28** → roadmap: título de «Contraseña nueva» frente a `design.md`
- **R29** → roadmap: estilo de botón deshabilitado
- **R30** → roadmap: radios de Rol bajo `--touch-min`
- **R31** → roadmap: `comboOf` sin Shift, Meta, `repeat` ni `isComposing`
