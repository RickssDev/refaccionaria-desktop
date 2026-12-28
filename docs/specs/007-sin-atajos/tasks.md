---
spec: 007-sin-atajos
plan: plan.md
status: approved   # aprobado por el usuario 2026-12-28
impl_base: cd05c76
---

# Tareas · 007 Programa sin atajos de teclado

Formato: `- [ ] T### [P] <verbo + qué> — <archivos> — hecho cuando: <criterio> — cubre: CA# — depende: T###`
- Cada commit deja `pnpm test` y `pnpm lint` en verde. T010 y T011 se guardan con las tareas que los cumplen.
- Los e2e nuevos se ejecutan dos veces. Ningún test abre `%APPDATA%/Refaccionaria`.
- T020 a T024 quitan lo mismo en archivos distintos: pasan de 3 archivos por ser un cambio mecánico.

## Constitution Check
Contra la constitución 2.0.0 (en `draft`).

| Principio | Resultado | Cómo lo respetan las tareas |
|---|---|---|
| P1 Ninguna implementación sin spec aprobada | ✅ | Spec aprobada el 2026-12-28 |
| P2 Test primero | ✅ | T010 y T011 fallan antes de T020; T012 a T014 van antes de quitar nada |
| P3 Dependencias verificadas y registradas | ✅ | Ninguna nueva |
| P4 Secretos fuera del repositorio | ✅ | No maneja secretos |
| P5 Arquitectura con ADR | ✅ | Sin cambio de arquitectura |
| P6 Entrega solo con aprobación humana | ✅ | T096 exige aprobación |
| P7 Respaldo antes de cambiar la base | ➖ | No toca la base |
| P8 Migraciones versionadas y compatibles | ➖ | Sin migración |
| P9 Autorización en el proceso main, por rol | ✅ | Ningún canal cambia |
| P10 Entrada validada, consultas parametrizadas | ➖ | Sin entradas nuevas |
| P11 Electron endurecido | ✅ | No cambia |
| P12 100 % offline | ✅ | Nada nuevo que cargar |
| P13 Dinero en centavos enteros | ➖ | No calcula importes |
| P14 Existencias solo por movimientos | ➖ | No cambia cómo se guardan |
| P15 Auditoría de lo que mueve dinero o inventario | ➖ | Ninguna operación cambia |
| P16 Logs locales sin datos sensibles | ➖ | Sin logs nuevos |
| P17 Sin datos de tarjeta | ➖ | No toca cobros |
| P18 Costo cero | ✅ | Solo se quita código |
| P19 Vulnerabilidades y modelo de amenazas | ✅ | No toca lo que exige modelo |
| P20 Contrato entre renderer y main | ✅ | No cambia |
| P21 Accesibilidad y teclado | ✅ | T011 comprueba teclado, ratón y axe |
| P22 La interfaz usa solo el sistema de diseño | ✅ | T001 va primero |

## Preparación
- [x] T001 Llevar el sistema de diseño a la 2.1.0 sin `<kbd>` — `docs/design/system.md`, `docs/design/system.html`, `src/renderer/styles/tokens.css` — hecho cuando: no nombra atajos y `design-tokens.test.ts` pasa — cubre: CA1

## Tests (antes de implementar)
- [x] T010 [P] Escribir la prueba de repositorio, con control positivo y lista cerrada de teclas permitidas — `test/repo/no-shortcuts.test.ts` — hecho cuando: falla por los atajos de hoy — cubre: CA1, CA2
- [x] T011 [P] Escribir el e2e de CA1 a CA6 con ratón, teclado básico y axe — `e2e/no-shortcuts.e2e.ts` — hecho cuando: CA1 a CA4 y «Guardar» a 1366 px fallan por lo de hoy, y CA5 pasa ya, comprobado rompiéndolo — cubre: CA1, CA2, CA3, CA4, CA5, CA6
  - nota: CA5 comprobado rompiendo el Enter del buscador; el resto falló con los atajos puestos
