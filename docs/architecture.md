---
status: accepted
updated: 2026-12-29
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
| Dominio | `src/shared/domain/` | Reglas sin E/S que comparten main y renderer. Hoy: contraseñas, importes en centavos (`money.ts`, único lugar que los lee y escribe), clave normalizada para buscar y comparar (`lookup-key.ts`), años de compatibilidad (`fitment.ts`), límites del catálogo (`catalog-rules.ts`), cantidades en milésimas enteras (`quantity.ts`, único lugar que las lee y escribe) y reglas de un movimiento (`stock-rules.ts`) y reglas de la nota, el cobro y el folio (`sales-rules.ts`) y reglas de cancelar y devolver (`returns-rules.ts`). Llegarán gastos, ganancias y nómina | — |
| Main · arranque | `src/main/index.ts`, `src/main/bootstrap.ts` | Instancia única, carpeta de datos, log y guardián de red; `bootstrap` hace base → canales → ventana y, si algo falla, registra `app.fatal` y sale con 1 | todos los de main |
| Main · ventana | `src/main/window/` | Ventana endurecida (sandbox, aislamiento, sin DevTools en entrega, solo navega a su `index.html`, ventanas bloqueadas), guardián de red (solo archivos de la carpeta del renderer) y registro de violaciones de CSP (`csp.blocked`) | Electron |
| Main · IPC | `src/main/ipc/registry.ts`, `src/main/ipc/channels/` | Registro de canales: regla de acceso obligatoria → zod → handler; errores con código fijo y `operation_id`. Modo exclusivo (`createExclusiveGate`): mientras se restaura espera a las llamadas en curso (30 s como máximo) y responde `BUSY` a las nuevas, salvo `app:*` | Contrato, log |
| Main · autenticación | `src/main/auth/` | Contraseñas scrypt, sesión en memoria del main, primer admin, entrada con espera tras 5 fallos, cambio de contraseña (ADR 0007) | Main · datos, auditoría |
| Main · usuarios | `src/main/users/` | Alta, rol, activar/desactivar y restablecer con contraseña temporal; límites de 3 activos y 2 administradores; nunca deja sin administrador | Main · datos, auditoría |
| Main · catálogo | `src/main/catalog/` | Búsqueda, ficha, opciones y código propuesto (`catalog-queries.ts`); alta, edición, activar y desactivar (`products-service.ts`); motos y categorías (`lists-service.ts`). Cada cambio y su evento van en la misma transacción | Dominio, Main · datos, auditoría |
| Main · existencias | `src/main/stock/` | Entradas y ajustes (`stock-service.ts`): movimiento, costo y eventos en la misma transacción; el `id` de la captura evita duplicados. Historial paginado por orden real (`stock-queries.ts`) | Dominio, Main · datos, catálogo, auditoría |
| Main · ventas | `src/main/sales/` | Cobrar (`sales-service.ts`): vuelve a leer precio y existencia, y guarda venta, renglones, movimientos y evento en una sola transacción; el `id` de la nota evita cobrar dos veces y el folio es el mayor + 1. Cancelar y devolver (`returns-service.ts`): calcula el dinero con lo cobrado y lo ya regresado, y guarda la devolución, las entradas de las piezas buenas y el evento juntos, sin tocar la venta; el `id` de la captura evita regresar el dinero dos veces. Precios de la nota, lista del día por hora con ventas y devoluciones, y búsqueda (`sales-queries.ts`) | Dominio, Main · datos, catálogo, existencias, auditoría |
| Main · cuentas | `src/main/ledger/` | Gastos y otros ingresos (`ledger-service.ts`): anotar, corregir y quitar añaden una versión con su evento en la misma transacción; el `id` de la captura evita duplicados y la versión vista evita pisar un cambio. Cuentas de un periodo (`ledger-queries.ts`): se calculan al leer desde ventas, devoluciones, movimientos y apuntes; nada se guarda sumado | Dominio, Main · datos, catálogo, ventas, existencias, auditoría |
| Main · auditoría | `src/main/audit/` | Escribe y pagina la bitácora (`audit_events`) con nombres resueltos y detalle saneado | Main · datos |
| Main · soporte | `src/main/support/`, `scripts/support/` | Código del equipo (`install_id`) y restablecimiento del admin con un archivo firmado Ed25519 al arrancar; la clave privada y el script de firma viven fuera del instalador (ADR 0007) | Main · datos, auditoría |
| Main · respaldos | `src/main/backups/` | Diario, copia a USB, estado y turno único (`backup-service.ts`); validación de un archivo por estructura completa (`backup-file.ts`); restauración (`restore-service.ts`) publicada en caliente (`publish.ts`), con la bitácora unida; disco físico, red y espacio (`disk.ts`); limpieza al abrir, reloj del diario y espera al salir (`lifecycle.ts`) (ADR 0009) | Main · datos, IPC, autenticación, auditoría |
| Main · datos | `src/main/db/` | Conexión `node:sqlite` (WAL), respaldo en caliente, migrador con checksum y transacción, `inTransaction` para todos los servicios, arranque de datos | `node:sqlite` |
| Main · log | `src/main/logging/logger.ts` | Log JSON por línea con rotación, niveles y redacción de claves sensibles | — |
| Preload | `src/preload/index.ts` | `window.api` con la lista cerrada de funciones (`contextBridge`), compilado a CommonJS | Contrato |
| Renderer | `src/renderer/` | Pantallas React con tokens del sistema de diseño (`styles/tokens.css`) y fuentes autoalojadas; `app/app-shell.tsx` elige la pantalla según `auth:get-state` (ADR 0008) | Contrato, sistema de diseño |
| Vista de diseño | `src/renderer/design-preview/`, `vite.design.config.ts` | Las pantallas reales con un `window.api` falso, compiladas en `out-design/` para `evaluate.mjs`; nunca entra en `out/` ni en el instalador (`e2e/packaged.e2e.ts`) | Renderer |
| Migraciones | `migrations/NNNN-nombre.sql` | SQL de SQLite, incluido en el bundle del main | — |
| Empaquetado | `electron-builder.yml`, `build/icon.svg` (origen del ícono), `build/icon.png` (generado), `scripts/build-icon.mjs` | Instalador NSIS x64 por usuario en carpeta fija, fuses de Electron, ícono | electron-builder |

