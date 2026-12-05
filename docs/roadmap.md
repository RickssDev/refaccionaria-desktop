---
updated: 2026-12-03
---

# Roadmap

**Etapa actual:** mvp. Propuesta offline para el cliente (la web vive en `refaccionaria-web`).

## Objetivos
| # | Objetivo | Criterio de éxito | Spec | Estado |
|---|---|---|---|---|
| 1 | Proyecto base | `pnpm install`, `dev`, `test`, `lint`, `typecheck` y `build:win` funcionan; ventana Electron endurecida con SQLite y migraciones; dependencias verificadas en un ADR; gitleaks, semgrep y SCA instalados; CI de GitHub en verde; auditoría de la plantilla hecha. Riesgos: RS4.a, RS4.b, RS4.c | [001](specs/001-proyecto-base/spec.md) | pendiente |
| 2 | Usuarios, respaldo e inventario | Login local con roles; productos, compatibilidades, entradas y ajustes por movimientos; respaldo y restauración. Riesgos: RS2.a, RS2.b; RS3.a, RS3.b; RS1.a; fuera RS1.b → pendientes; RD1.a, RD1.b, RD1.c; RD2.a, RD2.b; OB1.a, OB1.b | — | pendiente |
| 3 | Mostrador y notas | Venta con teclado; efectivo con nota térmica; tarjeta con Point manual y nº de operación; cancelaciones y devoluciones. Riesgos: RD3.a, RD3.b | — | pendiente |
| 4 | Gastos, ganancias y nómina semanal | Registro de gastos, reporte de ingresos/costos/ganancia por periodo, pagos semanales a empleados | — | pendiente |
| 5 | Instalador y entrega | Instalador probado con actualización desde la versión anterior y manual del cliente. Riesgos: RD4.a | — | pendiente |

## Próxima etapa
Pasar a **producción** (entrega al cliente) cuando el cliente elija esta propuesta y tenga todos
los objetivos liberados, prueba de actualización superada, impresora confirmada y retención de
registros acordada.

## Pendientes y deuda
- RS1.b: cifrado de la base y de los respaldos (spec propia, si el cliente lo pide).
- Integración por API con la Point Smart (requiere internet; cambiaría P12 con una enmienda).
- Modelo de impresora térmica del cliente.
- Retención de registros (con el cliente).
- Diseño de las pantallas de escritorio a 1366/1920 px con `/design-spec NNN` en cada spec.
