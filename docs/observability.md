---
status: accepted
updated: 2026-12-22
---

# Observabilidad y auditoría de Refaccionaria Escritorio

Estado de cada capacidad: **presente** · **configurada** · **en uso**. Solo "en uso" cuenta como
cubierta. Desde la spec 001 el log local y la correlación están en uso; la auditoría, desde la spec 002.

## Resumen
| Capacidad | Herramienta | Estado | Evidencia |
|---|---|---|---|
| Logs de aplicación | archivo rotativo en `%APPDATA%/Refaccionaria/logs` | en uso | `src/main/logging/logger.ts`, `logger.test.ts` |
| Agregación de logs | No aplica: sin red (P12) | — | — |
| Correlación por petición | `operation_id` por operación IPC | en uso | `src/main/ipc/registry.ts`, `registry.test.ts` |
| Registro de auditoría | tabla `audit_events` solo anexada en SQLite | en uso | `src/main/audit/audit-log.ts`, `audit-log.test.ts` |
| Métricas | No aplica: sin servidor | — | — |
| Trazas distribuidas | No aplica | — | — |
| Alertas | No aplica; avisos en la propia app (existencias bajas: en uso desde la spec 004, «Por surtir»; respaldo externo antiguo o diario fallido: en uso desde la spec 005) | en uso | — |

## Logs
- Formato: JSON por línea; campos: `timestamp`, `level`, `operation_id`, `actor_id` (si hay sesión), `message`, `context`.
- Nivel: desarrollo `debug` · release `info`.
- Destino y retención: `logs/app.log` con rotación por tamaño: 5 archivos de 5 MB (`app.log`, `app.1.log` … `app.4.log`).
- Qué **nunca** se registra: contraseñas, salarios, nombres y teléfonos de clientes, contenido de
  notas completas. El logger reemplaza por `[redactado]` el valor de toda clave que contenga (sin
  mayúsculas ni acentos) `password`, `contraseña`, `salario`, `sueldo`, `phone`, `teléfono`, `celular`,
  `token`, `secret`, `customer`, `cliente`, `email` o `correo`, también en objetos anidados y listas.
- Eventos actuales (spec 001): `app.start`, `app.second-instance`, `app.uncaught`, `app.unhandled`,
  `app.fatal`, `window.created`, `db.backup.created`, `db.backup.failed`, `db.migration.applied`, `db.migration.failed`, `db.open.failed`,
  `ipc.rejected`, `ipc.failed`, `ipc.handled` (debug), `navigation.blocked`, `window.blocked`,
  `webview.blocked`, `network.blocked`, `csp.blocked` (directiva efectiva), `permission.denied`. Las URL bloqueadas se registran solo con esquema y host.
- Eventos de la spec 002 (con `actor_id` y, sobre perfiles, `targetId`; nunca nombres ni
  contraseñas): `auth.setup`, `auth.login.ok`, `auth.login.failed`, `auth.login.locked`,
  `auth.lockout`, `auth.logout`, `auth.password.changed`, `auth.password.rejected`,
  `user.created`, `user.role-changed`, `user.deactivated`, `user.reactivated`,
  `user.password-reset`, sus rechazos `<acción>.rejected` (warn, con `reason`: `duplicate-name`,
  `limit-profiles`, `limit-admins`, `last-admin`, `self`), `access.denied` (canal y motivo), `access.denied.audit-failed`,
  `ipc.untrusted-sender`, `support.reset.applied`, `support.reset.rejected` (motivo),
  `support.reset.failed`.
- Eventos de la spec 003 (con `actor_id`, `targetId` y, en ediciones, los nombres de los campos;
  nunca su contenido): `product.created`, `product.updated`, `product.price-changed`,
  `product.deactivated`, `product.reactivated`, `model.created`, `model.updated`, `model.deleted`,
  `category.created`, `category.updated`, `category.deleted`, y sus rechazos `<acción>.rejected`
  (warn, con `reason`: `duplicate`, `in-use`).
- Eventos de la spec 004 (con `actor_id`, `targetId` y `kind`, el tipo de movimiento; nunca cantidades,
  costos ni notas): `stock.entry`, `stock.adjusted`.
- Eventos de la spec 005 (con `actor_id` si hay sesión, `kind`, `reason` y `schemaVersion`; nunca rutas
  elegidas, nombres de archivo de la USB ni contraseñas): `backup.created`, `backup.failed`,
  `backup.usb.created`, `backup.usb.failed`, `backup.rotated`, `backup.audit-failed`, `backup.clean-failed`, `restore.done`, `restore.rejected`,
  `restore.failed`, `restore.audit-failed`, `restore.locked`.
- Eventos de la spec 008 (con `actor_id`; nunca importes, qué piezas son ni números de operación): `sale.completed`
  (forma de pago y cuántas piezas distintas), `sale.rejected` (warn, con `reason`).
- Eventos de la spec 009 (con `actor_id`; nunca importes, motivo ni qué piezas son): `sale.cancelled` y `sale.returned`
  (cuántas piezas distintas), `sale.return-rejected` (warn, con `reason`).
- Eventos de la spec 010 (con `actor_id` y si es gasto o ingreso; nunca importes, conceptos ni motivos): `expense.created`,
  `expense.corrected`, `expense.removed`, `income.created`, `income.corrected`, `income.removed` y `ledger.rejected`
  (warn, con `reason`). La bitácora sí guarda los datos, lo que cambió y el motivo.