- [x] T012 [P] Pasar a botones las ayudas y los e2e de catálogo y altas — `e2e/helpers/catalog-data.ts`, `e2e/catalog.e2e.ts`, `e2e/product-form.e2e.ts` — hecho cuando: pasan con los atajos aún puestos y conservan casos y aserciones — cubre: CA3
  - nota: 82 de 84 a la primera con los atajos puestos; las dos restantes eran errores de la conversión, corregidos y en verde
- [x] T013 Pasar a botones los de existencias, respaldos y usuarios — `e2e/stock.e2e.ts`, `e2e/backups.e2e.ts`, `e2e/users.e2e.ts` — hecho cuando: como T012 — cubre: CA3 — depende: T012
- [x] T014 Pasar a botones los de entrada, permisos, marca, sin red y arranque — `e2e/ (auth, access, brand, offline y startup)` — hecho cuando: como T012 — cubre: CA3 — depende: T012

## Implementación
- [x] T020 Quitar los atajos del marco, entrada, contraseña y arranque — `src/renderer/ (app, auth, account y startup)` — hecho cuando: ninguna de esas pantallas usa `useShortcuts`, `shortcut` ni `<kbd>` — cubre: CA1, CA2 — depende: T010, T011, T014
- [x] T021 Quitarlos de respaldos, usuarios y existencias — `src/renderer/ (backups, users y stock)` — hecho cuando: como T020 — cubre: CA1, CA2 — depende: T013
- [x] T022 Quitarlos del catálogo y dejar «Agregar producto» siempre principal — `src/renderer/catalog/ (sin fitments-editor.tsx)` — hecho cuando: como T020 y pasa CA4 de T011 — cubre: CA1, CA2, CA4 — depende: T012
  - nota: A1 — el campo de moto ya no anuncia «↑ ↓ para elegir»
- [x] T023 Quitarlos de los modelos de una pieza y añadir «Agregar modelo» — `src/renderer/catalog/fitments-editor.tsx` — hecho cuando: pasa CA3 de T011 — cubre: CA1, CA2, CA3 — depende: T011
  - nota: A1 — «usa «Agregar»» en lugar de «pulsa Enter»
- [x] T024 Borrar `use-shortcuts` y su prueba, la propiedad `shortcut` de los componentes y los estilos de `kbd` — `src/renderer/components/`, `src/renderer/styles/base.css` — hecho cuando: T010 pasa completa — cubre: CA1, CA2 — depende: T020, T021, T022, T023
- [x] T025 Poner los motivos de Entrada en una línea a 1366 px — `src/renderer/styles/base.css` — hecho cuando: «Guardar» se ve completo en Entrada y ajuste (T011) — cubre: CA6 — depende: T024
  - nota: con 8 px entre motivos cabía solo por el redondeo del 150 %; a 100 % faltaban 0.03 px. Ahora sobran 4 px a 100, 125 y 150 %, y T011 exige holgura

## Integración y documentación
- [x] T030 Medir las 34 vistas contra la 006 y enseñar las pantallas — `.ai/inspect/007-medidas/ (ignorado por git)` — hecho cuando: solo cambia lo que dice el plan · verificación manual: el usuario ve las pantallas a 1366 y 1920 px — cubre: CA1, CA4, CA6 — depende: T025
  - nota: A3 — la vista de diseño abre las pantallas con sus botones. 34 vistas a dos tamaños: solo se van las teclas y aparece «Agregar modelo»; nada deja de verse
  - nota: verificación manual OK 2026-12-28 (usuario): «si, se ve bien»
- [x] T031 Correr la suite completa dos veces, con tipos, lint y gitleaks — `e2e/ (sin cambios desde T014)` — hecho cuando: todo pasa las dos veces — cubre: CA2, CA3, CA5 — depende: T030
  - nota: 92 de 92 e2e dos veces, 847 unitarias, tipos, lint y gitleaks
- [x] T090 Actualizar arquitectura, observabilidad y deudas del roadmap — `docs/architecture.md`, `docs/observability.md`, `docs/roadmap.md` — hecho cuando: ninguno nombra atajos vigentes
  - nota: A2 — también `docs/security.md`
