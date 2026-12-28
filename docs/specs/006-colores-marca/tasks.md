---
spec: 006-colores-marca
plan: plan.md
status: approved   # aprobado por el usuario 2026-12-28
impl_base: 754f0b9
---

# Tareas · 006 Colores de la marca

Formato:
`- [ ] T### [P] <verbo + qué> — <archivos> — hecho cuando: <criterio> — cubre: CA# — depende: T###`
- T001–T089: trabajo. T090–T099: reservadas.
- `[P]` = paralelizable con las demás `[P]` de su grupo una vez cumplidas sus dependencias (no
  comparte archivos con otra tarea abierta).
- `[-]` = obsoleta (`— obsoleta: <motivo> (AAAA-MM-DD)`): no cuenta como abierta ni como hecha.
- Bajo una tarea: `  - nota: …`, `  - bloqueo: AAAA-MM-DD — <qué falta> — <skill a ejecutar>`.
- **Ninguna tarea cambia una aserción de un test o e2e existente.** Si uno falla, se corrige el estilo; si no se puede, la tarea se detiene.
- Los e2e nuevos se ejecutan dos veces antes de marcar su tarea. Ningún test abre `%APPDATA%/Refaccionaria`.
- Cada commit deja `pnpm test` y `pnpm lint` en verde. Por eso T001, T010 y T020 van en un solo commit, y después T011, T026 y T027 en otro. Los e2e no son parte de `pnpm test`: T012 y T013 se guardan con las tareas que los cumplen.

## Constitution Check
Revisión del desglose contra [plan.md](plan.md) → Constitution Check (constitución 1.0.0, en `draft`).

| Principio | Resultado | Cómo lo respetan las tareas |
|---|---|---|
| P1 Spec aprobada | ✅ | Todas salen del plan aprobado; commits `feat(006): T0xx …` |
| P2 Test primero | ✅ | T010, T012 y T013 fallan antes de T020, la primera; T011, antes de T026 |
| P3 Dependencias verificadas | ✅ | Ninguna tarea añade dependencias |
| P4 Secretos fuera | ✅ | Ninguna maneja secretos; gitleaks en T031 y CI |
| P5 ADR | ✅ | Sin cambio de arquitectura; T090 anota el archivo nuevo |
| P6 Entrega con aprobación | ✅ | T096 exige aprobación |
| P7 Respaldo antes de cambiar la base | ➖ | No toca la base |
| P8 Migraciones versionadas | ➖ | Sin migración |
| P9 Autorización por canal | ✅ | Ningún canal cambia; `access.e2e.ts` pasa en T031 |
| P10 Entrada validada | ➖ | Sin entradas nuevas |
| P11 Electron endurecido | ✅ | T020 solo cambia el color de la ventana; `security.e2e.ts` pasa en T031 |
| P12 Sin red | ✅ | Íconos dentro del CSS; `offline.e2e.ts` pasa en T031 |
| P13 Dinero en centavos | ➖ | No calcula importes |
| P14 Existencias por movimientos | ➖ | Solo cambia cómo se ven |
| P15 Auditoría | ➖ | Ninguna operación cambia |
| P16 Logs sin datos sensibles | ➖ | Sin logs nuevos |
| P17 Sin datos de tarjeta | ➖ | No toca cobros |
| P18 Costo cero | ✅ | Dibujo propio |
| P19 Vulnerabilidades | ✅ | Sin dependencias; SCA en CI |
| P20 Contrato renderer y main | ✅ | No cambia; `pnpm typecheck` en cada tarea |
| P21 Accesibilidad y teclado | ✅ | Contraste en T010; foco y axe en T013 |
| P22 Solo el sistema de diseño | ✅ | T001 va primero; T010 y T011 atan ventana, monograma e ícono a los tokens |

## Preparación
- [x] T001 Llevar el sistema de diseño a la versión 2.0.0 según «Cambios a incorporar al sistema» y «Componentes» de `design.md`: colores con su contraste, `--stripe`, botón de peligro con «×», Barra, Franjas, elegido, lista de motos, avisos, existencia, foco, iconografía (tamaños, trazo y máscara), ícono del programa y reglas de uso — `docs/design/system.md`, `docs/design/system.html` — hecho cuando: cada fila de esa tabla y cada componente está en `system.md`, **con un token por fila y su valor literal**, y la equivalencia de nombres con la web; `system.html` usa los mismos valores; ninguno pide crema, azul ni sello girado; y `design-tokens.test.ts` falla solo por los tokens que `tokens.css` aún no tiene, `--stripe` incluido — cubre: CA1
  - nota: los contrastes se calcularon con la misma fórmula que la prueba
