---
spec: 007-sin-atajos
status: approved   # aprobado por el usuario 2026-12-28
constitution_version: 2.0.0
created: 2026-12-28
---

# Plan · 007 Programa sin atajos de teclado

> La constitución sigue en `draft`; la enmienda de P21 (2.0.0) la aprobó el usuario con esta spec.

## Enfoque técnico
Se elimina `useShortcuts` con todos sus usos, la propiedad `shortcut` de botones y campos, los `<kbd>` y sus estilos.
Se hace en dos pasos para no perder comprobaciones: primero los e2e existentes pasan de atajos a botones **con los
atajos todavía puestos**, y deben seguir en verde; después se quitan los atajos y esos mismos e2e se repiten sin
tocarlos. No hay migración, canales ni dependencias nuevas.

## Constitution Check
| Principio | Resultado | Justificación / ajuste | Cómo se verifica |
|---|---|---|---|
| P1 Ninguna implementación sin spec aprobada | ✅ | Spec aprobada el 2026-12-28 | manual: `aidd.py drift` en `/review` |
| P2 Test primero | ✅ | Las pruebas nuevas fallan antes de quitar nada; los e2e pasan a botones cuando los atajos aún existen | manual: orden de tareas |
| P3 Dependencias verificadas y registradas | ✅ | Ninguna nueva | test: `test/repo/dependencies.test.ts` |
| P4 Secretos fuera del repositorio | ✅ | No maneja secretos | test: gitleaks en CI |
| P5 Arquitectura con ADR | ✅ | Sin cambio de arquitectura | manual: `/review` |
| P6 Entrega solo con aprobación humana | ✅ | Espera la aprobación escrita | manual: T096 |
| P7 Respaldo antes de cambiar la base | ➖ | No toca la base | — |
| P8 Migraciones versionadas y compatibles | ➖ | Sin migración | — |
| P9 Autorización en el proceso main, por rol | ✅ | Ningún canal cambia | e2e: `access.e2e.ts` |
| P10 Entrada validada, consultas parametrizadas | ➖ | Sin entradas nuevas | — |
| P11 Electron endurecido | ✅ | No cambia | e2e: `security.e2e.ts` |
| P12 100 % offline | ✅ | Nada nuevo que cargar | e2e: `offline.e2e.ts` |
| P13 Dinero en centavos enteros | ➖ | No calcula importes | — |
| P14 Existencias solo por movimientos | ➖ | No cambia cómo se guardan | — |
| P15 Auditoría de lo que mueve dinero o inventario | ➖ | Ninguna operación cambia | — |
| P16 Logs locales sin datos sensibles | ➖ | Sin logs nuevos | — |
| P17 Sin datos de tarjeta | ➖ | No toca cobros | — |
| P18 Costo cero | ✅ | Solo se quita código | manual: `/review` |
| P19 Vulnerabilidades y modelo de amenazas | ✅ | No toca lo que exige modelo | test: SCA en CI |
| P20 Contrato entre renderer y main | ✅ | No cambia | test: `pnpm typecheck` |
| P21 Accesibilidad y teclado | ✅ | Según la 2.0.0: todo con teclado y con ratón, sin atajos | test: `no-shortcuts.test.ts` · e2e: `no-shortcuts.e2e.ts` con axe |
| P22 La interfaz usa solo el sistema de diseño | ✅ | Primero `system.md`; botones que ya existen | lint: stylelint |

## Cambios por módulo
| Módulo | Cambio | Riesgo |
|---|---|---|
| `docs/design/system.md`, `docs/design/system.html` | Versión 2.1.0 según `design.md` | bajo |
| `src/renderer/components/` | Se borran `use-shortcuts.ts` y su prueba; `button`, `field`, `select-field`, `app-bar` y `confirm-dialog` pierden `shortcut` | medio: los usan todas las pantallas |
| `src/renderer/app/`, `auth/`, `account/`, `startup/`, `backups/`, `users/`, `stock/`, `catalog/` | Sin `useShortcuts`, `shortcut`, `<kbd>` ni «↑ ↓ elegir»; sin Supr en los modelos de una pieza ni Esc al fallar el arranque | medio |
| `src/renderer/catalog/catalog-screen.tsx` | «Agregar producto» siempre principal | bajo |
| `src/renderer/catalog/fitments-editor.tsx` | Botón «Agregar modelo» | bajo |
| `src/renderer/styles/base.css` | Sin reglas de `kbd`; motivos de Entrada en una línea a 1366 px | medio: el espacio de los botones |
| `test/repo/no-shortcuts.test.ts`, `e2e/no-shortcuts.e2e.ts` (nuevos) | Ver Estrategia de pruebas | bajo |
| `e2e/` | Los que usan atajos pasan a botones | alto: unas 370 líneas; una comprobación se podría perder |
| `docs/architecture.md`, `docs/observability.md`, `docs/roadmap.md` | Ver Impacto en arquitectura | bajo |

