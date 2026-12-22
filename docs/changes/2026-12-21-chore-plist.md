---
lane: chore
status: released
released: v0.3.0 (2026-12-22)
base: 16825b9
relates: []
covers: []
escalated_to: null
---

# Chore: plist sin la vulnerabilidad alta GHSA-rwwr-mcmf-whxp

## Problema
`pnpm audit --audit-level=high` encuentra una vulnerabilidad alta en `plist` 3.1.0 (recursión sin
límite al leer listas binarias; corregida en ≥ 5.0.1). Llega por `electron-builder` 26.18.1
(`app-builder-lib`, `@electron/osx-sign`, `@electron/universal`): solo se usa al generar el
instalador y no viaja en la app. Bloquea el CI y la próxima versión (P19).

## Cambio
- `pnpm-workspace.yaml`: override `plist: 5.1.3` (antes 3.1.0). `pnpm-lock.yaml` cambia también
  `@xmldom/xmldom` 0.8.15 → 0.9.12 y quita `base64-js`.
- `docs/adr/0006-override-y-acciones-ci.md`: fila del override con su verificación.
- Paquete: MIT, publicada el 2026-12-08 (13 días), github.com/TooTallNate/plist.js, sin scripts de
  instalación. La 5.x solo se publica como módulo ES; Node 24 la carga con `require`. No se usa la
  6.0.0: salió hoy y no cumple los 7 días.

## Escalado
Al empezar: «Carril: chore · 3 archivo(s), 1 de código · Escalar: no». Al cerrar: igual. No es una
dependencia nueva: es otra versión de una que ya estaba.

## Verificación
- `pnpm audit --audit-level=high`: sin altas ni críticas (quedan 1 baja y 3 moderadas, ya existentes).
- `pnpm test` 252/252 · `pnpm lint` 0 · `pnpm typecheck` 0.
- `electron-builder --win nsis --x64` genera `Refaccionaria Setup 0.2.0.exe` en una carpeta temporal;
  no se instaló ni se ejecutó. `app-builder-lib` escribe y vuelve a leer un `.plist` con la 5.1.3.
- Sin probar: el empaquetado de macOS (no se usa) ni osv-scanner en local (no está instalado; corre en CI).

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-21 | brecha | Vulnerabilidad alta previa a la spec 003 | Corregirla aparte con override, no como excepción | usuario |
