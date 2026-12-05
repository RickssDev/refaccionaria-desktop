---
status: proposed
updated: 2026-12-03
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
| Dominio | `src/shared/domain` | Productos, movimientos, ventas, gastos, ganancias, nómina semanal; cálculos en centavos (sin E/S) | — |
| Esquemas | `src/shared/schemas` | Contrato zod entre renderer y main | Dominio |
| Main | `src/main` | Ventanas, IPC con guardas de rol, auth local, repositorios SQLite, migraciones, respaldos, impresión, log local | Dominio, SQLite |
| Preload | `src/preload` | API cerrada expuesta al renderer (`contextBridge`) | Esquemas |
| Renderer | `src/renderer` | Pantallas React: mostrador, inventario, gastos, nómina, reportes, usuarios | Esquemas, sistema de diseño |
| Migraciones | `migrations/` | SQL de SQLite | — |

Las rutas definitivas las fija la spec `001-proyecto-base`.

## Flujo principal
Venta en mostrador: el empleado busca la pieza por código, medida o nombre (atajo `F2`) →
agrega a la nota → cobra:
- **Efectivo:** el main registra la venta, los movimientos de inventario y la auditoría en una
  transacción, e imprime la nota en la impresora térmica.
- **Tarjeta:** el empleado teclea el total en la Point Smart, captura el número de operación y el
  main registra la venta igual (la Point imprime su voucher).

## Datos
- Motor: SQLite local en `%APPDATA%/Refaccionaria` (nunca junto al ejecutable), modo WAL.
- Acceso: SQL parametrizado; driver y *query builder* (p. ej. better-sqlite3 + Drizzle) se deciden en la spec 001 con ADR.
- Migraciones SQL versionadas, aplicadas al arrancar tras el respaldo automático (P7, P8).
- Entidades: Producto (código, nº de parte, marca, categoría, medidas, ubicación en anaquel,
  precio y costo en centavos), Compatibilidad (marca/modelo/año), Proveedor, Movimiento de
  inventario, Venta y líneas (folio, método, nº de operación), Gasto, Empleado, Periodo y pago de
  nómina semanal, Usuario (máx. 3), Sesión local, Evento de auditoría.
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
- Fuente de verdad: `src/shared/schemas` (zod) y los tipos de la API del preload.
- Versionado: mismo repo y mismo instalador; un cambio incompatible actualiza main, preload y renderer juntos.
- Cómo se regenera: no se genera; `pnpm typecheck` detecta incompatibilidades (comando real: spec 001).

## Despliegue
Instalador `.exe` para Windows generado en la PC del desarrollador y entregado con aprobación;
respaldo automático antes de migrar. Detalle en [deployment.md](deployment.md).

## Deuda técnica y riesgos observados
- Auditoría de la plantilla base: se hace en la spec `001-proyecto-base` con esta tabla:

| Valor de la plantilla | Dónde | Regla con la que choca | Acción |
|---|---|---|---|
| TODO(init): se llena en la spec 001 (revisar `webPreferences`, actualizador automático, DevTools en release, telemetría) | | | |

- El instalador sin firma de código mostrará la advertencia de Windows SmartScreen (RD4).
- La lógica de inventario y dinero se duplica con `refaccionaria-web` (ADR 0003).
