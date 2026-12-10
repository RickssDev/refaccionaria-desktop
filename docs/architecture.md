---
status: accepted
updated: 2026-12-09
---

# Arquitectura de Refaccionaria Escritorio

## Resumen
App de escritorio Electron para Windows, 100 % offline, con SQLite local. El proceso **main**
concentra datos, reglas de negocio, autorización, respaldos e impresión; el **renderer** (React)
solo muestra pantallas y habla con el main por un `preload` con una lista cerrada de funciones
(P11). La usan el admin y hasta dos empleados en la PC del taller. Es una de las dos propuestas
para el cliente; la web vive en `refaccionaria-web` y no se sincroniza con esta (decisión del
usuario, 2026-12-03).

## Diagrama de componentes
```mermaid
flowchart LR
  U[Admin / empleado] --> R[Renderer React]
  R -- preload: API cerrada --> M[Proceso main]
  M --> DOM[Dominio y cálculos]
  M --> SQL[(SQLite local)]
  M --> BAK[Respaldos .sqlite]
  M --> PRN[Impresora térmica ESC/POS]
  U -. cobra con tarjeta .-> POINT[Point Smart: fuera del sistema]
```

## Módulos
| Módulo | Ruta | Responsabilidad | Depende de |
|---|---|---|---|
| Contrato | `src/shared/ipc/channels.ts`, `src/shared/schemas/`, `src/shared/access/policy.ts` | Lista cerrada de canales, esquemas zod, tipos de la API del preload, roles y regla de acceso | zod |
| Dominio | `src/shared/domain` (desde el objetivo 2) | Productos, movimientos, ventas, gastos, ganancias, nómina semanal; cálculos en centavos (sin E/S) | — |
| Main · arranque | `src/main/index.ts`, `src/main/bootstrap.ts` | Instancia única, carpeta de datos, log y guardián de red; `bootstrap` hace base → canales → ventana y, si algo falla, registra `app.fatal` y sale con 1 | todos los de main |
| Main · ventana | `src/main/window/` | Ventana endurecida (sandbox, aislamiento, sin DevTools en entrega, solo navega a su `index.html`, ventanas bloqueadas), guardián de red (solo archivos de la carpeta del renderer) y registro de violaciones de CSP (`csp.blocked`) | Electron |
| Main · IPC | `src/main/ipc/registry.ts`, `src/main/ipc/channels/` | Registro de canales: regla de acceso obligatoria → zod → handler; errores con código fijo y `operation_id` | Contrato, log |
| Main · datos | `src/main/db/` | Conexión `node:sqlite` (WAL), respaldo en caliente, migrador con checksum y transacción, arranque de datos | `node:sqlite` |
| Main · log | `src/main/logging/logger.ts` | Log JSON por línea con rotación, niveles y redacción de claves sensibles | — |
| Preload | `src/preload/index.ts` | `window.api` con la lista cerrada de funciones (`contextBridge`), compilado a CommonJS | Contrato |
| Renderer | `src/renderer/` | Pantallas React con tokens del sistema de diseño (`styles/tokens.css`) y fuentes autoalojadas | Contrato, sistema de diseño |
| Migraciones | `migrations/NNNN-nombre.sql` | SQL de SQLite, incluido en el bundle del main | — |
| Empaquetado | `electron-builder.yml`, `build/icon.png`, `scripts/build-icon.mjs` | Instalador NSIS x64 por usuario en carpeta fija, fuses de Electron, ícono | electron-builder |

## Flujo principal
Venta en mostrador: el empleado busca la pieza por código, medida o nombre (atajo `F2`) →
agrega a la nota → cobra:
- **Efectivo:** el main registra la venta, los movimientos de inventario y la auditoría en una
  transacción, e imprime la nota en la impresora térmica.
- **Tarjeta:** el empleado teclea el total en la Point Smart, captura el número de operación y el
  main registra la venta igual (la Point imprime su voucher).

## Datos
- Motor: SQLite 3.54 con el módulo integrado `node:sqlite` de Electron/Node 24, sin driver nativo ni query builder (ADR 0005). Modo WAL, claves foráneas activas.
- Ubicación: `app.getPath('userData')` = `%APPDATA%/Refaccionaria` (nunca junto al ejecutable):
  `data/refaccionaria.sqlite`, `backups/refaccionaria-AAAAMMDD-HHmmss-esquema-N.sqlite`, `logs/app.log` (+ `app.1…4.log`).
