---
status: accepted
updated: 2026-12-13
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

## Migraciones de base de datos
- La app aplica las migraciones pendientes al arrancar, **después** de copiar la base a
  `backups/refaccionaria-AAAAMMDD-HHmmss-esquema-N.sqlite` (P7), todas las pendientes en una sola transacción (P8).
- Si una migración falla o una ya aplicada cambió (checksum), la base queda como estaba, se intenta un
  respaldo y la app muestra el error y solo permite cerrar; la carpeta de respaldos solo se indica si el
  respaldo existe.

## Rollback
1. Desinstalar la versión nueva e instalar el instalador de la versión anterior.
2. Si la versión nueva migró la base, restaurar el respaldo previo desde la pantalla de respaldos
   (o copiar el `.sqlite` del respaldo sobre `data/refaccionaria.sqlite` con la app cerrada).
- Tiempo estimado: < 15 minutos en sitio.
- Las ventas registradas entre la migración y el rollback se pierden si se restaura el respaldo:
  se anotan antes de restaurar.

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
- RD1.b Pantalla de respaldo manual y restauración (a USB o carpeta elegida) — estado: pendiente
- RD1.c Prueba de actualización desde la versión instalada antes de cada entrega — estado: pendiente

### RD2 · Media — Falla de disco o robo de la PC
Toda la información vive en un solo equipo.
Correcciones:
- RD2.a Recordatorio periódico de respaldo externo (USB) con fecha del último respaldo visible — estado: pendiente
- RD2.b Documentar en el manual del cliente cómo restaurar en otra PC — estado: pendiente

### RD3 · Media — Impresora térmica incompatible o desconectada
Correcciones:
- RD3.a Confirmar el modelo de impresora del cliente antes de la spec de tickets — estado: pendiente
- RD3.b Si la impresora falla, la venta se guarda y la nota se puede reimprimir o exportar a PDF — estado: pendiente

### RD4 · Baja — Advertencia de Windows SmartScreen por instalador sin firmar
Correcciones:
- RD4.a Decidir con el cliente si se compra un certificado de firma de código (ADR, P18) o se documenta la advertencia — estado: pendiente