- [x] T002 [P] Cambiar crema, azul de sello y «evitar negro con rojo» por los colores del logo, con la fecha y el usuario como fuente — `docs/design/creative-direction.md`, `docs/design/brief.md`, `docs/design/anti-cliches.md` — hecho cuando: los tres describen la misma paleta que `system.md` y siguen descartando cromo, velocidad, letra itálica y banners — cubre: CA1
- [x] T003 [P] Medir hoy, a 1366 × 768 y 1920 × 1080 y con la fecha fija del 24 de diciembre de 2026, las 30 vistas de la vista de diseño y 4 estados que se abren con el teclado (confirmar «Desactivar», alta con errores, lista de motos abierta y usuario elegido): posición, tamaño, texto y orden de cada elemento — `.ai/inspect/006-medidas/ (generado por el script de medición)` — hecho cuando: hay una medición «antes» de cada una, repetirla con el reloj de la PC en otro día simulado da lo mismo, y se hizo antes de T020 — cubre: CA6
  - nota: 34 pantallas a dos tamaños; repetirla da 0 diferencias. Las medidas quedan en `.ai/inspect/006-medidas/antes`

## Tests (antes de implementar)
- [x] T010 [P] Escribir la prueba de la paleta: valores iguales a la tabla de la web copiada con su fecha y con sus nombres equivalentes (`--color-bg` de la web es `--color-surface` aquí); lista cerrada de los pares que existen, con texto ≥ 4.5:1 y bordes de control, íconos, foco, filetes del elegido y de la opción señalada y contorno de peligro ≥ 3:1, y los decorativos declarados aparte; ningún color anterior en `src/`, con control positivo; y color inicial de la ventana igual a `--color-bg`. El ejemplo del lint deja de ser el crema — `test/repo/brand-palette.test.ts`, `test/repo/lint-rules.test.ts` — hecho cuando: falla por los valores de hoy y no por falta de archivos — cubre: CA1, CA7, CA8, CA9
  - nota: comprobado: 36 casos fallan con los colores anteriores
- [x] T011 Escribir la prueba del ícono: `icon.svg` y el monograma con el mismo dibujo y solo colores de los tokens; ningún color anterior en `scripts/` ni `build/`; `icon.png` de 256 × 256 con las cuatro franjas y la «R» leídas punto por punto — `test/repo/app-icon.test.ts` — hecho cuando: falla porque el ícono es el anterior — cubre: CA7 — depende: T020
  - nota: comprobado: los 4 casos fallan con el ícono anterior
- [x] T012 [P] Escribir el e2e de barra, acciones y elegido, con teclado y a 1366 × 768: cuatro secciones en una línea; la actual con subrayado y `aria-current`; la acción principal de Entrada, Usuarios, Ficha, Alta y Respaldos en `--color-primary` y como mucho una por hoja o ventana; «Desactivar» en la ficha, en su ventana y en Usuarios, y «Eliminar» en Motos y categorías y en su ventana, con texto y contorno `--color-danger`, «×» y sin relleno, también con el foco; las mismas con el ratón encima, en un caso aparte; y el renglón elegido de Entrada, Catálogo, Usuarios, Motos y categorías y Respaldos en `--sol-1`, con filete negro. Ningún filete rojo en esas pantallas ni en la vista previa del alta — `e2e/brand.e2e.ts` — hecho cuando: falla por los colores de hoy — cubre: CA2, CA3, CA4
  - nota: los 5 casos fallaron con los colores anteriores
- [x] T013 Añadir errores, avisos, estados y foco: «!» en el error de un campo, en los avisos de error y advertencia y en las dos fallas al iniciar (la de la base y la de la sesión, provocada como en `startup.e2e.ts`), y palomita en la confirmación, comparando el dibujo y no solo que exista; no se anuncian ni aparecen si el aviso está vacío; «Agotado», «Por surtir», «Sin contar», «Desactivado» y «En espera» por su texto; `Tab` por la Barra y la hoja, y ↓ ↑ por la lista de motos, con el lugar actual siempre a la vista y ≥ 3:1; axe en cada pantalla — `e2e/brand.e2e.ts` — hecho cuando: falla por los íconos y el foco de hoy — cubre: CA5, CA9 — depende: T012
  - nota: 3 px se miden redondeados: con la pantalla al 150 % Chromium los ajusta a 2.67