- [x] T091 Actualizar cómo se vuelve atrás desde la 0.7.0 — `docs/deployment.md` — hecho cuando: el apartado de rollback lo dice
- [x] T092 Marcar spec como `implemented` — `docs/specs/007-sin-atajos/spec.md`, `docs/specs/README.md` — hecho cuando: todo lo anterior está hecho — depende: T031, T090, T091

## Correcciones de la review
- [x] T040 Dejar a la derecha las acciones del pie de Catálogo y Respaldos — `src/renderer/styles/base.css`, `e2e/no-shortcuts.e2e.ts` — hecho cuando: el e2e que falla hoy pasa — cubre: CA6
  - nota: añadida por /review: R1
- [x] T041 No sacar del campo elegido a quien pasa a otro mientras llega la lista — `src/renderer/catalog/search-strip.tsx`, `src/renderer/catalog/catalog-screen.tsx`, `e2e/no-shortcuts.e2e.ts` — hecho cuando: el e2e que falla hoy pasa — cubre: CA3, CA5
  - nota: añadida por /review: R2

## Despliegue (lo ejecuta `/release`)
- [x] T095 Desplegar a staging y verificar criterios de aceptación — la PC de prueba con Windows
  - nota: 2026-12-28 — rama y PR #9 con CI 4/4 en verde (incluye SAST y dependencias). Instalador `Refaccionaria Setup 0.7.0.exe` creado con permiso del usuario (sha256 `a9ea3c90…28fbfda0`); 4/4 e2e del empaquetado. Falta instalarlo y probarlo en la PC de prueba
  - nota: 2026-12-28 — 0.7.0 instalada sobre la 0.6.0 en la PC del usuario, con su permiso: datos reales idénticos, y una copia con 5 productos y 3 perfiles se abre y cierra sin cambios. El usuario la probó con datos de prueba (moto nueva y una entrada registradas) y confirmó «todo salio bien». Volver de 0.7.0 a 0.4.1 no se probó; de 0.6.0 a 0.4.1, sí, con el mismo esquema
- [x] T096 Aprobación humana para producción
  - aprobado por RickssDev el 2026-12-28 16:13 para v0.7.0 («desplegar v0.7.0 a produccion»)
- [x] T097 Desplegar a producción y vigilar métricas del plan (Rollout)
  - nota: PR #9 fusionado en `main` (953a68d) con el CI en verde; etiqueta anotada `v0.7.0` sobre e5abd3e, el commit del instalador probado (SHA-256 a9ea3c9030fdfc6e2ac601b2546d4de837cd3e5dd4516251f497fe3328fbfda0). La instalación física en el taller, sin red, la hace el usuario; revisar después `ipc.failed` y `app.fatal` en `logs/app.log`
- [x] T098 Marcar spec como `released`

## Cobertura
| Criterio | Tarea(s) de test | Tarea(s) de implementación |
|---|---|---|
| CA1 | T010, T011, T030 | T001, T020, T021, T022, T023, T024 |
| CA2 | T010, T011, T031 | T020, T021, T022, T023, T024 |
| CA3 | T011, T012, T013, T014, T041 | T023, T041 |
| CA4 | T011, T030 | T022 |
| CA5 | T011, T031, T041 | T020, T022, T041 |
| CA6 | T011, T030, T040 | T025, T040 |

| Amenaza (TM#) | Tarea(s) de control | Tarea(s) de test |
|---|---|---|
| No aplica (plan → Modelo de amenazas) | — | — |

| Cambio del plan (módulo) | Tarea(s) |
|---|---|
| Sistema de diseño | T001 |
| Componentes y estilos | T024, T025 |
| Pantallas | T020, T021, T022, T023 |
| Pruebas | T010, T011, T012, T013, T014 |
| Documentos | T090, T091 |

| Requisito no funcional | Tarea(s) de test o verificación manual |
|---|---|
| WCAG 2.2 AA | T011 |
| Velocidad y sin red | T031 |