## Flujo principal
Venta en mostrador: el empleado busca la pieza por código, medida o nombre →
agrega a la nota → cobra:
- **Efectivo:** el main registra la venta, los movimientos de inventario y la auditoría en una
  transacción. Imprimir la nota en la impresora térmica llegará en una spec posterior.
- **Tarjeta:** el empleado teclea el total en la Point Smart, captura el número de operación y el
  main registra la venta igual (la Point imprime su voucher).

La nota sin cobrar vive solo en la ventana (`sales/use-note.ts`): sobrevive al cambio de sección y se
descarta, preguntando, al salir o cerrar. Si algo cambió mientras tanto, no se guarda y se muestra (spec 008).

## Datos
- Motor: SQLite 3.54 con el módulo integrado `node:sqlite` de Electron/Node 24, sin driver nativo ni query builder (ADR 0005). Modo WAL, claves foráneas activas.
- Ubicación: `app.getPath('userData')` = `%APPDATA%/Refaccionaria` (nunca junto al ejecutable):
  `data/refaccionaria.sqlite`, `backups/refaccionaria-AAAAMMDD-HHmmss-esquema-N[-diario|-antes-de-restaurar|-antes-de-soporte].sqlite` (sin sufijo, antes de actualizar), `logs/app.log` (+ `app.1…4.log`).