- Acceso: SQL siempre parametrizado en módulos de `src/main/db/`; ESLint rechaza plantillas con expresiones y concatenación en `prepare`/`exec` (P10).
- Migraciones: archivos `migrations/NNNN-nombre.sql` incluidos en el bundle del main; tabla `schema_migrations(version, name, checksum, applied_at)` con SHA-256 del SQL. Al arrancar: verificar checksums → respaldar si hay pendientes sobre una base con esquema → aplicar todas las pendientes en una sola transacción. Una migración editada o fallida deja la base como estaba y la app en `migration-failed`; la pantalla solo indica la carpeta de respaldos si el respaldo existe (P7, P8).
- Entidades: Producto (código, nº de parte, marca, categoría, medidas, ubicación en anaquel,
  precio y costo en centavos), Compatibilidad (marca/modelo/año), Proveedor, Movimiento de
  inventario, Venta y líneas (folio, método, nº de operación), Gasto, Empleado, Periodo y pago de
  nómina semanal, Usuario (máx. 3), Sesión local, Evento de auditoría. Hoy (spec 001) solo existe `app_meta`.
- Identificadores: UUID v7; folios de venta consecutivos legibles (`F-000124`).

## Integraciones externas
Ninguna en tiempo de ejecución (P12). Dispositivos locales:
| Dispositivo | Uso | Notas |
|---|---|---|
| Impresora térmica 58/80 mm (ESC/POS) | Nota de venta en efectivo y copia | modelo por confirmar; librería y ADR en su spec |
| Point Smart de Mercado Pago | Cobro con tarjeta | sin integración: captura manual del nº de operación |

## Frontend
- Componentes y organización: React + TSX con Vite; componentes propios sobre tokens.
- Estado: llamadas al preload con una librería de *queries* (por decidir en spec 001).
- Routing: router del cliente dentro de la ventana; atajos de teclado globales para el mostrador.
- Design tokens / sistema de diseño: [docs/design/system.md](design/system.md).
- Accesibilidad: WCAG 2.2 AA y flujos completos con teclado (P21).

## Backend
- Contratos: esquemas zod en `src/shared/schemas` y API del preload (P20).
- Autenticación y autorización: correo y contraseña locales (hash scrypt o argon2id), máx. 3
  perfiles, sin recuperación (el admin restablece a los empleados), bloqueo por inactividad;
  guardas de rol en cada canal IPC (P9). Detalle en [security.md](security.md).
- Observabilidad: log local y auditoría en la base; detalle en [observability.md](observability.md).
- Seguridad: Electron endurecido (P11), sin red (P12).

## Contrato entre capas
- Fuente de verdad: `src/shared/ipc/channels.ts` (`CHANNELS`, `Api`, `IpcResult`) y `src/shared/schemas/` (zod). Main, preload y renderer los importan; nadie los redefine (P20).
- Canales actuales: `app:get-status` y `app:quit` (públicos). Un canal fuera de `CHANNELS` o sin regla de acceso impide arrancar.
- Versionado: mismo repo y mismo instalador; un cambio incompatible actualiza main, preload y renderer juntos.
- Cómo se verifica: `pnpm typecheck` (sin generación de código) y el e2e de seguridad, que compara `window.api` y los canales registrados con `CHANNELS`.

## Despliegue
Instalador `.exe` para Windows generado en la PC del desarrollador y entregado con aprobación;
respaldo automático antes de migrar. Detalle en [deployment.md](deployment.md).

## Deuda técnica y riesgos observados
- Auditoría de la plantilla base: se hace en la spec `001-proyecto-base` con esta tabla:

| Valor de la plantilla | Dónde | Regla con la que choca | Acción |
|---|---|---|---|
| `webPreferences` por defecto (sin sandbox explícito, Node posible en subframes) | `src/main/window/create-main-window.ts` | P11 | `contextIsolation`, `sandbox`, sin `nodeIntegration` (también en workers y subframes), `webviewTag: false`; test e2e |
| Actualizador automático y metadatos de publicación de electron-builder | `electron-builder.yml` | P12 | `publish: null`; sin `electron-updater` |
| DevTools y menú de aplicación en la versión de entrega | ventana y menú | P11, RS4.c | `devTools: !app.isPackaged`, `Menu.setApplicationMenu(null)`; fuses de inspector y RunAsNode desactivados |
| Telemetría | — | P12 | ninguna dependencia la incluye; guardián de red cancela toda petición externa |
| Preload ESM de electron-vite | `electron.vite.config.ts` | P11 (sandbox) | preload en CommonJS (`index.cjs`) |
| Carpeta de instalación elegible en NSIS | `electron-builder.yml` | integridad de los datos del usuario | carpeta fija `%LOCALAPPDATA%/Programs/Refaccionaria` (T048, incidente 2026-12-07) |

- El instalador sin firma de código mostrará la advertencia de Windows SmartScreen (RD4).
- La lógica de inventario y dinero se duplica con `refaccionaria-web` (ADR 0003).