## Contratos y datos
Sin canales, esquemas ni datos nuevos.

**Se conserva** (CA5): foco inicial de cada pantalla; Tab; flechas en radios y en la lista de motos; Enter al enviar un
formulario, en el buscador, sobre una pieza y al agregar un modelo; Esc en `<dialog>` y en la lista de motos.

## Estrategia de pruebas
- **Repositorio** (`no-shortcuts.test.ts`): en `src/renderer/` no hay `<kbd`, `aria-keyshortcuts`, `useShortcuts`, `shortcut=`,
  ni nombres de teclas en textos; con control positivo. Las teclas que lee el código son una lista cerrada, con su archivo.
- **e2e** (`no-shortcuts.e2e.ts`): en cada pantalla, ningún `kbd` ni `aria-keyshortcuts`; pulsar cada atajo anterior no
  cambia pantalla, foco, ventanas ni datos (CA2); cada acción se alcanza con el ratón y «Agregar modelo» funciona (CA3);
  «Agregar producto» en principal con catálogo vacío, con piezas y con filtros, y es el único (CA4); lo básico del
  teclado (CA5); «Guardar» completo a 1366 × 768 en Entrada y en ajuste (CA6). Con axe.
- **e2e existentes:** mismo número de casos y de aserciones antes y después del cambio, salvo las que comprobaban el
  atajo en sí, que se listan en la nota de su tarea.
- **Medición** de las 34 vistas contra la 006: solo pueden cambiar las teclas, lo que se recorre por ellas y lo de `design.md`.

## Modelo de amenazas
No aplica: no hay datos, permisos, canales ni entradas nuevas. Los permisos de cada acción se comprueban en el proceso main.

## Trazabilidad
| Criterio de aceptación | Cambio(s) | Test(s) |
|---|---|---|
| CA1: sin indicaciones de teclas | componentes, pantallas, `base.css` | `no-shortcuts.test.ts` · e2e `no-shortcuts.e2e.ts` · verificación manual: el usuario ve las pantallas |
| CA2: las combinaciones no hacen nada | `use-shortcuts.ts` y sus usos | e2e `no-shortcuts.e2e.ts` · `no-shortcuts.test.ts` |
| CA3: toda acción a la vista | `fitments-editor.tsx` | e2e `no-shortcuts.e2e.ts` · e2e existentes, ya con botones |
| CA4: «Agregar producto» con color | `catalog-screen.tsx` | e2e `no-shortcuts.e2e.ts` |
| CA5: lo básico del teclado | — | e2e `no-shortcuts.e2e.ts` · e2e existentes de foco y listas |
| CA6: nada más cambia | `base.css` | medición de 34 vistas · e2e `no-shortcuts.e2e.ts` |
| RNF: WCAG 2.2 AA | todos | e2e con axe |
| RNF: velocidad y sin red | — | e2e `catalog.e2e.ts`, `startup.e2e.ts`, `offline.e2e.ts` |

## Observabilidad
No aplica: ninguna operación, log ni evento cambia.

## Rollout
- **Versión:** 0.7.0, que reúne 005, 006 y 007; se instala sobre la 0.4.1. La 0.6.0 no se entrega por separado.
- **Feature flag:** no; volver atrás es instalar la versión anterior.
- **Compatibilidad y rollback:** mismos datos y esquema que la 0.4.1; basta instalarla encima.
- **Qué vigilar:** que en el mostrador encuentren cada acción sin preguntar.

## Decisiones (→ ADR si son arquitectónicas)
- **Borrar, no esconder:** el usuario pidió quitarlos también del código.
- **e2e a botones antes de quitar los atajos:** así se sabe que un fallo posterior es del cambio y no de la prueba.
- **Deuda cerrada:** 002/R31 (atajos) y «Guardar» cortado en Entrada (004).

## Impacto en arquitectura
- `docs/architecture.md`: el buscador de «Venta en mostrador» sin `F2`. `docs/observability.md`: sin `Alt+B` ni `F6`.
- `docs/roadmap.md`: las dos deudas atendidas. Sin ADR nuevo.

## Riesgos y mitigaciones
- **Una acción se queda sin forma de hacerse:** los e2e existentes la usan ya por su botón.
- **Una prueba pierde fuerza al convertirla:** se comparan casos y aserciones antes y después.
- **Se rompe el teclado básico,** que usan los lectores de códigos: CA5 tiene su propia prueba.