## Implementación
- [x] T020 Poner los colores nuevos y el color inicial de la ventana — `src/renderer/styles/tokens.css`, `src/main/window/create-main-window.ts` — hecho cuando: `design-tokens.test.ts` y T010 pasan — cubre: CA1, CA7, CA8 — depende: T001, T003, T010, T012, T013
- [x] T026 Pasar el dibujo aprobado (`design/icono.svg`) a su archivo, leerlo desde el script y regenerar el ícono — `build/icon.svg`, `scripts/build-icon.mjs`, `build/icon.png (generado por pnpm build:icon)` — hecho cuando: pasa la parte del ícono de T011 · verificación manual: a 16, 32 y 48 px sobre claro y oscuro se reconoce la «R» — cubre: CA1, CA7 — depende: T011
  - nota: verificación manual OK 2026-12-28 (agente, por captura): a 16, 32 y 48 px sobre claro y oscuro se reconoce la «R». El usuario la ve en T030
- [x] T027 Cambiar el monograma por la «R» sobre las franjas, con colores de los tokens — `src/renderer/components/monogram.tsx`, `src/renderer/styles/base.css` — hecho cuando: pasa la parte del monograma de T011 y sigue sin anunciarse — cubre: CA2, CA7 — depende: T011, T026
- [x] T021 Aplicar barra negra, franjas, sección actual, hojas y foco sobre la barra, cada regla en su sección — `src/renderer/styles/base.css` — hecho cuando: pasan las partes de Barra de T012 y de foco de T013 — cubre: CA1, CA2, CA9 — depende: T012, T013, T027
- [x] T022 Aplicar renglón elegido, opción señalada con su filete, vista previa del alta (`.preview__row`), radios, buscador y filtros, contraseña y botón principal — `src/renderer/styles/base.css` — hecho cuando: pasan las partes de acción principal, elegido y filetes de T012 y la de la lista de motos de T013 — cubre: CA3, CA4, CA9 — depende: T021
- [x] T023 Aplicar avisos con su ícono (error, advertencia y confirmación distintos), errores de campo, título de la falla al iniciar, existencias, aviso de copia y advertencia de restaurar — `src/renderer/styles/base.css` — hecho cuando: pasa la parte de avisos y estados de T013 — cubre: CA5 — depende: T022
- [x] T024 Añadir `danger` al botón y a la ventana de confirmación, con «×», sin relleno en ningún estado y sin cambiar foco ni `Enter` — `src/renderer/components/button.tsx`, `src/renderer/components/confirm-dialog.tsx`, `src/renderer/styles/base.css` — hecho cuando: tipos y lint pasan y ningún botón existente cambia si no lo usa — cubre: CA3 — depende: T012, T023
  - nota: la prueba encontró que las variantes de renglón le ganaban a la regla de peligro; ahora va después de ellas
- [x] T025 Usar `danger` en «Desactivar» y «Eliminar» y en sus ventanas — `src/renderer/users/users-screen.tsx`, `src/renderer/catalog/lists-screen.tsx`, `src/renderer/catalog/product-sheet.tsx` — hecho cuando: T012 pasa completa — cubre: CA3 — depende: T024

## Integración y documentación
- [x] T030 Comparar con lo aprobado, sobre la vista de diseño ya construida: `evaluate.mjs` con los tres criterios de esta spec, los 9 de `design/previos/` y, para `catalogo-aviso`, las puertas; medición «después» contra T003; y capturas a 1366 y 1920 px de las 18 páginas contra `candidatos/c2-*.html` y de las que no tienen: arranque y sus dos fallas, primer administrador, contraseña nueva, «Mi contraseña», ajuste, restaurar en una PC nueva, los demás estados de respaldos y las otras ventanas de confirmación — `.ai/inspect/006-final/ (generado por evaluate.mjs)` — hecho cuando: puertas y KPIs pasan; mismos textos y orden; las únicas diferencias son las de la tabla «Qué cambia de tamaño o lugar» del plan, y nada de lo que se veía sin desplazarse deja de verse · verificación manual: el usuario ve las pantallas y las confirma — cubre: CA1, CA2, CA4, CA5, CA6 — depende: T013, T025
  - nota: verificación manual OK 2026-12-28 (usuario): «se ve todo excelente»
  - nota: 2026-12-28: las 18 páginas son idénticas punto por punto a `c2` a los dos tamaños; 34 vistas sin nada que deje de verse; criterios de esta spec y los 9 de `previos/` pasan; `catalogo-aviso`, puertas 10/10.
