---
updated: 2026-12-30
---

# Roadmap

**Etapa actual:** mvp. Propuesta offline para el cliente (la web vive en `refaccionaria-web`).

## Objetivos
| # | Objetivo | Criterio de éxito | Spec | Estado |
|---|---|---|---|---|
| 1 | Proyecto base | `pnpm install`, `dev`, `test`, `lint`, `typecheck` y `build:win` funcionan; ventana Electron endurecida con SQLite y migraciones; dependencias verificadas en un ADR; gitleaks, semgrep y SCA instalados; CI de GitHub en verde; auditoría de la plantilla hecha. Riesgos: RS4.a, RS4.b, RS4.c | [001](specs/001-proyecto-base/spec.md) | cumplido (v0.1.0, 2026-12-13) |
| 2 | Usuarios, respaldo e inventario | Login local con roles; productos, compatibilidades, entradas y ajustes por movimientos; respaldo y restauración. Riesgos: RS2.a, RS2.b; RS3.a, RS3.b; RS1.a; fuera RS1.b → pendientes; RD1.a, RD1.b, RD1.c; RD2.a, RD2.b; OB1.a, OB1.b | [002](specs/002-usuarios-sesion/spec.md) (usuarios, liberada en v0.2.0); [003](specs/003-catalogo-compatibilidades/spec.md) (catálogo, liberada en v0.3.0); [004](specs/004-existencias/spec.md) (existencias, liberada en v0.4.0); [005](specs/005-respaldo-restauracion/spec.md) (respaldo, liberada en v0.7.0); fuera de lo planeado, a petición del usuario: [006](specs/006-colores-marca/spec.md) (colores) y [007](specs/007-sin-atajos/spec.md) (sin atajos), liberadas en v0.7.0 | cumplido (v0.7.0, 2026-12-28), salvo RD1.c, que se repite en cada entrega, y RD2.b, que pasa al objetivo 5 |
| 3 | Mostrador y notas | Venta con teclado; efectivo con nota térmica; tarjeta con Point manual y nº de operación; cancelaciones y devoluciones. Riesgos: RD3.a, RD3.b | [008](specs/008-venta-mostrador/spec.md) (vender y cobrar, liberada en v0.9.0); [009](specs/009-cancelaciones-devoluciones/spec.md) (cancelaciones y devoluciones, liberada en v0.9.0); después, nota impresa | en curso |
| 4 | Gastos, ganancias y nómina semanal | Registro de gastos, reporte de ingresos/costos/ganancia por periodo, pagos semanales a empleados | [010](specs/010-gastos-ganancias/spec.md) (gastos y ganancias, implementada, sin liberar); después, nómina semanal | en curso |
| 5 | Instalador y entrega | Instalador probado con actualización desde la versión anterior y manual del cliente. Riesgos: RD4.a; RD2.b (RD2.a, ya liberada en 005) | — | pendiente |

## Próxima etapa
Pasar a **producción** (entrega al cliente) cuando el cliente elija esta propuesta y tenga todos
los objetivos liberados, prueba de actualización superada, impresora confirmada y retención de
registros acordada.

