---
status: accepted
updated: 2026-12-22
---

# Despliegue de Refaccionaria Escritorio

> Regla innegociable: ningún instalador se entrega al cliente sin aprobación humana explícita.

"Desplegar" aquí es **generar el instalador y entregarlo** a la PC del taller (decisión del
usuario, 2026-12-03). No hay servidor.

## Entornos
| Entorno | URL | Rama / disparador | Aprobación | Datos |
|---|---|---|---|---|
| local | `pnpm dev` en la PC del desarrollador | cualquier rama | ninguna | ficticios |
| prueba de entrega | instalador en una PC o máquina virtual limpia con la versión anterior instalada | tag `vX.Y.Z-rc.N` | el usuario | copia anonimizada o ficticios |
| entrega | instalador `.exe` instalado en la PC del cliente | tag `vX.Y.Z` | **humana** | reales del cliente |

## Plataforma e infraestructura
- Windows 10/11 x64. electron-builder 26 con NSIS (ADR 0004); configuración en `electron-builder.yml` (ruta protegida).
- Instalación por usuario en una **carpeta fija** `%LOCALAPPDATA%/Programs/Refaccionaria`, sin elegir ruta (T048): con
  carpeta elegible, el desinstalador podía borrar una carpeta ajena (incidente del 2026-12-07).
- Fuses de Electron: sin RunAsNode, sin `NODE_OPTIONS`, sin `--inspect`, solo `app.asar` con integridad verificada.
- Desinstalar conserva los datos (`deleteAppDataOnUninstall: false`).
- La base vive en `%APPDATA%/Refaccionaria/data/refaccionaria.sqlite`; respaldos en `%APPDATA%/Refaccionaria/backups/`; log en `%APPDATA%/Refaccionaria/logs/`.
- Sin actualizador automático (P12): cada versión se instala a mano.

## Pipeline
```mermaid
flowchart LR
  PR --> CI[validate + lint + test + build] --> RC[Instalador candidato] --> Prueba[Prueba de actualización] --> Aprob{Aprobación humana} --> Entrega
```
CI en GitHub Actions (`.github/workflows/ci.yml`, ruta protegida) en cada push a `main` y cada PR:
- `windows-latest`: `pnpm install --frozen-lockfile` → `lint` → `typecheck` → `test` → `test:e2e` → `build:win` → e2e de la app empaquetada.
- `ubuntu-latest` en paralelo: gitleaks (secretos), semgrep (SAST), `pnpm audit --audit-level=high` y osv-scanner (falla solo con severidad ≥ 7.0, P19).
- Acciones fijadas por SHA; binarios de gitleaks y osv-scanner verificados con su SHA-256.

## Cómo desplegar
```bash
pnpm install --frozen-lockfile
pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e
pnpm build:win        # genera dist/Refaccionaria Setup X.Y.Z.exe (sin firma: SmartScreen avisará, RD4)
```
Después: copiar el instalador a la PC del taller (USB), cerrar la app, instalar y comprobar.

**Primer administrador (desde 0.2.0, spec 002):** quien abra primero la versión nueva crea el
administrador. Por eso la entrega la hace soporte junto al dueño, que crea su perfil en ese
momento («Crear administrador») y después los de su equipo (máx. 3 activos, 2 administradores).