## Correlación
- No hay peticiones HTTP. Cada llamada IPC genera un `operation_id` que acompaña sus logs y su evento de auditoría.

## Registro de auditoría
Responde **quién hizo qué, sobre qué, cuándo y con qué resultado**. Eventos elegidos (decisión
del usuario, 2026-12-03).

| Evento | Obligatorio | Campos |
|---|---|---|
| Cambio de precio o costo | sí | actor, producto, antes → después, fecha |
| Movimiento de inventario (entrada, ajuste, devolución) | sí | actor, producto, cantidad, motivo, existencia antes → después, fecha |
| Alta, edición o baja de producto | sí | actor, producto, campos cambiados con antes → después (desde la 0.4.1; antes solo los nombres de los campos), fecha |
| Venta | sí (en uso desde la spec 008) | actor, folio, total, método de pago, nº de operación, cuántas piezas distintas, precios cambiados con antes → después, fecha |
| Cancelación o devolución | sí (en uso desde la spec 009) | actor, folio, importe regresado en efectivo, cómo se pagó la venta, motivo, piezas con cantidad y si venían buenas o dañadas, fecha |
| Pago de nómina semanal | sí | actor, empleado, periodo, importe, fecha |
| Registro o edición de gasto | sí | actor, concepto, importe antes → después, fecha |
| Primer administrador, entrada (correcta o rechazada), espera tras 5 fallos y salida | sí (spec 002, OB1.b) | actor o «sin sesión», perfil, resultado y motivo, fecha |
| Cambio de contraseña propia (también el rechazado) | sí (spec 002) | actor, resultado, fecha |
| Alta, rol, desactivación, reactivación y restablecimiento de un perfil | sí (spec 002) | actor, perfil, antes → después (rol), resultado (rechazo por límite), fecha |
| Alta, cambio o eliminación de una moto o categoría (`catalog_list_write`; también el rechazo por repetida o en uso) | sí (spec 003) | actor, moto o categoría, antes → después y cuántos modelos cambiaron, resultado, fecha |
| Acceso denegado a un canal | sí (spec 002) | actor o «sin sesión», canal, motivo, fecha |
| Copia en USB, completada o fallida (`backup_copy`) y falla del respaldo diario | sí (spec 005) | actor o «programa», fecha del respaldo, cuenta o no como externa, motivo, fecha |
| Restauración, completada, rechazada o fallida (`backup_restore`) | sí (spec 005) | actor, fecha y tipo del respaldo, de esta PC o de un archivo, equipo nuevo, motivo, fecha. Al restaurar se conserva la bitácora completa |
| Restablecimiento de soporte (aplicado o rechazado) | sí (spec 002) | «soporte», administrador, motivo del rechazo, fecha |

- Estado: **en uso** desde la spec 002 (antes solo presente).
- Almacenamiento: tabla `audit_events` en la misma base; **solo anexado** (triggers que rechazan `UPDATE`/`DELETE`) (P15).
- Retención: TODO(init) — por definir con el cliente (referencia: el SAT pide conservar la contabilidad 5 años).
- Quién puede leerlo: solo admin, desde la pantalla «Bitácora», del más reciente al más antiguo, 50 por página.

## Métricas y alertas
No aplica como servicio. Avisos dentro de la app:
| Aviso | Umbral | Canal |
|---|---|---|
| Existencia baja | mínimo por producto, o agotado | Catálogo: texto «Por surtir», total y botón «Ver por surtir» (spec 004) |
| Último respaldo externo | > 7 días, o nunca y el primer administrador tiene más de 7 días | Mostrador y Catálogo, solo para el administrador (spec 005) |
| Respaldo diario fallido | el de hoy no se pudo hacer | Mostrador, Catálogo y «Respaldos» (spec 005) |

## Sin servidor
- Fallos y bloqueos: errores no controlados al log local; el cliente lo envía a mano al reportar un problema.
- Herramientas que envían datos fuera del equipo: **ninguna** (P12).
- Log local: nunca salarios, contraseñas ni datos de clientes; nivel `info` en release.
- Varios usuarios en el mismo equipo: sí (hasta 3 perfiles) → `audit.required: true`.

## Brechas
### OB1 · Media — Logins y cambios de usuarios no se auditan
El usuario eligió auditar solo dinero e inventario; sin estos eventos no se puede saber quién
usó una cuenta ajena o cambió permisos.
**Estado: mitigado (v0.2.0)** — todas sus correcciones liberadas en la spec 002.
Correcciones:
- OB1.a Registrar logins exitosos y fallidos en el log local (sin datos personales) — estado: mitigada (v0.2.0): `auth.login.*` con `actor_id`/`targetId` (spec 002)
- OB1.b Confirmar con el usuario si se añaden a la auditoría formal — estado: mitigada (v0.2.0): confirmado 2026-12-13; van a la bitácora (spec 002)

## Brechas por confirmar
- Retención de auditoría y registros contables — depende de: acuerdo con el cliente — cómo confirmarla: preguntar al cliente y actualizar `.ai/project.yaml → observability.audit.retention`.

## No determinado
- Espacio en disco disponible en la PC del taller.
