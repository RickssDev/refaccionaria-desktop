---
spec: 004-existencias
verdict: changes_requested
round: 1
date: 2026-12-23
base: 67dc74b
head: f57d06a
human_signoff: pending
---

# Review · 004 Existencias

## Resumen
Cumple los 13 criterios y no hay bloqueantes, pero «0,500» se guarda como 500: un error de captura
fácil y mil veces mayor. El usuario decidió corregir los 3 importantes y los 7 menores que se notan al usar.
Conteo: bloqueante 0 · importante 3 · menor 14

Cuatro revisores independientes de solo lectura (spec, constitución y calidad, seguridad,
accesibilidad); cada hallazgo se comprobó después en el código. Se descartó uno: `line-height: 1` está
permitido por la regla de stylelint del proyecto.

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` | ✅ 565/565 (una corrida previa agotó los 5 s de un test con la PC cargada; margen ampliado en T061) |
| `pnpm lint` · `pnpm typecheck` | ✅ |
| `pnpm build` y empaquetado | ✅ |
| e2e, dos pasadas con la app empaquetada | ✅ 61/61 y 61/61, sin omitidos |
| `aidd.py validate docs/specs/004-existencias` | ✅ |
| `evaluate.mjs`: catálogo, movimiento, ajuste, ficha y alta | ✅ todas las puertas y KPIs (`.ai/inspect/004-review-*`) |

## Criterios de aceptación
| CA | Test | Estado | Nota |
|---|---|---|---|
| CA1 | `stock.e2e.ts` › el renglón dice cuánto hay… · `quantity.test.ts` | ✅ | |
| CA2 | `product-form.e2e.ts` › unidad y mínimo… · `products-service.test.ts` | ✅ | |
| CA3 | `stock.e2e.ts` › entrada desde el catálogo… · `stock-service.test.ts` | ✅ | R6 |
| CA4 | `stock-service.test.ts` › con otro costo… · › un costo mayor que el precio avisa… | ✅ | |
| CA5 | `stock-rules.test.ts` · `stock.e2e.ts` › ajustes… | ✅ | |
| CA6 | `quantity.test.ts` · `stock-rules.test.ts` · `migrations.test.ts` | ⚠ | Cumple lo que enumera; falta «0,500» (R1) |
| CA7 | `migrations.test.ts` · `stock-service.test.ts` · `stock-writes.test.ts` | ✅ | R3 en el test de repo |
| CA8 | `stock-queries.test.ts` · `stock.e2e.ts` › historial en la ficha… | ⚠ | Cumple; R4 y R14 |
| CA9 | `catalog-queries.test.ts` · `stock.e2e.ts` › F6 filtra… | ✅ | R5, R7 |
| CA10 | `stock.e2e.ts` › desactivar dice cuánto queda… | ✅ | R8 |
| CA11 | `access.test.ts` · `access.e2e.ts` · `catalog-channels.test.ts` | ✅ | |
| CA12 | `stock-channels.test.ts` · `stock.e2e.ts` | ✅ | |
| CA13 | `stock-service.test.ts` · `audit-text.test.ts` · `stock.e2e.ts` | ✅ | R12 |

## Conformidad con el plan
- Cambios fuera del plan: `support-reset.test.ts` (margen de tiempo, nota en T061)
- Partes del plan sin implementar: ninguna

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P1–P5 | ✅ | Commits `feat(004)`; sin dependencias nuevas; sin secretos en el diff; `architecture.md` al día |
| P6, P17 | ➖ | Entrega y cobros no son de esta revisión |
| P7, P8 | ✅ | `migrations.test.ts`: respaldo `esquema-3`, solo expand, datos conservados |
| P9–P12 | ✅ | `stock.manage` solo admin; zod estricto; lista cerrada; `offline.e2e.ts` con un movimiento |
| P13 | ✅ | `parseCents` y milésimas enteras; lectura de «0,500» en R1 |
| P14 | ✅ | Los triggers lo imponen y `migrations.test.ts` lo prueba; el test de repo tiene un hueco (R3) |
| P15 | ✅ | Eventos en la transacción, con test de reversión; unidad y mínimo sin antes → después (R12) |
| P16 | ✅ | `privacy.test.ts` |
| P18–P20 | ✅ | Sin licencias nuevas; modelo de amenazas; contrato solo en `src/shared` |
| P21 | ✅ | `stock.e2e.ts` sin ratón y con axe; R2, R7 |
| P22 | ✅ | stylelint y `evaluate.mjs` |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks, semgrep, osv-scanner | `en-ci`: no están en esta PC; se confirman al hacer push |
| `pnpm audit` | crít: 0 · alta: 0 · moderada: 3 · baja: 1 (de desarrollo, sin cambios desde la 003) |
| Contenedores | no aplica |

| Tema OWASP | Resultado | Evidencia |
|---|---|---|
| A01:2025 Control de acceso | ✅ | `policy.ts`, registro y servicio; `lastMovement` en `null` para el empleado |
| A02:2025 Configuración | ✅ | Ventana, CSP e instalador sin cambios |
| A03:2025 Cadena de suministro | ✅ | Sin dependencias nuevas; el resto, en CI |
| A04:2025 Criptografía | ➖ | No se toca (RS1.b registrado) |
| A05:2025 Inyección | ✅ | SQL con parámetros; React escapa la nota |
| A06:2025 Diseño inseguro | ✅ | TM1–TM9 con control y test |
| A07:2025 Autenticación | ➖ | Sin cambios; el actor sale de la sesión |
| A08:2025 Integridad | ✅ | Triggers; caso `rowid` no alcanzable desde la app (R16) |
| A09:2025 Registro | ✅ | Eventos en la transacción; rechazos como `access.denied` |
| A10:2025 Condiciones excepcionales | ✅ | `INTERNAL` más `operationId`; reversión probada |

## Observabilidad
- Eventos de auditoría de la spec emitidos y probados: sí (`stock-service.test.ts`, `stock.e2e.ts`)
- Datos sensibles en logs del código tocado: ninguno (`privacy.test.ts`)
- `operation_id` presente en los logs nuevos: sí

## Hallazgos
| ID | Severidad | Archivo:línea | Hallazgo | Sugerencia |
|---|---|---|---|---|
| R1 | importante | `src/shared/domain/quantity.ts:24`, `src/shared/domain/money.ts:20` | «0,500» se lee como 500 (y como $500.00): la coma pasa por separador de miles. Comprobado ejecutándolo. En `money.ts` venía de antes | Ningún número con miles empieza por 0: rechazarlo como coma decimal |
| R2 | importante | `src/renderer/styles/base.css:588` | `.field__warning:empty { display: none }` quita la región `role="status"` del árbol hasta que recibe el texto: el aviso puede no anunciarse | Dejarla montada y fuera del flujo |
| R3 | importante | `test/repo/stock-writes.test.ts:13` | No detecta `SET unit = 'pieza', stock_milli = 0` ni una subconsulta con `WHERE` antes. Comprobado | Delimitar por el literal completo y el `WHERE` de primer nivel |
| R4 | menor | `src/renderer/stock/movement-history.tsx:103` | Dos «Ver más» seguidos repiten la página | `useSingleRun` |
| R5 | menor | `src/renderer/stock/stock-amount.tsx:14` | Una pieza inactiva dice «Por surtir» | Solo si está activa |
| R6 | menor | `src/renderer/catalog/catalog-screen.tsx:152` | Al surtir una pieza desde «Por surtir», el foco salta a buscar | Ir a la que ocupa su lugar |
| R7 | menor | `src/renderer/catalog/catalog-screen.tsx:216` | Con el catálogo vacío, `F6` actúa sin botón visible | Desactivarlo |
| R8 | menor | `src/renderer/components/confirm-dialog.tsx:29` | Al desactivar no se anuncia cuánto queda | `aria-describedby` al cuerpo |
| R9 | menor | `src/renderer/styles/base.css:1160` | El historial de la captura sigue con negritas (corrección 1 del acta) | Peso normal en la captura |
| R10 | menor | `src/renderer/catalog/product-form.tsx:259` | La unidad fija se lee «litro» y el selector «Litro» | Mostrar el mismo nombre |
| R11 | menor | `src/main/privacy.test.ts:127` | Busca cifras de 4 dígitos en un log con UUID: puede fallar por azar | Quitar ids y fechas antes de buscar |
| R12 | menor | `src/main/catalog/products-service.ts:161` | Unidad y mínimo se auditan sin antes → después (cumple CA13; P15 lo pide en ediciones) | Guardar `from` y `to` |
| R13 | menor | `catalog-queries.ts`, `audit-text.ts:79`, `catalog-screen.tsx:269`, `product-sheet.tsx:181` | Repetidos: regla «por surtir» en SQL, nombres de motivos y botones Entrada/Ajuste | Extraer |
| R14 | menor | `e2e/stock.e2e.ts:393` | El e2e del historial no comprueba fecha, hora ni costo, ni guarda una entrada desde la ficha | Añadirlo |
| R15 | menor | `src/renderer/styles/base.css:895` | La cifra de la ficha va a `--text-h1`; `system.md` dice `--text-h2` | Anotar la variante |
| R16 | menor | `migrations/0004-existencias.sql:47` | Un `OR REPLACE` por `rowid` con claves foráneas apagadas reemplaza un producto con movimientos. Comprobado en memoria; con ellas activas, como en la app, se rechaza | Cerrarlo con la migración pendiente de `INSERT OR REPLACE` |
| R17 | menor | `src/renderer/components/use-shortcuts.ts:35`, `src/renderer/catalog/catalog-screen.tsx:141` | Los atajos y el foco se conectan unos 10–15 ms después de dibujar la pantalla: una tecla pulsada ahí se pierde. Venía de antes; lo destapó T073 | `useLayoutEffect` |

## Preparación para release
- Rollback factible: sí; respaldo `esquema-3` probado y descrito en `docs/deployment.md`
- Migraciones compatibles con la versión anterior: solo expand; v0.3.0 exige restaurar el respaldo, como dice el plan
- Docs actualizadas (architecture, deployment): sí

## Tareas añadidas
- T063, T064 ← R1
- T065 (test) ← R2, R4–R10
- T066 ← R2, R9
- T067 ← R4
- T068 ← R6, R7
- T069 ← R5
- T070 ← R8
- T071 ← R10
- T072 ← R3
- T073 ← verificación completa
- T074, T075 ← R17 (hallado durante T073)

## Aceptados sin tarea
Aceptados por el usuario el 2026-12-23:
- **R11** → roadmap: `privacy.test.ts` busca cifras de 4 dígitos en un log con UUID
- **R12** → roadmap: unidad y mínimo en la bitácora con antes → después
- **R13** → roadmap: regla «por surtir», nombres de motivos y botones Entrada/Ajuste repetidos
- **R14** → roadmap: e2e del historial sin fecha, hora ni costo, ni entrada desde la ficha
- **R15** → roadmap: tamaño de la existencia en la ficha frente a `system.md`
- **R16** → roadmap: `OR REPLACE` por `rowid`, junto con la migración de `INSERT OR REPLACE`
