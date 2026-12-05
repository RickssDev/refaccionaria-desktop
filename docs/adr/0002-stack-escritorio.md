---
id: 0002
status: accepted
date: 2026-12-03
---

# ADR 0002 · Stack de la app de escritorio

## Contexto
El cliente necesita controlar el inventario, las ventas de mostrador, los gastos y la nómina en
una PC del taller, sin depender de internet. En el equipo de desarrollo hay Node 24; no hay Rust
ni Bun.

## Decisión
(decisión del usuario, 2026-12-03)
- Electron + React/Vite (TSX) + SQLite local.
- pnpm y Node 24 LTS; Vitest para pruebas.
- Nota de efectivo impresa en impresora térmica ESC/POS; tarjeta con Point Smart en modo manual
  (captura del nº de operación). La integración por API de Point queda en el roadmap (requiere internet).
- Login local con correo y contraseña, máx. 3 perfiles, sin recuperación de contraseña.
- Versiones exactas, driver de SQLite, empaquetador y verificación de dependencias: tabla en la
  spec `001-proyecto-base`.

## Alternativas consideradas
- Tauri — instalador más ligero, pero exige Rust y Build Tools, que no están en el equipo.
- Web local en el navegador — más simple, pero menos robusta y se siente menos como un programa instalado.
- Bun — Electron usa Node y los módulos nativos de SQLite dan más fricción.

## Consecuencias
- Positivas: todo en TypeScript; comparte lenguaje y sistema de diseño con la propuesta web.
- Negativas: instalador de ~100 MB; módulo nativo de SQLite que hay que recompilar por versión de Electron; superficie de ataque de Electron que exige endurecerlo (P11).