- Respaldos: se escriben como `.parcial`, se comprueban y se renombran. Solo los diarios se borran solos (quedan 30). En USB: `Refaccionaria AAAA-MM-DD HHmmss.sqlite`, en la carpeta elegida. `data/restaurar.tmp` es la copia preparada; se quita al terminar, al salir y al abrir.
- Acceso: SQL siempre parametrizado en módulos de `src/main/db/`; ESLint rechaza plantillas con expresiones y concatenación en `prepare`/`exec` (P10).
- Migraciones: archivos `migrations/NNNN-nombre.sql` incluidos en el bundle del main; tabla `schema_migrations(version, name, checksum, applied_at)` con SHA-256 del SQL. Al arrancar: verificar checksums → respaldar si hay pendientes sobre una base con esquema → aplicar todas las pendientes en una sola transacción. Una migración editada o fallida deja la base como estaba y la app en `migration-failed`; la pantalla solo indica la carpeta de respaldos si el respaldo existe (P7, P8).
- Entidades: Producto (código, nº de parte, marca, categoría, medidas, ubicación en anaquel,
  precio y costo en centavos), Compatibilidad (marca/modelo/año), Proveedor, Movimiento de
  inventario, Venta y líneas (folio, método, nº de operación), Gasto, Empleado, Periodo y pago de
  nómina semanal, Usuario (máx. 3), Sesión local, Evento de auditoría. Existen hoy: `app_meta`
  (incluye `install_id`, los nonces de soporte usados, `usb_copy_last`, `restore_attempts` y, dentro de cada copia, `backup_created_at`, `backup_kind` y `backup_by`), `users` (nombre único sin distinguir
  mayúsculas ni acentos, rol, activo, hash, contraseña pendiente, intentos y espera) y
  `audit_events` (quién, qué, sobre quién o sobre qué producto, modelo o categoría, resultado, detalle JSON y `operation_id`; solo anexada, con triggers que rechazan UPDATE y DELETE; migración
  `0002-usuarios-y-bitacora.sql`). Desde la migración `0003-catalogo.sql`: `categories`,
  `vehicle_models`, `products` (código único también frente a inactivos; un trigger impide borrarlos:
  se desactivan) y `product_fitments` (modelo con rango de años). Desde `0004-existencias.sql`: `stock_movements`, solo anexada
  (tipo, cambio, existencia antes y después, costo, nota y autor), y en `products` la unidad (`unit`), el
  mínimo (`min_milli`) y la existencia (`stock_milli`, `NULL` = «Sin contar»). La existencia la escribe la base al
  insertar un movimiento y sus triggers rechazan cualquier otra escritura (P14). Desde `0005-ventas.sql`: `sales` (`seq` es el folio; forma de pago, total, recibido o nº de operación único, y quién vendió) y `sale_lines` (código, nombre, precio, costo y precio del catálogo como eran al vender), las dos solo anexadas; el movimiento `venta` lleva su `sale_id`. `app_meta.folio_floor` evita repetir un folio después de restaurar. Desde `0006-devoluciones.sql`: `sale_returns` (cancelación o devolución de una venta, importe regresado siempre en efectivo, motivo y quién) y `sale_return_lines` (cuánto regresó de cada renglón, su importe y si venía buena o dañada), solo anexadas; sus triggers impiden regresar más de lo vendido o cobrado. Desde `0007-cuentas.sql`: `ledger_entries`, un gasto u otro ingreso por versiones solo anexadas (`alta`, `correccion`, `baja` con motivo); cuenta la más alta y sus triggers impiden saltarse una versión o seguir después de quitarlo. Los movimientos `merma` y `uso` guardan en `cost_cents` lo que costaba la pieza al salir. Los movimientos `cancelacion` y `devolucion` llevan su `return_id`. El estado de una venta («Cancelada», «Devuelta», «Con devolución») no se guarda: se deduce. Proveedor sigue pendiente. La
  sesión vive solo en memoria del main.
- Búsqueda del catálogo: cada producto guarda su `search_key` normalizada (sin acentos, mayúsculas, guiones ni espacios) y se compara palabra por palabra con parámetros, sin índice de texto completo.
- Identificadores: UUID v7; folios de venta consecutivos legibles (`F-000124`).

