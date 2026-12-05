---
status: proposed
updated: 2026-12-03
---

# Observabilidad y auditoría de Refaccionaria Escritorio

Estado de cada capacidad: **presente** · **configurada** · **en uso**. Solo "en uso" cuenta como
cubierta. Hoy no hay código: todo es **propuesto**.

## Resumen
| Capacidad | Herramienta | Estado | Evidencia |
|---|---|---|---|
| Logs de aplicación | archivo rotativo en `%APPDATA%/Refaccionaria/logs` | propuesta | — |
| Agregación de logs | No aplica: sin red (P12) | — | — |
| Correlación por petición | `operation_id` por operación IPC | propuesta | — |
| Registro de auditoría | tabla `audit_events` solo anexada en SQLite | propuesta | — |
| Métricas | No aplica: sin servidor | — | — |
| Trazas distribuidas | No aplica | — | — |
| Alertas | No aplica; avisos en la propia app (existencias bajas, respaldo antiguo) | propuesta | — |

## Logs
- Formato: JSON por línea; campos: `timestamp`, `level`, `operation_id`, `actor_id` (si hay sesión), `message`, `context`.
- Nivel: desarrollo `debug` · release `info`.
- Destino y retención: archivo local con rotación (TODO(init): tamaño y días; propuesta 5 archivos de 5 MB).
- Qué **nunca** se registra: contraseñas, salarios, nombres y teléfonos de clientes, contenido de
  notas completas. El logger elimina claves de una lista negra.

## Correlación
- No hay peticiones HTTP. Cada llamada IPC genera un `operation_id` que acompaña sus logs y su evento de auditoría.

## Registro de auditoría
Responde **quién hizo qué, sobre qué, cuándo y con qué resultado**. Eventos elegidos (decisión
del usuario, 2026-12-03).

| Evento | Obligatorio | Campos |
|---|---|---|
| Cambio de precio o costo | sí | actor, producto, antes → después, fecha |
| Movimiento de inventario (entrada, ajuste, devolución) | sí | actor, producto, cantidad, motivo, existencia antes → después, fecha |
| Alta, edición o baja de producto | sí | actor, producto, campos cambiados, fecha |
| Venta | sí | actor, folio, total, método de pago, nº de operación, fecha |
| Cancelación o devolución | sí | actor, folio, motivo, importe, fecha |
| Pago de nómina semanal | sí | actor, empleado, periodo, importe, fecha |
| Registro o edición de gasto | sí | actor, concepto, importe antes → después, fecha |
| Login exitoso y fallido | no (no elegido) | ver OB1 |
| Cambio de usuarios o roles | no (no elegido) | ver OB1 |

- Almacenamiento: tabla `audit_events` en la misma base; **solo anexado** (triggers que rechazan `UPDATE`/`DELETE`) (P15).
- Retención: TODO(init) — por definir con el cliente (referencia: el SAT pide conservar la contabilidad 5 años).
- Quién puede leerlo: solo admin, desde la pantalla de bitácora.

## Métricas y alertas
No aplica como servicio. Avisos dentro de la app:
| Aviso | Umbral | Canal |
|---|---|---|
| Existencia baja | mínimo por producto | pantalla de inicio |
| Último respaldo externo | > 7 días | pantalla de inicio |

## Sin servidor
- Fallos y bloqueos: errores no controlados al log local; el cliente lo envía a mano al reportar un problema.
- Herramientas que envían datos fuera del equipo: **ninguna** (P12).
- Log local: nunca salarios, contraseñas ni datos de clientes; nivel `info` en release.
- Varios usuarios en el mismo equipo: sí (hasta 3 perfiles) → `audit.required: true`.

## Brechas
### OB1 · Media — Logins y cambios de usuarios no se auditan
El usuario eligió auditar solo dinero e inventario; sin estos eventos no se puede saber quién
usó una cuenta ajena o cambió permisos.
Correcciones:
- OB1.a Registrar logins exitosos y fallidos en el log local (sin datos personales) — estado: pendiente
- OB1.b Confirmar con el usuario si se añaden a la auditoría formal — estado: pendiente

## Brechas por confirmar
- Retención de auditoría y registros contables — depende de: acuerdo con el cliente — cómo confirmarla: preguntar al cliente y actualizar `.ai/project.yaml → observability.audit.retention`.

## No determinado
- Espacio en disco disponible en la PC del taller.