### Restablecer al administrador (soporte)
Si nadie con rol de administrador puede entrar (spec 002, ADR 0007). La clave privada vive solo en
la PC de soporte, fuera del repo (`C:\Users\<usuario>\.refaccionaria-soporte\`); nunca se copia
a la PC del taller ni se envía por chat o correo.
1. En la PC del taller, leer `%APPDATA%\Refaccionaria\codigo-equipo.txt` (lo crea la app al
   arrancar).
2. En la PC de soporte:
   `node scripts/support/sign-reset.mjs --clave <privada.pem> --equipo <código> --admin "<nombre del admin>"`.
   Pide dos veces la contraseña temporal (se ve al teclearla: hacerlo sin nadie al lado; ≥ 8
   caracteres, distinta del nombre) y escribe
   `restablecer-soporte.json`, válido **24 h** y de **un solo uso**.
3. Con la app cerrada, copiar el archivo por USB a `%APPDATA%\Refaccionaria\soporte\` (crear la
   carpeta si no existe) y abrir la app. La app respalda la base, cambia la contraseña, exige una
   nueva al entrar, borra el archivo y deja «Restablecimiento de soporte» en la Bitácora. Un
   archivo de otro equipo, vencido, ya usado o mal firmado se rechaza y también queda en la
   Bitácora.
4. Dar la contraseña temporal al administrador en persona.

## Migraciones de base de datos
- La app aplica las migraciones pendientes al arrancar, **después** de copiar la base a
  `backups/refaccionaria-AAAAMMDD-HHmmss-esquema-N.sqlite` (P7), todas las pendientes en una sola transacción (P8).
- Si una migración falla o una ya aplicada cambió (checksum), la base queda como estaba, se intenta un
  respaldo y la app muestra el error y solo permite cerrar; la carpeta de respaldos solo se indica si el
  respaldo existe.

## Rollback
1. Desinstalar la versión nueva e instalar el instalador de la versión anterior.
2. Si la versión nueva migró la base, la anterior no la abre: con la app cerrada, copiar el `.sqlite`
   del respaldo previo sobre `data/refaccionaria.sqlite` (y borrar sus `-wal` y `-shm`).
   La pantalla «Respaldos» (desde 0.5.0) sirve para volver a una fecha **sin cambiar de versión**.
- Tiempo estimado: < 15 minutos en sitio.
- Las ventas registradas entre la migración y el rollback se pierden si se restaura el respaldo:
  se anotan antes de restaurar.
- **De 0.2.0 a 0.1.0:** 0.1.0 no conoce la migración 2; hay que restaurar
  `backups/refaccionaria-…-esquema-1.sqlite` (el respaldo que hizo 0.2.0 al migrar). Se pierden los
  perfiles y la bitácora creados con 0.2.0.
- **De 0.3.0 a 0.2.0:** 0.2.0 no conoce la migración 3; hay que restaurar
  `backups/refaccionaria-…-esquema-2.sqlite` (el respaldo que hizo 0.3.0 al migrar). Se conservan los
  perfiles y la bitácora hasta ese momento y se pierde lo hecho después con 0.3.0: productos, motos,
  categorías, cambios de perfiles o contraseñas y sus eventos.
- **De 0.4.0 a 0.3.0:** 0.3.0 no conoce la migración 4; hay que restaurar
  `backups/refaccionaria-…-esquema-3.sqlite` (el respaldo que hizo 0.4.0 al migrar). Se conservan los
  perfiles, el catálogo y la bitácora hasta ese momento y se pierde lo hecho después con 0.4.0:
  existencias, movimientos, unidades, mínimos y cualquier otro cambio.
- **De 0.8.0 a 0.7.0:** 0.7.0 no conoce la migración 5; hay que restaurar
  `backups/refaccionaria-…-esquema-4.sqlite` (el respaldo que hizo 0.8.0 al migrar). Se pierde todo lo hecho
  después con 0.8.0: **las ventas**, sus folios y lo que bajaron de existencia, además de entradas, ajustes y
  cambios de catálogo. Antes de restaurar, copiar aparte la base actual y anotar las ventas de cada día desde
  «Ventas»; después, volver a contar las piezas vendidas. Los folios empiezan otra vez al volver a actualizar.
- **De 0.10.0 a 0.9.0:** 0.9.0 no conoce la migración 7; hay que restaurar
  `backups/refaccionaria-…-esquema-6.sqlite` (el respaldo que hizo 0.10.0 al migrar). Se pierde todo lo hecho
  después con 0.10.0: **gastos y otros ingresos**, ventas, cancelaciones, devoluciones, entradas, ajustes y cambios de
  catálogo. Antes de volver, anotar en papel lo de «Ventas» y «Cuentas» desde ese día.
- **De 0.9.0 a 0.8.0:** 0.8.0 no conoce la migración 6; hay que restaurar
  `backups/refaccionaria-…-esquema-5.sqlite` (el respaldo que hizo 0.9.0 al migrar). Se pierde todo lo hecho
  después con 0.9.0: **ventas, cancelaciones y devoluciones**, entradas, ajustes y cambios de catálogo. Antes de
  restaurar, copiar aparte la base actual y anotar desde «Ventas» lo cobrado y lo regresado de cada día; después,
  volver a contar las piezas vendidas y devueltas. Si 0.8.0 no se entregó y se pasa de 0.7.0 a 0.9.0 directo, se
  vuelve a 0.7.0 con `backups/refaccionaria-…-esquema-4.sqlite`.
- **De 0.7.0 a 0.4.1:** la 0.7.0 reúne las 0.5.0 y 0.6.0, que no se entregaron por separado, y no añade
  migraciones: basta instalar 0.4.1 encima, sin restaurar nada. Se pierden los respaldos diarios y la
  pantalla «Respaldos», y vuelven los atajos y los colores anteriores; los datos no cambian.
- **De 0.6.0 a 0.5.0:** no hay migración ni cambian los datos, solo el aspecto; basta instalar 0.5.0
  encima, sin restaurar nada. La 0.5.0 no se entregó por separado: en el taller se vuelve a la 0.4.1,
  como dice el punto siguiente.
- **De 0.5.0 a 0.4.1:** no hay migración; basta reinstalar 0.4.1, sin restaurar nada. Los respaldos
  quedan en su carpeta, dejan de hacerse solos y la bitácora muestra los eventos nuevos con su nombre interno.

## Hotfix
- Rama: `hotfix/<slug>` desde el tag entregado `vX.Y.Z`.
- Prueba: actualización desde la versión instalada en la máquina de prueba (sin staging).
- Vuelta a la rama principal: merge de la rama hotfix tras la entrega.

## Variables de entorno
| Nombre | dev | entrega | Dónde se configura |
|---|---|---|---|
| `CSC_LINK` / `CSC_KEY_PASSWORD` (firma de código, si se adopta) | — | ✓ | fuera del repo, en la PC que genera el instalador |

(Solo nombres. Nunca valores.) La app no usa secretos en tiempo de ejecución.

## Verificación post-deploy
- La app abre, muestra la versión nueva y aplica migraciones sin errores.
- Existe el respaldo previo a la migración.
- Smoke: iniciar sesión, buscar una pieza, registrar y cancelar una venta de prueba, imprimir la nota.
- Log local (`%APPDATA%/Refaccionaria/logs`) sin errores; ver [observability.md](observability.md).

## Riesgos conocidos
### RD1 · Alta — Actualizar puede corromper o perder datos del cliente
No hay servidor del que recuperar la base.
Correcciones:
- RD1.a Respaldo automático antes de migrar (P7) con test — estado: mitigada (v0.1.0; spec 001: `src/main/db/migrator.test.ts`)
- RD1.b Pantalla de respaldo manual y restauración (a USB o carpeta elegida) — estado: mitigada (v0.7.0; spec 005; copia y restauración probadas con una USB real)
- RD1.c Prueba de actualización desde la versión instalada antes de cada entrega — estado: pendiente

### RD2 · Media — Falla de disco o robo de la PC
Toda la información vive en un solo equipo.
Correcciones:
- RD2.a Recordatorio periódico de respaldo externo (USB) con fecha del último respaldo visible — estado: mitigada (v0.7.0; spec 005)
- RD2.b Documentar en el manual del cliente cómo restaurar en otra PC — estado: pendiente

### RD3 · Media — Impresora térmica incompatible o desconectada
Correcciones:
- RD3.a Confirmar el modelo de impresora del cliente antes de la spec de tickets — estado: pendiente
- RD3.b Si la impresora falla, la venta se guarda y la nota se puede reimprimir o exportar a PDF — estado: pendiente

### RD4 · Baja — Advertencia de Windows SmartScreen por instalador sin firmar
Correcciones:
- RD4.a Decidir con el cliente si se compra un certificado de firma de código (ADR, P18) o se documenta la advertencia — estado: pendiente