## Pendientes y deuda
- Deuda de la spec 001 (aceptada en `/review`, 2026-12-09 y 2026-12-13):
  - Pantalla y accesibilidad — ~~001/R12 `aria-keyshortcuts` y `<kbd>` dentro del nombre del botón~~ (sin objeto desde 007: ya no hay atajos) · 001/R13 `aria-describedby` del botón de cierre al aviso · 001/R14 `onClose` estable · 001/R15 versión visible en «preparando» · 001/R16 token de tamaño del ícono · 001/R45 JSDoc de `StartupScreen` en su sitio.
  - Estilos y tokens — ~~001/R17 colores literales en TS centralizados~~ (atendida en 006 T010, T026 y T027: `brand-palette.test.ts` y `app-icon.test.ts` los atan a los tokens) · 001/R44 `unit-allowed-list` en lugar de `unit-disallowed-list`.
  - Tests — ~~001/R19 test de RunAsNode con carpeta temporal~~ (atendida en 004) · 001/R20 medición de arranque robusta · 001/R27 CA2 comprobando el log `network.blocked` · 001/R35 aserción redundante del fixture · 001/R37 versiones de gitleaks, osv-scanner y semgrep contra ADR 0006 · 001/R40 tests unitarios del guardián de red, `isAppUrl` y `parseCspViolation`.
  - Datos — 001/R21 límite conocido de la regla ESLint de SQL · 001/R22 motivo `out-of-order` en el migrador · 001/R23 `bundledMigrations` una sola vez · 001/R24 helper compartido de tests de base de datos.
  - Electron y seguridad — 001/R25 módulo `window/urls.ts` · 001/R43 romper la importación circular `csp-log` ↔ `create-main-window` (con R25) · ~~001/R26 validar el emisor IPC antes de los canales con rol~~ (atendida en 002: `isTrustedSender` en el registro, TM4) · 001/R28 fuses verificados en el binario empaquetado · 001/R29 DevTools revisado a mano en cada entrega · 001/R30 orígenes completos en desarrollo · 001/R31 guardas en `web-contents-created` · 001/R38 oyente de CSP en el preload, en fase de captura · 001/R39 validar el formato de `csp.blocked` · 001/R41 `app.fatal` sin rutas absolutas · 001/R42 guardián de red dentro de `bootstrap`.
  - CI — 001/R18 e2e empaquetados obligatorios en CI · 001/R32 semgrep con hashes · 001/R33 `persist-credentials: false` · 001/R34 avisos de osv sin puntuación visibles.
- Deuda de la spec 002 (aceptada en `/review`, 2026-12-15 y 2026-12-16):
  - Soporte y seguridad — 002/R8 el restablecimiento de soporte acepta un administrador desactivado · 002/R12 sin límite de fallos de la contraseña actual en «Mi contraseña» · 002/R13 el CLI de soporte muestra la contraseña; clave privada sin passphrase · 002/R15 tope de memoria de scrypt con una huella manipulada · 002/R23 paridad de `sign-reset.mjs` con el main · 002/R24 un login con sesión abierta no registra la salida anterior.
  - Tests — 002/R9 e2e de CA8 con errores buscados en toda la página · 002/R10 e2e de CA6 sin entrar con la contraseña restablecida · 002/R11 e2e de CA9 sin comprobar que no hubo cambios · 002/R14 sin test del fallo de respaldo en el restablecimiento de soporte · 002/R22 aserciones y nombres de tests mejorables · 002/R35 tests del main al límite de 5 s con la máquina cargada.
  - Pantalla y accesibilidad — 002/R17 «Escribe tu nombre.» al crear el perfil de otra persona · 002/R18 «Cargar más» sin guarda · 002/R26 `role="alert"` por campo además del del formulario · 002/R27 pantalla de fallo con la alerta ya rellena · 002/R28 título de «Contraseña nueva» frente a `design.md` · ~~002/R29 estilo de botón deshabilitado~~ (atendida en 005 T078) · 002/R30 radios de Rol bajo `--touch-min` · ~~002/R31 `comboOf` sin Shift, Meta, `repeat` ni `isComposing`~~ (atendida en 003; sin objeto desde 007) · 002/R33 cuenta atrás inflada un instante tras mucho rato con la Entrada abierta · 002/R36 rótulos de la Bitácora para los rechazos de Usuarios.
  - Código — 002/R16 longitud en zod (UTF-16) frente a las reglas (puntos de código) · 002/R19 límites, tamaños y etiquetas de rol repetidos · ~~002/R20 `inTransaction` a `src/main/db/`~~ (atendida en 003: `src/main/db/transaction.ts`) · 002/R21 código muerto (parámetro `enabled`, CSS de `option`, `void electronApp`) · 002/R34 guarda de doble envío copiada cuatro veces.
