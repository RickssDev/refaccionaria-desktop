---
lane: chore
status: done
base: 79f93cc
relates: []
covers: []
escalated_to: null
---

# Chore: js-yaml 4.3.3 por un aviso de seguridad

## Problema
El 2026-12-30 se publicó GHSA-2xrw-5p2q-h55j (alta, 7.5): js-yaml 4 anterior a 4.3.3 gasta memoria sin límite con un YAML
malicioso. La comprobación de dependencias de la CI detuvo la solicitud 15, que no toca dependencias. Aquí solo lo usa
electron-builder al armar el instalador, con archivos propios; no va dentro de la app.

## Cambio
Override `js-yaml@4: 4.3.3` en `pnpm-workspace.yaml` (antes 4.3.2) y su fila en ADR 0006. Publicada el 2026-12-06, MIT, sin
scripts de instalación. La 5.5.0 de stylelint no está afectada y no cambia.

## Escalado
Transitiva que ya existía; sin código de la app.

## Verificación
- `pnpm install --frozen-lockfile` y `pnpm audit`: 0 altas ni críticas. osv-scanner no está en esta PC; corre en la CI.
- `pnpm lint` y `pnpm typecheck` 0. Suite completa: 1055/1056 con lint y tipos a la vez; falló «200 búsquedas variadas:
  p95 < 100 ms» por carga. Al repetir las pruebas de `src` sin esa carga, 834/834.
- El instalador NSIS se arma, en una carpeta temporal que ya se borró; no se ejecutó.
