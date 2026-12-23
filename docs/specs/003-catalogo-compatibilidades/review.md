---
spec: 003-catalogo-compatibilidades
verdict: changes_requested
round: 1
date: 2026-12-23
base: 7ad1d62
head: 7f7b448
human_signoff: pending
---

# Review · 003 Catálogo y compatibilidades

## Resumen
Review hecha después de liberar (v0.3.0 salió sin ella por decisión del usuario, 2026-12-22). El catálogo
funciona y sus controles de acceso, datos e importes son correctos, pero editar un producto no guarda los
valores anteriores que exige P15 y hay cinco defectos de pantalla que se notan al usar.
Conteo: bloqueante 1 · importante 9 · menor 16

Se revisó el diff `7ad1d62..v0.3.0` (338 KB) y cada hallazgo se comprobó en el código actual (`7f7b448`, que ya
incluye la 004). Tres revisores independientes: datos y proceso main; pantallas y e2e; accesibilidad y diseño.
Los plugins de diseño de Anthropic no están habilitados: se aplicó la lista de la skill.

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` · `pnpm lint` · `pnpm typecheck` | ✅ 577/577, sin errores |
| `pnpm test:e2e` (incluye build), dos pasadas | ✅ 65/65 y 65/65 |
| `evaluate.mjs`: catálogo por moto, alta, ficha, motos y categorías | ✅ 9/9 puertas y todos los KPIs en las cuatro |
| `aidd.py validate` | ❌ solo «spec released sin review aprobada»; lo cierra la ronda que apruebe esta review |

## Criterios de aceptación
| CA | Test | Estado | Nota |
|---|---|---|---|
| CA1 | `catalog.e2e.ts` · `catalog-queries.test.ts` | ✅ | |
| CA2 | `lookup-key.test.ts` · `catalog-queries.test.ts` · `catalog.e2e.ts` | ⚠ | R9: buscar tras editar, sin prueba real |
| CA3 | `catalog-queries.test.ts` · `catalog.e2e.ts` | ⚠ | R2, R4, R8 |
| CA4 | `catalog.e2e.ts` (admin) | ⚠ | R7: datos de la ficha del empleado sin comprobar |
| CA5 | `products-service.test.ts` · `product-form.e2e.ts` | ⚠ | R21, R25 |
| CA6 | `product-form.e2e.ts` | ✅ | R16 |
| CA7 | `money.test.ts` · `products-service.test.ts` · `product-form.e2e.ts` | ✅ | |
| CA8 | `fitment.test.ts` · `products-service.test.ts` · `product-form.e2e.ts` | ⚠ | R3 |
| CA9 | `lists-service.test.ts` · `product-form.e2e.ts` | ✅ | R23 |
| CA10 | `migrations.test.ts` · `lists-service.test.ts` | ✅ | R22, R23 |
| CA11 | `products-service.test.ts` · `migrations.test.ts` · `catalog.e2e.ts` | ⚠ | R4 (inactivos con filtros) |
| CA12 | `access.test.ts` · `catalog-channels.test.ts` · `access.e2e.ts` | ✅ | |
| CA13 | `catalog-channels.test.ts` · `product-form.e2e.ts` · `catalog.e2e.ts` | ⚠ | R5, R24 |
| CA14 | `products-service.test.ts` · `lists-service.test.ts` · `audit-text.test.ts` | ⚠ | R1, R10, R22 |

## Conformidad con el plan
- Cambios fuera del plan: `package.json` (versión, y pnpm 12.10.0 con su ficha `2026-12-22-chore-pnpm`)
- Partes del plan sin implementar: ninguna

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P1–P5 | ✅ | Commits `feat(003)`; sin dependencias nuevas; sin ADR pendiente |
| P6, P14, P17 | ➖ | Entrega, existencias y cobros no son de esta spec |
| P7, P8 | ✅ | `migrations.test.ts`: respaldo `esquema-2` y `0003` solo expand |
| P9, P10 | ✅ | Permiso por canal y matriz a mano (`access.test.ts`); zod estricto; SQL con parámetros |
| P11, P12 | ✅ | `security.e2e.ts` compara la lista cerrada; `offline.e2e.ts` |
| P13 | ✅ | `money.ts` y regla de ESLint |
| P15 | ❌ | R1: la edición no guarda antes → después, salvo precio, costo y compatibilidades |
| P16 | ✅ | `privacy.test.ts` |
| P18–P20 | ✅ | Sin licencias; modelo de amenazas; contrato solo en `src/shared` |
| P21 | ⚠ | Todo se puede hacer con teclado; región de avisos sin montar (R6) |
| P22 | ✅ | stylelint, `design-tokens.test.ts` y `evaluate.mjs` |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks, semgrep, osv-scanner | ✅ en CI, sobre `95ae7c5` (PR #5) y `7f7b448` (`main`), 2026-12-23 |
| `pnpm audit` | crít: 0 · alta: 0 · moderada: 3 · baja: 1 (de desarrollo) |
| Contenedores | no aplica |

| Tema OWASP | Resultado | Evidencia |
|---|---|---|
| A01:2025 Control de acceso | ✅ | `registry.ts:110-119`, `channels/catalog.ts:40-125`; TM1 |
| A02:2025 Configuración | ✅ | Lista cerrada de canales, `registry.ts:67-72` |
| A03:2025 Cadena de suministro | ✅ | Sin dependencias nuevas; excepciones de gitleaks por huella y con motivo |
| A04:2025 Criptografía | ➖ | No se toca |
| A05:2025 Inyección | ✅ | SQL fijo e `instr`, sin `LIKE`; sin HTML crudo; TM2 y TM3 |
| A06:2025 Diseño inseguro | ✅ | El main repite las reglas; topes y `CHECK`; TM5 y TM6 |
| A07:2025 Autenticación | ➖ | El actor sale de la sesión del main |
| A08:2025 Integridad | ✅ | Cambio y evento en la misma transacción |
| A09:2025 Registro | ⚠ | R1; precio, costo y compatibilidades sí llevan antes → después (TM4) |
| A10:2025 Condiciones excepcionales | ✅ | Al renderer solo llega el código del error, `registry.ts:80-83` |

## Observabilidad
- Eventos de auditoría de la spec emitidos y probados: emitidos todos; sin valores anteriores (R1) y con campos sin prueba (R10)
- Datos sensibles en logs del código tocado: ninguno (`privacy.test.ts`)
- `operation_id` presente en los logs nuevos: sí

## Hallazgos
«Reproducido» = visto en la app compilada con una prueba temporal, ya borrada. «Mutación» = se rompió el código en una copia y los tests siguieron en verde.

| ID | Severidad | Archivo:línea | Hallazgo | Sugerencia |
|---|---|---|---|---|
| R1 | bloqueante | `src/main/catalog/products-service.ts:152-187` | Editar código, nombre, categoría, nº de parte, marca, medida, anaquel o notas solo guarda qué campo cambió, sin el valor anterior. P15 pide antes → después; CA14 y `docs/observability.md` lo acotaron a «qué campos», pero prevalece la constitución. 004/R12 (unidad y mínimo) es el mismo hueco | Guardar `from` y `to` de cada campo y mostrarlos en la Bitácora; cierra también 004/R12. Los eventos anteriores se siguen leyendo |
| R2 | importante | `src/renderer/styles/base.css:621,724` | La lista de motos y los renglones comparten capa: donde se solapan, el clic cae en la pieza y la moto no se elige. Reproducido a 1366 y 1920 px: con 8 opciones fallan de la 5.ª a la 8.ª. Con teclado funciona | Aislar la capa del renglón (`isolation: isolate`) y e2e con clic en la última opción |
| R3 | importante | `src/renderer/catalog/fitments-editor.tsx:68`, `vehicle-field.tsx:96` | Una moto escrita sin confirmar se pierde: con «ft150» y `Ctrl+G` se guarda «Compatibilidad sin registrar» sin aviso, y `Alt+T` sale sin preguntar. Reproducido. Sin test de `pending` ni `complete` | Que el texto sin confirmar cuente como pendiente y se señale en su campo |
| R4 | importante | `src/renderer/catalog/catalog-screen.tsx:50-57` | Con moto y categoría sin coincidencias dice «No hay piezas registradas para Italika FT150», aunque tenga 4. Reproducido. Igual «No hay productos inactivos» con filtros puestos (leído) | Nombrar todos los filtros puestos; test por combinación |
| R5 | importante | `src/renderer/catalog/catalog-screen.tsx:164,203` | Con más de 100 caracteres en el buscador, volver de guardar consulta igual: sale un error interno y la lista conserva el precio anterior ($185 en vez de $199). Reproducido | Releer con la última consulta válida |
| R6 | importante | `src/renderer/styles/base.css:842` | `.p-empty:empty { display: none }` quita del árbol de accesibilidad la región que anuncia «No encontramos…», el único aviso de lista vacía (WCAG 4.1.3). Medido: `display: none` | Mantenerla montada, como `.field__warning:empty` |
| R7 | importante | `e2e/access.e2e.ts:97` | Dice «Ve precio, costo y ficha», pero no lo comprueba: si el empleado dejara de verlos, seguiría en verde (CA4) | Comprobar los datos de la ficha como empleado |
| R8 | importante | `src/main/catalog/catalog-queries.test.ts:109-112` | Los años extremos del rango no se prueban en la consulta. Mutación: cambiar `<=` por `<` no rompe nada (CA3) | Casos 2019, 2024 y 2025 |
| R9 | importante | `src/main/catalog/products-service.test.ts:152-153` | Las dos aserciones de búsqueda tras editar pasan también con la clave vieja. Mutación confirmada (CA2) | Renombrar sin prefijo común: aparece el nuevo y no el viejo |
| R10 | importante | `src/main/catalog/products-service.test.ts:144-163` | Código, categoría, nº de parte, marca y notas no tienen prueba de edición; sin su fila, editar solo ese campo respondería «ok» sin guardar. Mutación confirmada (CA14) | Un caso por campo, junto con R1 |
| R11 | menor | `src/renderer/catalog/catalog-screen.tsx:92,125` | Si falla la lectura de motos y categorías, la búsqueda borra el aviso | Error propio para las opciones |
| R12 | menor | `src/renderer/catalog/fitments-editor.tsx:75` | «Borra lo escrito» no basta: hay que borrar y pulsar `Enter`, y el mensaje se queda | Tomar el campo vacío como «sin moto» y limpiar el error |
| R13 | menor | `src/renderer/catalog/catalog-screen.tsx:165` | `Enter` en el buscador va a la pieza elegida antes, no a la primera, si la búsqueda ya respondió | Olvidar la elegida al cambiar la consulta |
| R14 | menor | `src/renderer/catalog/catalog-screen.tsx:116` | El descarte de respuestas viejas no tiene test | Extraerlo y probarlo con respuestas invertidas |
| R15 | menor | `e2e/product-form.e2e.ts:26` | «Sin ratón» enfoca por código varios campos | Un recorrido completo solo con `Tab` |
| R16 | menor | `e2e/product-form.e2e.ts:194` | «Copia todo» solo mira nombre, precio y número de motos | Comprobar el resto de los campos |
| R17 | menor | `src/renderer/catalog/vehicle-field.tsx:117` | No se anuncia cuántas motos coinciden ni que la lista se corta en 8 | Anunciarlo en la misma región |
| R18 | menor | `src/renderer/catalog/vehicle-field.tsx:100` | Las flechas no desplazan la opción activa a la vista | `scrollIntoView({ block: 'nearest' })` |
| R19 | menor | `src/renderer/catalog/fitments-editor.tsx:104` | Agregar o quitar una moto no se anuncia | Región de estado en el editor |
| R20 | menor | `src/renderer/catalog/piece-row.tsx:117` | El precio del renglón no lleva su nombre para el lector de pantalla | «Precio» oculto a la vista |
| R21 | menor | `src/main/catalog/products-service.test.ts:178` | Sin prueba de que editar el nº de parte actualice su clave ni de los avisos al editar | Un caso de cada uno |
| R22 | menor | `src/main/catalog/lists-service.test.ts:112` | Renombrar una categoría: sin prueba de su clave ni de la reversión si falla la bitácora | Añadir ambos casos |
| R23 | menor | `src/main/catalog/lists-service.test.ts:98,136` | «En uso» no se prueba con un producto inactivo | Desactivar uno en cada test |
| R24 | menor | `src/main/ipc/channels/catalog-channels.test.ts:60` | Sin caso de texto literal para modelo y categoría (el comportamiento es correcto) | Un caso para cada uno |
| R25 | menor | `src/shared/domain/lookup-key.ts:10` | Los códigos `1/2` y `12` cuentan como el mismo: la clave también ignora diagonales, puntos y acentos, y CA5 solo habla de mayúsculas, guiones y espacios | Decisión del usuario |
| R26 | menor | `src/main/catalog/catalog-queries.ts:101,114` | El filtro está copiado en el total y en los renglones | Test que los compare |

## Preparación para release
- Rollback factible: sí; ensayado en v0.3.0 y descrito en `docs/deployment.md`
- Migraciones compatibles con la versión anterior: `0003` solo añade; volver exige el respaldo `esquema-2`
- Docs actualizadas (architecture, deployment): sí
- Riesgos RS3.a y RS3.b: siguen mitigados y probados

## Tareas añadidas
Decisión del usuario (2026-12-23): corregir el bloqueante, los 9 importantes y los menores que se notan.
- T066, T067 ← R1 y R10 (cierra también 004/R12)
- T068 ← R8, R9
- T069, T070 ← R4
- T071 ← R7
- T071, T073 ← R2, R6
- T071, T074 ← R5, R11, R13
- T072, T075 ← R3, R12, R19
- T071, T075 ← R17, R18
- T076 ← R25: los códigos se quedan como están; se aclara el texto de CA5

## Aceptados sin tarea
- **R14** → roadmap: el descarte de respuestas viejas de la búsqueda no tiene test
- **R15** → roadmap: el alta «sin ratón» de los e2e enfoca por código algunos campos
- **R16** → roadmap: el e2e de duplicar no compara todos los campos
- **R20** → roadmap: el precio del renglón no lleva su nombre para el lector de pantalla
- **R21** → roadmap: sin test de la clave del nº de parte ni de los avisos al editar
- **R22** → roadmap: renombrar una categoría, sin test de su clave ni de la reversión
- **R23** → roadmap: «en uso» sin caso con un producto inactivo
- **R24** → roadmap: texto literal sin caso para modelo y categoría
- **R26** → roadmap: el filtro del catálogo está copiado en el total y en los renglones