- ~~Indicador de foco de los títulos de sección más discreto: el recuadro grueso al entrar a Usuarios o Bitácora (R5 de 002) se ve pesado~~ (corregido en la ficha [2026-12-16-fix-foco-titulos](changes/2026-12-16-fix-foco-titulos.md); liberada en v0.3.0).
- ~~El test «ELECTRON_RUN_AS_NODE» de `e2e/packaged.e2e.ts` abre la app empaquetada sin carpeta de datos aparte~~ (atendido en 004: usa una carpeta temporal; también 001/R19).
- `INSERT OR REPLACE` se salta el borrado protegido de `audit_events` y de los productos sin movimientos (visto en 004). Ningún código lo usa y `test/repo/stock-writes.test.ts` lo vigila; se corrige con una migración aparte, que cierra también 004/R16.
- Deuda de la spec 004 (aceptada en `/review`, 2026-12-23):
  - Tests — ~~004/R11 `privacy.test.ts` busca cifras de 4 dígitos en un log con UUID: puede fallar por azar~~ (atendida en la ficha [2026-12-28-fix-privacidad-azar](changes/2026-12-28-fix-privacidad-azar.md)) · 004/R14 e2e del historial sin fecha, hora ni costo, ni entrada desde la ficha.
  - Datos y bitácora — ~~004/R12 unidad y mínimo con antes → después~~ (atendida en 003, T067) · 004/R16 `OR REPLACE` por `rowid` con claves foráneas apagadas.
  - Código y diseño — 004/R13 regla «por surtir», nombres de motivos y botones Entrada/Ajuste repetidos · 004/R15 tamaño de la existencia en la ficha frente a `system.md`.
  - Pantalla — ~~a 1366×768 «Guardar» queda cortado en la captura de un movimiento~~ (atendida en 007 T025: los motivos caben en una línea).
- ~~Spec 003 liberada sin `/review`~~ (hecha el 2026-12-23 en tres rondas; correcciones en v0.4.1).
- Deuda de la spec 003 (aceptada en `/review`, 2026-12-23):
  - Tests — 003/R14 descarte de respuestas viejas de la búsqueda · 003/R15 alta «sin ratón» que enfoca por código · 003/R16 duplicar sin comparar todos los campos · 003/R21 clave del nº de parte y avisos al editar · 003/R22 renombrar una categoría · 003/R23 «en uso» con un producto inactivo · 003/R24 texto literal en modelo y categoría.
  - Código y pantalla — 003/R20 el precio del renglón sin su nombre para el lector de pantalla · 003/R26 filtro del catálogo copiado en el total y en los renglones.
- Deuda de la spec 005 (aceptada en `/review`, 2026-12-23 y 2026-12-24):
  - Código y seguridad — 005/R19 registrar el nombre de un error inesperado al abrir o copiar · 005/R24 limitar el costo de la huella que trae un archivo en una PC nueva · 005/R25 endurecer la lectura del archivo (`cell_size_check`, `mmap_size`) · 005/R26 columnas de la bitácora escritas a mano al unirla · 005/R27 carpeta de respaldos del migrador opcional sin aviso · 005/R28 accesos a `app_meta` repetidos y código muerto en un test · 005/R37 «Cancelar» al restaurar en una PC nueva deja la copia preparada.
  - Tests — 005/R23 expresiones de `backup-text.test.ts` que no exigen todas las frases.
  - Prueba real pendiente — retirar una USB a media copia y restaurar en una PC sin datos (hoy, simulado y en e2e).
- Deuda de las specs 008 y 009 (aceptada en `/review`, 2026-12-29):
  - 008/R4 al borrar una parte de la fecha en «Ventas», el campo vuelve a hoy · 009/R1 volver a leer «Ventas» al salir de cancelar o devolver.
- A 1024 px, el ancho mínimo de la ventana, la barra del administrador no cabe y «Salir» queda cortado (visto en la prueba de la v0.9.0).
- Volver de la 0.9.0 a la 0.7.0 con el respaldo `esquema-4` no se ha probado con los instaladores.
- Primera entrega al taller: probar el instalador **sin red** (en v0.1.0 la prueba manual fue con red; el modo sin red lo cubre `e2e/offline.e2e.ts`).
- RS1.b: cifrado de la base y de los respaldos (spec propia, si el cliente lo pide).
- ~~La Barra del administrador ya no admite una quinta sección a 1366 px~~ (atendida en 008: seis secciones caben a 1366 px con «Mi contraseña» y «Salir» a la derecha).
- Confirmar con el primer cobro real de la Point cuántas cifras trae el nº de operación. La v0.9.0 se liberó sin ese dato, por decisión del usuario (2026-12-30): acepta de 6 a 12, y cambiarlo exige otra migración.
- Integración por API con la Point Smart (requiere internet; cambiaría P12 con una enmienda).
- Modelo de impresora térmica del cliente.
- Retención de registros (con el cliente).
- Diseño de las pantallas de escritorio a 1366/1920 px con `/design-spec NNN` en cada spec.
