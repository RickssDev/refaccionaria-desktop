---
status: proposed
updated: 2026-12-22
---

# Seguridad de Refaccionaria Escritorio

## Referencias
- OWASP Top 10: edición 2025 (la vigente al inicializar; actualizar al cambiar de edición)
- Nivel ASVS objetivo: 2, aplicado a la lógica del proceso main (confirmado por el usuario, 2026-12-03)
- Adicionales: guía de seguridad de Electron (electronjs.org/docs/latest/tutorial/security)
- Compliance: LFPDPPP (México) para datos de empleados y clientes. PCI DSS: no aplica; la app nunca toca datos de tarjeta (P17).

## Clasificación de datos
| Dato | Clasificación | Dónde vive | Protección |
|---|---|---|---|
| Contraseñas | restringida | SQLite | solo hash (scrypt o argon2id); nunca en logs |
| Sesión local | restringida | memoria del proceso main | sin expiración por inactividad (spec 002): termina con «Salir» o al cerrar la app; nunca en el renderer |
| Clave privada de soporte (Ed25519) | restringida | fuera del repo y del equipo del cliente, en la PC del desarrollador | nunca en el repo, los logs ni el instalador; el equipo solo lleva la clave pública (spec 002) |
| Datos de empleados y salarios | confidencial | SQLite | solo admin |
| Ventas | confidencial | SQLite | admin: todas; empleado: solo las suyas de hoy (`sale:mine` no acepta persona ni día). No se cambian ni se borran (spec 008) |
| Cancelaciones y devoluciones | confidencial | SQLite | las hace y ve completas solo el admin; el empleado ve en sus ventas de hoy qué se regresó, sin motivo ni quién lo hizo. No se cambian ni se borran; un motivo con 13 cifras o más se rechaza (spec 009) |
| Gastos, ganancias, nómina | confidencial | SQLite | solo admin |
| Nombre o teléfono de cliente en una venta (opcional) | confidencial | SQLite | fuera de logs |
| Número de operación de la Point | interna | SQLite | de 6 a 12 cifras: un número del largo de una tarjeta se rechaza y no se escribe en ningún registro (spec 008) |
| Catálogo, precios y costos | interna | SQLite | empleado: lectura, también del **costo** (riesgo aceptado por el usuario, 2026-12-21, spec 003); solo el admin cambia |
| Existencias y movimientos (con quién hizo cada uno) | interna | SQLite | empleado: ve cuánto hay; registrar y ver el historial, solo admin. Los movimientos no se editan ni se borran (spec 004) |
| Respaldos `.sqlite` | confidencial | `%APPDATA%` y USB | permisos de Windows; ver RS1 |

## Autenticación y autorización
- Mecanismo (spec 002): identificación por **nombre de perfil** y contraseña locales (sin
  correo), máx. 3 perfiles activos y 2 administradores; el admin se crea en el primer arranque;
  contraseñas con scrypt (N = 2^17). **Sin recuperación por correo** (decisión del usuario,
  2026-12-03): el admin restablece la de los demás con una contraseña temporal que obliga a
  cambiarla al entrar. Tras **5 intentos fallidos** el perfil queda en espera **5 minutos**. La
  sesión **no expira por inactividad**: termina con «Salir» o al cerrar la app.
- Si se pierde el acceso del admin: restablecimiento de soporte con un archivo firmado (Ed25519)
  para ese equipo, de un solo uso y válido 24 h; ver `docs/deployment.md`.
- Modelo de autorización: roles `admin` y `empleado` con matriz de permisos por acción (el
  empleado vende y consulta el inventario con sus precios y costos; no ve nómina, reportes de
  ganancias ni gastos, ni cambia precios). Al ver precio y costo puede calcular el margen de una
  pieza: el usuario lo aceptó el 2026-12-21 (spec 003).
- Dónde se aplica: guarda por canal IPC en el proceso main (P9).

## Superficie de ataque
| Punto de entrada | Tipo | Autenticado | Notas |
|---|---|---|---|
| Canales IPC del preload | IPC local | sesión local | lista cerrada; validación zod (P10, P11) |
| Archivo `data.sqlite` | archivo local | permisos de Windows | contiene todos los datos del negocio |
| Respaldos `.sqlite` (carpeta y USB) | archivo | ninguno | ver RS1. Al restaurar, el archivo no es de confianza: se copia aparte y se exige tamaño ≤ 2 GB, integridad, la estructura exacta de una versión conocida, datos válidos y un administrador; pide contraseña, con espera de 5 min tras 5 fallos (spec 005, ADR 0009) |
| Importación de archivos (si una spec la añade, p. ej. CSV de productos) | archivo | admin | validar como entrada externa |
| Instalador `.exe` | distribución | — | integridad: ver RD4 en deployment.md |
| `soporte/restablecer-soporte.json` en la carpeta de datos (spec 002) | archivo | firma Ed25519 | se lee solo al arrancar; equipo, vigencia (24 h) y nonce de un solo uso; rechazos auditados |

## Manejo de secretos
- La app no tiene secretos en tiempo de ejecución.
- Certificado de firma de código (si se adopta): fuera del repo, en la PC que genera el instalador.