- [x] T031 Correr la suite completa dos veces, con tipos, lint y gitleaks sobre lo cambiado — `e2e/ (sin cambios fuera de brand.e2e.ts)` — hecho cuando: todo pasa las dos veces y `git diff` no muestra cambios en ningún e2e ni test existente, salvo el ejemplo de `lint-rules.test.ts` — cubre: CA5, CA6 — depende: T030
  - nota: 2026-12-28: rondas 1 y 3, 84/84; en la 2 falló una vez la de velocidad con 5,000 productos (p95 424 ms) y otra vez en una medición aparte (987 ms). Repetida 7 veces con estos estilos y 7 con los anteriores: todas pasan, con p95 de 176 a 198 ms en ambas. Causa del fallo aislado sin demostrar
- [x] T090 Actualizar `docs/architecture.md` (fila «Empaquetado») y tachar en el roadmap 001/R17 y 002/R29, con la tarea que las resolvió — `docs/architecture.md`, `docs/roadmap.md` — hecho cuando: la arquitectura nombra `build/icon.svg` como origen del ícono, y 001/R16 y 004/R15 siguen abiertas — depende: T026
- [x] T091 Actualizar `docs/deployment.md` (volver de la 0.6.0 a la 0.5.0 es instalar encima, sin restaurar) y el comando del ícono en `AGENTS.md` — `docs/deployment.md`, `AGENTS.md` — hecho cuando: el apartado de rollback lo dice y `AGENTS.md` nombra `build/icon.svg`. `docs/observability.md` no cambia — depende: T030
- [x] T092 Marcar spec como `implemented` — `docs/specs/006-colores-marca/spec.md`, `docs/specs/README.md` — hecho cuando: todas las tareas anteriores están hechas y el validador no marca errores — depende: T002, T031, T090, T091

### Correcciones de la review
- [x] T040 Hacer más estrictas las pruebas en ventana y añadir contraste alto, selección de texto y «Mi contraseña» actual — `e2e/brand.e2e.ts` — hecho cuando: contraste alto y selección fallan por los estilos de hoy; la barra desbordada y la CSP sin `data:` las hacen fallar — cubre: CA1, CA2, CA3, CA4, CA5, CA9
  - nota: comprobado con la barra desbordada, la CSP sin «data:», y sin los estilos de selección ni de contraste alto: falla en cada caso
  - nota: añadida por /review: R1, R2, R3, R4, R6, R10, R11, R12, R13
- [x] T041 Añadir el borde del botón sobre el aviso a los pares de contraste — `test/repo/brand-palette.test.ts` — hecho cuando: el par se comprueba a 3:1 — cubre: CA9
  - nota: añadida por /review: R5
- [x] T042 Mostrar los íconos en contraste alto, usar los colores de la marca al seleccionar texto y corregir el comentario del buscador — `src/renderer/styles/base.css` — hecho cuando: T040 pasa dos veces — cubre: CA1, CA3, CA5 — depende: T040
  - nota: añadida por /review: R1, R4, R7
- [x] T043 Poner al día la versión citada en los tokens y describir las dos fallas al iniciar, el contraste alto y la selección — `src/renderer/styles/tokens.css`, `docs/design/system.md` — hecho cuando: los textos corresponden al código — cubre: CA5 — depende: T042
  - nota: añade el token «--color-icon-forced»
  - nota: añadida por /review: R8, R9

