---
id: 0006
status: accepted
date: 2026-12-09
---

# ADR 0006 · Override de tar y acciones del CI

## Contexto
La review de la spec 001 (hallazgo R10) encontró dos cosas que entran al build sin pasar por
`package.json` y que no tenían el registro que pide la constitución (P3, TM12):
- el override de `tar` en `pnpm-workspace.yaml` (T008, excepción EX1 de `docs/security.md`);
- las acciones de GitHub de `.github/workflows/ci.yml` y los binarios de las herramientas de
  seguridad que descarga el CI.

ADR 0004 cubre las dependencias de `package.json` y nombra las herramientas, pero sin versión,
fecha ni SHA. Este ADR lo completa. `test/repo/dependencies.test.ts` falla si un override o una
acción del workflow no aparece aquí con la misma versión o el mismo SHA.

## Decisión
**Override de pnpm** (transitiva de electron-builder):

| Paquete | Versión | Publicada | Licencia | Motivo |
|---|---|---|---|---|
| tar | 8.1.10 | 2026-12-18 | BlueOak-1.0.0 | Corrige los 19 avisos altos de tar 7.5.24 (escape de symlinks y DoS al extraer; cierra EX1, T008) y los dos de 8.0.2, GHSA-q6pp-gp3x-fc7h y GHSA-qxp6-2fh7-hvwj. Repositorio github.com/isaacs/node-tar, sin scripts de instalación; el instalador se genera igual (ficha 2026-12-29-chore-tar) |
| plist | 5.1.3 | 2026-12-08 | MIT | Corrige el aviso alto GHSA-rwwr-mcmf-whxp de plist 3.1.0 (recursión sin límite). Repositorio github.com/TooTallNate/plist.js, sin scripts de instalación. Solo se publica como módulo ES: Node 24 lo carga con `require`; el instalador de Windows se genera igual (ficha 2026-12-21-chore-plist) |
| js-yaml@4 | 4.3.3 | 2026-12-06 | MIT | Corrige el aviso alto GHSA-2xrw-5p2q-h55j de js-yaml 4.3.2 (memoria sin límite al leer un YAML malicioso). Repositorio github.com/nodeca/js-yaml, sin scripts de instalación. Solo se usa al armar el instalador; no va en la app (ficha 2026-12-30-chore-js-yaml) |

**Gestor de paquetes** (`packageManager` de `package.json`; lo usan también las acciones del CI):

| Paquete | Versión | Publicada | Licencia | Motivo |
|---|---|---|---|---|
| pnpm | 12.10.0 | 2026-10-06 | MIT | Corrige el aviso crítico GHSA-jg5c-8mvg-5wph de pnpm 12.9.1 (ficha 2026-12-22-chore-pnpm) |

**Acciones del CI**, fijadas por SHA de commit (la etiqueta sola se puede mover). El SHA se
comprobó el 2026-12-09 contra la etiqueta en el repositorio oficial; todas tienen más de 7 días:

| Acción | Versión | SHA | Fecha del commit | Licencia | Repositorio |
|---|---|---|---|---|---|
| `actions/checkout` | v7.0.1 | 3d3c42e5aac5ba805825da76410c181273ba90b1 | 2026-07-17 | MIT | github.com/actions/checkout |
| `pnpm/action-setup` | v6.1.1 | 73e46992e05b19abd31f2f3c20e0e7370d762115 | 2026-11-03 | MIT | github.com/pnpm/action-setup |
| `actions/setup-node` | v7.1.0 | 949feb2413d6458794dcd2491c4babbbce0c15c1 | 2026-10-08 | MIT | github.com/actions/setup-node |
| `actions/cache` | v5.1.0 | caa296126883cff596d87d8935842f9db880ef25 | 2026-06-26 | MIT | github.com/actions/cache |
| `actions/upload-artifact` | v7.0.2 | cf430e030ddbb5b0abf93d22962f4752f3646cd9 | 2026-10-07 | MIT | github.com/actions/upload-artifact |
| `actions/setup-python` | v7.1.0 | 6d4fd22b20465ccc0f7354476588e8df7c9ca0e0 | 2026-10-22 | MIT | github.com/actions/setup-python |

**Herramientas de seguridad** que el CI descarga en cada ejecución:

| Herramienta | Versión | Publicada | Licencia | Verificación |
|---|---|---|---|---|
| gitleaks | 8.30.1 | 2026-03-21 | MIT | binario `linux_x64` de la release oficial; SHA-256 `551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb` comprobado con `sha256sum -c` |
| osv-scanner | 2.7.1 | 2026-11-09 | Apache-2.0 | binario `linux_amd64` de la release oficial; SHA-256 `fb7dab19a8bd9bbe5c3189f09d4b7ee1820c9553a23bac202648a56efd2f6ee8` comprobado con `sha256sum -c` |
| semgrep | 1.187.0 | 2026-11-24 | LGPL-2.1 | `pip install semgrep==1.187.0` (versión exacta); `--metrics=off`, nada sale del runner salvo la descarga de las reglas |

## Consecuencias
- Cambiar una acción, su SHA o un override sin actualizar este ADR rompe `pnpm test`.
- Subir una acción o una herramienta exige la misma verificación (P3: ≥ 7 días, licencia,
  repositorio oficial) y su fila aquí, en el mismo commit.
- Cuando electron-builder pida un `tar` ≥ 8.1.5 o un `plist` ≥ 5.0.1 o un `js-yaml` ≥ 4.3.3 por sí mismo, el override se quita (y su fila).

## Alternativas consideradas
- Registrar todo en ADR 0004: mezclaría las dependencias de la app con el entorno de CI, que
  cambia a otro ritmo.
- Fijar las acciones por etiqueta: más legible, pero una etiqueta se puede mover a otro commit.