## Herramientas
| Tipo | Herramienta | Comando | Estado | Cuándo corre |
|---|---|---|---|---|
| Secretos | gitleaks 8.30.1 | `gitleaks detect --no-banner --redact` | en-ci | /implement, CI |
| SAST | semgrep (reglas fijadas, sin métricas) | `semgrep scan --config p/typescript --config p/react --config p/nodejs --metrics=off --error` | en-ci (semgrep 1.187.0) | /implement (archivos tocados), /review |
| SCA (dependencias) | pnpm audit + osv-scanner 2.7.1 | `pnpm audit --audit-level=high && osv-scanner scan source -r .` (en CI falla solo con severidad ≥ 7.0, P19) | en-ci | /review, /release |
| Contenedores / IaC | — | — | no-aplica | no hay contenedores |
| DAST | — | — | no-aplica | no hay servicio de red |

Ninguna herramienta envía código ni metadatos a un servicio no aprobado abajo; semgrep con reglas
fijadas y `--metrics=off`. Se instalan en la spec 001.

## Permisos del agente
Reglas base en `shared/agent-security.md` del plugin. Específicas de este proyecto:
- Antigüedad mínima de paquetes nuevos: 7 días (pnpm `minimumReleaseAge`)
- Rutas protegidas adicionales: `electron-builder.yml`
- Servicios externos aprobados para enviar código o datos: ninguno
- Dominios de red que el agente necesita: registry.npmjs.org, github.com, electronjs.org (docs)

## Excepciones aceptadas
| ID | Hallazgo | Severidad | Motivo | Aprobado por | Vence |
|---|---|---|---|---|---|
| EX1 | tar 7.5.24 (transitiva de electron-builder): 19 avisos altos de escape de symlinks y DoS al extraer | alta | Solo empaquetado en la PC del desarrollador y en CI; extrae binarios oficiales de Electron/NSIS. La corrección es tar ≥ 8.0.2 (versión mayor, fuera del rango que pide electron-builder). Override y comprobación del instalador en T008 (spec 001). **Cerrada 2026-12-07:** override `tar` 8.0.2 (BlueOak-1.0.0, 2026-11-28); `pnpm audit --audit-level=high` sin hallazgos y el instalador se genera igual | usuario, 2026-12-04 | 2026-12-12 |

## Riesgos conocidos

### RS1 · Media — Base y respaldos sin cifrar (A04: fallas criptográficas)
Cualquiera con acceso a la PC o a una USB de respaldo puede leer ventas, salarios y hashes.

Correcciones:
- RS1.a Recomendar al cliente cuenta de Windows con contraseña y BitLocker — estado: implementada en pantalla («Respaldos», spec 005, v0.7.0); pendiente su texto en el manual del cliente (objetivo 5)
- RS1.b Evaluar cifrado de la base (p. ej. SQLCipher) y de los respaldos en una spec propia — estado: pendiente

### RS2 · Media — Pérdida de acceso del único admin
Sin recuperación de contraseña, si el admin la olvida nadie puede entrar.
**Estado: mitigado (v0.2.0)** — todas sus correcciones liberadas en la spec 002.

Correcciones:
- RS2.a Permitir dos perfiles admin (p. ej. dueño y encargado) — estado: mitigada (v0.2.0): hasta 2 administradores activos (spec 002)
- RS2.b Procedimiento de soporte documentado (restablecimiento con acceso físico a la PC y respaldo) — estado: mitigada (v0.2.0): archivo firmado de un solo uso, respaldo previo y auditoría (spec 002)

### RS3 · Alta — Escalada de privilegios del empleado (A01: control de acceso roto)
El empleado no debe ver nómina ni ganancias ni cambiar precios.
**Estado: mitigado (v0.2.0)** — matriz y tests liberados en la spec 002; cada spec que añada canales (nómina, ganancias, precios) los registra en la matriz y en `access.test.ts`.

Correcciones:
- RS3.a Matriz de permisos por rol en `src/shared` usada por las guardas IPC — estado: mitigada (v0.2.0): `src/shared/access/policy.ts` en el registro IPC (spec 002); sigue mitigada con los 12 canales del catálogo (`catalog.read`, `catalog.manage`; spec 003) y los 2 de existencias (`stock.manage`; spec 004); en la spec 008, por liberar, los 5 de ventas (`sales.sell`, `sales.discount`, `sales.read-all`); en la spec 009, por liberar, el de cancelar y devolver (`sales.return`); en la spec 010, por liberar, los 4 de cuentas (`ledger.manage`)
- RS3.b Tests de rechazo por canal IPC sin sesión o sin permiso (P9) — estado: mitigada (v0.2.0): matriz de `src/main/ipc/access.test.ts` y `e2e/access.e2e.ts` (spec 002); sigue mitigada: los canales del catálogo (spec 003) y de existencias (spec 004) están en las dos, y los de ventas (specs 008 y 009, por liberar) y de cuentas (spec 010, por liberar) también

### RS4 · Alta — Renderer comprometido con acceso al sistema (A05/A08: configuración, integridad)
Un XSS en el renderer con Electron mal configurado da acceso a archivos y procesos.

Correcciones:
- RS4.a `contextIsolation`, `sandbox`, sin `nodeIntegration` y preload con lista cerrada, con test (P11) — estado: mitigada (v0.1.0; spec 001: `e2e/security.e2e.ts`)
- RS4.b CSP sin orígenes remotos ni `unsafe-eval`; navegación y `window.open` bloqueados — estado: mitigada (v0.1.0; spec 001: `e2e/security.e2e.ts`, `e2e/offline.e2e.ts`; navegación solo a `index.html` y `csp.blocked` tras la review)
- RS4.c DevTools deshabilitadas en builds de release — estado: mitigada (v0.1.0; spec 001: `e2e/packaged.e2e.ts`, verificación manual de T046)

Estado del riesgo: mitigado en v0.1.0 (todas sus correcciones mitigadas).