## Despliegue (lo ejecuta `/release`)
- [x] T095 Desplegar a staging y verificar criterios de aceptación — la PC de prueba con Windows
  - CA7: el ícono nuevo se ve en el instalador, la ventana, la barra de tareas y el acceso directo; al abrir no hay destello crema. Si Windows conserva el ícono anterior, se anota en `docs/deployment.md`
  - CA8: los valores siguen iguales a los de `refaccionaria-web`
  - nota: decisión del usuario, 2026-12-28: la 0.6.0 incluye los respaldos (005) y la 0.5.0 no se entrega aparte. La solicitud de cambios va directa a `main`, sin esperar la de la 0.5.0 como decía el plan
  - RNF: instalar sobre la versión anterior conserva perfiles, piezas y respaldos, y volver a instalarla no exige restaurar nada
  - nota: 2026-12-28, instalador 0.6.0: 0.4.1 → 0.6.0 → 0.4.1 → 0.6.0 con datos de prueba conserva perfiles, piezas, existencias, bitácora y respaldos; datos reales sin cambios. El usuario confirmó «todo bien» en restaurar, ícono y cierre
  - nota: el primer cierre de la 0.6.0, pedido de forma automática, no terminó en 20 s; 9 cierres posteriores, bien. Causa desconocida
  - nota: 2026-12-28 — se entrega dentro de la 0.7.0; prueba confirmada por el usuario
- [x] T096 Aprobación humana para producción
  - aprobado por RickssDev el 2026-12-28 16:13 para v0.7.0 («desplegar v0.7.0 a produccion»)
- [x] T097 Desplegar a producción y vigilar métricas del plan (Rollout)
  - nota: PR #9 fusionado en `main` (953a68d) con el CI en verde; etiqueta anotada `v0.7.0` sobre e5abd3e, el commit del instalador probado (SHA-256 a9ea3c9030fdfc6e2ac601b2546d4de837cd3e5dd4516251f497fe3328fbfda0). La instalación física en el taller, sin red, la hace el usuario; revisar después `ipc.failed` y `app.fatal` en `logs/app.log`
- [x] T098 Marcar spec como `released`

## Cobertura
| Criterio | Tarea(s) de test | Tarea(s) de implementación |
|---|---|---|
| CA1 | T010, T030, T040 | T001, T002, T020, T021, T026, T042 |
| CA2 | T012, T030, T040 | T021, T027 |
| CA3 | T012, T040 | T022, T024, T025, T042 |
| CA4 | T012, T030, T040 | T022 |
| CA5 | T013, T030, T031, T040 | T023, T042, T043 |
| CA6 | T003, T030, T031 | T021, T022, T023, T025 |
| CA7 | T010, T011 | T020, T026, T027 |
| CA8 | T010 | T020 |
| CA9 | T010, T013, T040, T041 | T021, T022 |

| Amenaza (TM#) | Tarea(s) de control | Tarea(s) de test |
|---|---|---|
| No aplica (plan → Modelo de amenazas) | — | — |

| Cambio del plan (módulo) | Tarea(s) |
|---|---|
| docs/design/system.md, docs/design/system.html | T001 |
| docs/design/creative-direction.md, docs/design/brief.md, docs/design/anti-cliches.md | T002 |
| src/renderer/styles/tokens.css | T020 |
| src/renderer/styles/base.css | T021, T022, T023, T024, T027 |
| src/renderer/components/button.tsx | T024 |
| src/renderer/components/confirm-dialog.tsx | T024 |
| src/renderer/users/users-screen.tsx, src/renderer/catalog/lists-screen.tsx, src/renderer/catalog/product-sheet.tsx | T025 |
| src/renderer/components/monogram.tsx | T027 |
| build/icon.svg, scripts/build-icon.mjs, build/icon.png | T026 |
| src/main/window/create-main-window.ts | T020 |
| test/repo/brand-palette.test.ts, test/repo/app-icon.test.ts, e2e/brand.e2e.ts, test/repo/lint-rules.test.ts | T010, T011, T012, T013 |
| docs/specs/006-colores-marca/design/previos/ | T030 (ya creados por `/analyze`) |
| docs/architecture.md, docs/roadmap.md, docs/deployment.md, AGENTS.md | T090, T091 |

| Requisito no funcional | Tarea(s) de test o verificación manual (T095) |
|---|---|
| WCAG 2.2 AA | T010, T013 |
| Abre y responde igual de rápido | T031 |
| Sin red y sin costo | T031 |
| Volver atrás sin restaurar nada | T095 |
