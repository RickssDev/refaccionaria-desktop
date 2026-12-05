---
id: 0005
status: accepted
date: 2026-12-04
---

# ADR 0005 · SQLite integrado de Node y SQL directo, sin query builder

## Contexto
`docs/architecture.md` proponía "p. ej. better-sqlite3 + Drizzle", a decidir en la spec 001.
better-sqlite3 es un módulo nativo que debe coincidir con el ABI de cada versión de Electron; si
no hay binario precompilado, se compila con Visual Studio Build Tools, que no están en el equipo
de desarrollo. Electron 45.5.0 incluye Node 24.22.3 con el módulo `node:sqlite` (SQLite 3.54.1).

Prueba de concepto (2026-12-04): en el proceso main de Electron 45.5.0 y en la app empaquetada con
NSIS, `node:sqlite` abre la base en `userData`, activa WAL, hace transacciones con `ROLLBACK`,
genera un respaldo en caliente con `backup()` y no emite advertencias de API experimental.
También funciona dentro de Vitest con Node 24.21.

## Decisión
(decisión del usuario, 2026-12-04)
- El proceso main accede a SQLite con el módulo integrado `node:sqlite` (`DatabaseSync`, `backup`).
- Las consultas se escriben en SQL dentro de módulos de repositorio, **siempre** con parámetros
  (`?` o `:nombre`). Una regla de ESLint (`no-restricted-syntax`) rechaza plantillas con
  expresiones y concatenación como argumento de `prepare`/`exec` (P10; comprobada en la PoC).
- Las migraciones son archivos SQL en `migrations/` (P8), aplicados por un migrador propio.

## Alternativas consideradas
- better-sqlite3 13.2.0 — más madura y documentada, pero añade un módulo nativo atado al ABI de Electron y, en el peor caso, Build Tools.
- Drizzle u otro query builder — consultas tipadas, pero es otra dependencia y su soporte para `node:sqlite` no está comprobado; las migraciones SQL puras ya cubren P8.

## Consecuencias
- Positivas: cero dependencias para datos; nada que recompilar al subir Electron; respaldo nativo para P7.
- Negativas: API síncrona y menos ejemplos; los tipos de las filas se validan a mano (con zod en los límites); si `node:sqlite` cambiara de forma incompatible en una versión futura de Electron, se detectaría en los tests al subir Electron (ADR nuevo).
- Actualizar `docs/architecture.md → Datos` y `.ai/project.yaml → stack.database` al implementar.
