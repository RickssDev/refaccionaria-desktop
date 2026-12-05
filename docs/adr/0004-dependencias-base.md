---
id: 0004
status: accepted
date: 2026-12-04
---

# ADR 0004 · Dependencias y herramientas del proyecto base

## Contexto
La spec `001-proyecto-base` crea el andamiaje: Electron endurecido, compilación del renderer,
pruebas unitarias y e2e, lint, instalador y verificación en CI. La constitución exige verificar
cada dependencia (P3: existe, versión con ≥ 7 días, licencia, scripts de instalación) y que no
cuesten nada (P18). Todas se comprobaron en una prueba de concepto desechable el 2026-12-04
(`/plan 001`).

## Decisión
Se adoptan estas dependencias con **versión exacta** (sin `^` ni `~`), instaladas con pnpm y
`minimumReleaseAge: 10080` (7 días) en `pnpm-workspace.yaml`. Fecha de corte de la verificación:
2026-11-27 (hoy − 7 días).

### Del producto (van dentro del instalador)
| Paquete | Versión | Fecha de la versión | Licencia | Repositorio | Scripts de instalación |
|---|---|---|---|---|---|
| react | 19.3.1 | 2026-10-14 | MIT | github.com/facebook/react | no |
| react-dom | 19.3.1 | 2026-10-14 | MIT | github.com/facebook/react | no |
| zod | 4.6.7 | 2026-10-12 | MIT | github.com/colinhacks/zod | no |
| @fontsource/atkinson-hyperlegible-next | 5.3.0 | 2026-07-19 | OFL-1.1 | github.com/fontsource/font-files | no |
| @fontsource/atkinson-hyperlegible-mono | 5.3.0 | 2026-07-19 | OFL-1.1 | github.com/fontsource/font-files | no |

### De desarrollo y empaquetado
| Paquete | Versión | Fecha de la versión | Licencia | Repositorio | Scripts de instalación |
|---|---|---|---|---|---|
| electron | 45.5.0 | 2026-11-24 | MIT | github.com/electron/electron | **sí**: `postinstall` descarga el binario de Electron (permitido en `allowBuilds`) |
| electron-vite | 6.0.0 | 2026-10-14 | MIT | github.com/alex8088/electron-vite | no |
| vite | 8.4.0 | 2026-11-26 | MIT | github.com/vitejs/vite | no |
| @vitejs/plugin-react | 6.3.0 | 2026-11-09 | MIT | github.com/vitejs/vite-plugin-react | no |
| typescript | 6.0.3 | 2026-04-16 | Apache-2.0 | github.com/microsoft/TypeScript | no |
| @types/node | 24.19.4 | 2026-11-25 | MIT | github.com/DefinitelyTyped/DefinitelyTyped | no |
| @types/react | 19.3.3 | 2026-11-25 | MIT | github.com/DefinitelyTyped/DefinitelyTyped | no |
| @types/react-dom | 19.3.0 | 2026-09-09 | MIT | github.com/DefinitelyTyped/DefinitelyTyped | no |
| vitest | 5.1.2 | 2026-11-25 | MIT | github.com/vitest-dev/vitest | no |
| @playwright/test | 1.65.1 | 2026-11-13 | Apache-2.0 | github.com/microsoft/playwright | no |
| axe-core | 4.14.1 | 2026-11-16 | MPL-2.0 | github.com/dequelabs/axe-core | no |
| eslint | 10.15.0 | 2026-11-13 | MIT | github.com/eslint/eslint | no |
| typescript-eslint | 8.74.0 | 2026-11-23 | MIT | github.com/typescript-eslint/typescript-eslint | no |
| eslint-plugin-react-hooks | 7.1.1 | 2026-04-17 | MIT | github.com/facebook/react | no |
| stylelint | 18.1.0 | 2026-11-20 | MIT | github.com/stylelint/stylelint | no |
| electron-builder | 26.18.1 | 2026-10-26 | MIT | github.com/electron-userland/electron-builder | transitiva `electron-winstaller` (Squirrel) tiene script: **bloqueado** en `allowBuilds` (no se usa: el instalador es NSIS) |

Notas de la verificación:
- **TypeScript 6.0.3 y no 7.0.2:** `typescript-eslint` 8.74.0 declara `typescript >=4.8.4 <6.1.0`.
- **axe-core directo y no `@axe-core/playwright`:** el segundo abre una pestaña nueva, que Electron
  no admite (`Target.createTarget: Not supported`, comprobado). Se inyecta `axe.source` en la ventana.
- **Sin `uuid` ni driver de SQLite:** los identificadores UUID v7 llegan con el objetivo 2; el acceso
  a datos usa el módulo integrado (ADR 0005).
- **Fuses de Electron** con la opción `electronFuses` de electron-builder (sin `@electron/fuses` directo).

### Herramientas de CI (no son dependencias del proyecto)
| Herramienta | Uso | Licencia | Cómo se obtiene |
|---|---|---|---|
| gitleaks | secretos (P4) | MIT | binario de la release oficial con suma SHA-256 fijada en el workflow |
| semgrep | SAST (`p/typescript`, `p/react`, `p/nodejs`) | LGPL-2.1 | `pip install semgrep==<versión fijada>` en CI, `--metrics=off` |
| osv-scanner | SCA del lockfile | Apache-2.0 | binario de la release oficial con suma SHA-256 fijada |
| pnpm audit | SCA | — | incluido en pnpm |

Las acciones de GitHub se fijan por SHA de commit, no por etiqueta.

## Alternativas consideradas
- Vite + `vite-plugin-electron` a mano — más piezas que mantener que electron-vite, que ya separa main, preload y renderer.
- Electron Forge — empaquetado en su propio ecosistema; electron-builder genera NSIS sin Build Tools (comprobado: instalador de 121 MB) y trae fuses.
- jsdom/happy-dom para la interfaz — no reproducen el sandbox ni la CSP de Electron; el e2e con Playwright sobre Electron sí (comprobado).
- TypeScript 7 — sin soporte de typescript-eslint todavía.

## Consecuencias
- Positivas: todas MIT, Apache-2.0, MPL-2.0 u OFL-1.1, sin costo (P18); solo Electron ejecuta un script al instalar; las versiones se pueden auditar contra esta tabla en `/review`.
- Negativas: actualizar Electron o TypeScript exige un ADR nuevo con la misma verificación; el instalador pesa ~120 MB.
