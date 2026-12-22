---
lane: chore
status: released
released: v0.3.0 (2026-12-22)
base: 8e93dbc
relates: []
covers: []
escalated_to: null
---

# Chore: pnpm sin la vulnerabilidad crítica GHSA-jg5c-8mvg-5wph

## Problema
El CI del PR #4 falla en osv-scanner: pnpm 12.9.1 tiene un aviso crítico (10.0) publicado hoy,
2026-12-22. Un paquete malicioso podría escribir archivos fuera de la carpeta de pnpm al instalar,
si `enable-global-virtual-store` está activo (aquí no lo está). pnpm solo se usa en la PC del
desarrollador y en el CI; no viaja en la app. Bloquea la entrega (P19).

## Cambio
- `package.json` → `packageManager`: pnpm 12.9.1 → 12.10.0, la primera versión corregida.
  `pnpm-lock.yaml` solo cambia las entradas del propio pnpm.
- `docs/adr/0006-override-y-acciones-ci.md`: fila del gestor de paquetes.
- Paquete: MIT, publicada el 2026-10-06 (77 días), github.com/pnpm/pnpm, sin avisos abiertos en la
  base de GitHub. Se prefirió a la 12.29.0 por ser el cambio más pequeño.
- Lo relevante del changelog: correcciones de seguridad y de instalación, sin cambios incompatibles
  para este proyecto.

## Escalado
«Carril: chore · Escalar: no». No es una dependencia nueva: es otra versión de una que ya estaba.

## Verificación
- `pnpm install --frozen-lockfile` correcto; `pnpm audit --audit-level=high` sin altas ni críticas.
- `pnpm test` 435/435 · `pnpm lint` 0 · `pnpm typecheck` 0 · `pnpm build:win` genera el instalador 0.3.0.
- osv-scanner no está instalado en local: lo comprueba el CI.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-22 | implícita | Vulnerabilidad crítica previa a la entrega | Corregirla aparte, como se hizo con plist, y no como excepción | docs/constitution.md P19 |