## Integraciones externas
Ninguna en tiempo de ejecución (P12). Dispositivos locales:
| Dispositivo | Uso | Notas |
|---|---|---|
| Impresora térmica 58/80 mm (ESC/POS) | Nota de venta en efectivo y copia | modelo por confirmar; librería y ADR en su spec |
| Discos y USB | Copias y restauración | `powershell.exe` de Windows, con ruta fija y solo una letra de unidad, dice si es otro disco físico; 5 s de tope y, si no responde, la copia no cuenta como externa |
| Point Smart de Mercado Pago | Cobro con tarjeta | sin integración: captura manual del nº de operación |

## Frontend
- Componentes y organización: React + TSX con Vite; componentes propios sobre tokens.
- Estado: llamadas al preload con una librería de *queries* (por decidir en spec 001).
- Routing: sin router (ADR 0008): una máquina de estados en `app/app-shell.tsx` (arranque → Crear administrador → Entrada → Contraseña nueva → Marco) y secciones del Marco filtradas con `can()`: Mostrador (inicial para los dos roles), Ventas, Catálogo, Usuarios, Respaldos (solo admin), Bitácora y Mi contraseña. Una captura con cambios registra una guarda y el marco pregunta antes de salir de ella. Sin atajos de teclado propios (spec 007; `test/repo/no-shortcuts.test.ts`).
- Design tokens / sistema de diseño: [docs/design/system.md](design/system.md).
- Accesibilidad: WCAG 2.2 AA y flujos completos con teclado y con ratón, sin atajos propios (P21).

## Backend
- Contratos: esquemas zod en `src/shared/schemas` y API del preload (P20).
- Autenticación y autorización (ADR 0007): nombre de perfil y contraseña locales (scrypt), máx. 3
  perfiles activos y 2 administradores, espera de 5 min tras 5 fallos, sesión sin expiración por
  inactividad; el admin restablece a los demás y el soporte restablece al admin con un archivo
  firmado. Guardas de rol en cada canal IPC (P9). Detalle en [security.md](security.md).
- Observabilidad: log local y auditoría en la base; detalle en [observability.md](observability.md).
- Seguridad: Electron endurecido (P11), sin red (P12).

## Contrato entre capas
- Fuente de verdad: `src/shared/ipc/channels.ts` (`CHANNELS`, `Api`, `IpcResult`) y `src/shared/schemas/` (zod). Main, preload y renderer los importan; nadie los redefine (P20).
- Canales actuales (44): `app:get-status`, `app:quit`; `auth:get-state`, `auth:setup-admin`, `auth:login`, `auth:logout`, `auth:change-password`; `users:list`, `users:create`, `users:set-role`, `users:set-active`, `users:reset-password` (solo admin); `audit:list` (solo admin); `catalog:search`, `catalog:get`, `catalog:options` (los dos roles); `catalog:search-inactive`, `catalog:next-code`, `catalog:create-product`, `catalog:update-product`, `catalog:set-active`, `catalog:save-model`, `catalog:delete-model`, `catalog:save-category`, `catalog:delete-category` (solo admin); `stock:save-movement`, `stock:history` (solo admin); `sale:quote`, `sale:complete`, `sale:mine` (los dos roles); `sale:complete-discounted`, `sale:list`, `sale:return` (solo admin); `ledger:get`, `ledger:list`, `ledger:save`, `ledger:remove` (solo admin); `backup:overview`, `backup:copy`, `backup:open`, `backup:restore`, `backup:discard` (solo admin) y `setup:open-backup`, `setup:restore` (sin sesión y solo sin perfiles). El último movimiento de cada pieza llega vacío a quien no puede ver el historial. Un canal fuera de `CHANNELS` o sin regla de acceso impide arrancar.
- Registro: emisor confiable (la ventana principal y su URL de la app) → regla de acceso de `src/shared/access/policy.ts` (un rechazo queda en el log y en la bitácora como `access.denied`) → bloqueo mientras la contraseña es temporal → zod de entrada → handler → zod de salida, que descarta campos de más.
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
