---
updated: 2026-12-03
---

# Roadmap

**Etapa actual:** mvp. Propuesta offline para el cliente (la web vive en `refaccionaria-web`).

## Objetivos
| # | Objetivo | Criterio de éxito | Spec | Estado |
|---|---|---|---|---|
| 1 | Proyecto base | `pnpm install`, `dev`, `test`, `lint`, `typecheck` y `build:win` funcionan; ventana Electron endurecida con SQLite y migraciones; dependencias verificadas en un ADR; gitleaks, semgrep y SCA instalados; CI de GitHub en verde; auditoría de la plantilla hecha. Riesgos: RS4.a, RS4.b, RS4.c | [001](specs/001-proyecto-base/spec.md) | cumplido (v0.1.0, 2026-12-13) |
| 2 | Usuarios, respaldo e inventario | Login local con roles; productos, compatibilidades, entradas y ajustes por movimientos; respaldo y restauración. Riesgos: RS2.a, RS2.b; RS3.a, RS3.b; RS1.a; fuera RS1.b → pendientes; RD1.a, RD1.b, RD1.c; RD2.a, RD2.b; OB1.a, OB1.b | [002](specs/002-usuarios-sesion/spec.md) (usuarios); 003 catálogo, 004 existencias, 005 respaldo por crear | en curso |
| 3 | Mostrador y notas | Venta con teclado; efectivo con nota térmica; tarjeta con Point manual y nº de operación; cancelaciones y devoluciones. Riesgos: RD3.a, RD3.b | — | pendiente |
| 4 | Gastos, ganancias y nómina semanal | Registro de gastos, reporte de ingresos/costos/ganancia por periodo, pagos semanales a empleados | — | pendiente |
| 5 | Instalador y entrega | Instalador probado con actualización desde la versión anterior y manual del cliente. Riesgos: RD4.a | — | pendiente |

## Próxima etapa
Pasar a **producción** (entrega al cliente) cuando el cliente elija esta propuesta y tenga todos
los objetivos liberados, prueba de actualización superada, impresora confirmada y retención de
registros acordada.

## Pendientes y deuda
- Deuda de la spec 001 (aceptada en `/review`, 2026-12-09 y 2026-12-13):
  - Pantalla y accesibilidad — 001/R12 `aria-keyshortcuts` y `<kbd>` dentro del nombre del botón · 001/R13 `aria-describedby` del botón de cierre al aviso · 001/R14 `onClose` estable · 001/R15 versión visible en «preparando» · 001/R16 token de tamaño del ícono · 001/R45 JSDoc de `StartupScreen` en su sitio.
  - Estilos y tokens — 001/R17 colores literales en TS centralizados · 001/R44 `unit-allowed-list` en lugar de `unit-disallowed-list`.
  - Tests — 001/R19 test de RunAsNode con carpeta temporal · 001/R20 medición de arranque robusta · 001/R27 CA2 comprobando el log `network.blocked` · 001/R35 aserción redundante del fixture · 001/R37 versiones de gitleaks, osv-scanner y semgrep contra ADR 0006 · 001/R40 tests unitarios del guardián de red, `isAppUrl` y `parseCspViolation`.
  - Datos — 001/R21 límite conocido de la regla ESLint de SQL · 001/R22 motivo `out-of-order` en el migrador · 001/R23 `bundledMigrations` una sola vez · 001/R24 helper compartido de tests de base de datos.
  - Electron y seguridad — 001/R25 módulo `window/urls.ts` · 001/R43 romper la importación circular `csp-log` ↔ `create-main-window` (con R25) · ~~001/R26 validar el emisor IPC antes de los canales con rol~~ (atendida en 002: `isTrustedSender` en el registro, TM4) · 001/R28 fuses verificados en el binario empaquetado · 001/R29 DevTools revisado a mano en cada entrega · 001/R30 orígenes completos en desarrollo · 001/R31 guardas en `web-contents-created` · 001/R38 oyente de CSP en el preload, en fase de captura · 001/R39 validar el formato de `csp.blocked` · 001/R41 `app.fatal` sin rutas absolutas · 001/R42 guardián de red dentro de `bootstrap`.
  - CI — 001/R18 e2e empaquetados obligatorios en CI · 001/R32 semgrep con hashes · 001/R33 `persist-credentials: false` · 001/R34 avisos de osv sin puntuación visibles.
- Primera entrega al taller: probar el instalador **sin red** (en v0.1.0 la prueba manual fue con red; el modo sin red lo cubre `e2e/offline.e2e.ts`).
- RS1.b: cifrado de la base y de los respaldos (spec propia, si el cliente lo pide).
- Integración por API con la Point Smart (requiere internet; cambiaría P12 con una enmienda).
- Modelo de impresora térmica del cliente.
- Retención de registros (con el cliente).
- Diseño de las pantallas de escritorio a 1366/1920 px con `/design-spec NNN` en cada spec.
