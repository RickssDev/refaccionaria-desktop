---
result: fail
round: 1
mode: full
constitution_version: 1.0.0
date: 2026-12-21
spec_sha: 728fa8b2a210
plan_sha: afea75630c07
tasks_sha: 8aa2a965a7da
---

# Análisis · 003 Catálogo y compatibilidades

## Resumen
No pasa: ningún principio de la constitución se viola, pero tres tareas tienen un «hecho cuando» que
no puede cumplirse en su orden (A1–A3) y el plan no da el error por campo que piden CA7 y CA13 (A4).
Se corrige con ajustes localizados al plan y a las tareas; la spec no cambia.
Análisis de un subagente independiente, por lectura; cada hallazgo se comprobó en los archivos citados.
Conteo: CRÍTICA 0 · ALTA 4 · MEDIA 12 · BAJA 4

## Cobertura
| Métrica | Valor |
|---|---|
| Criterios con tarea de test e implementación | 14 / 14 (con cláusulas sin cubrir en CA7, CA8, CA9, CA13 y CA14) |
| Amenazas con control y test | 7 / 7 |
| Principios de la constitución evaluados | 22 / 22 |

## Seguimiento de rondas anteriores
Primera ronda.

## Hallazgos nuevos
| ID | Categoría | Severidad | Ubicación | Hallazgo | Corrección |
|---|---|---|---|---|---|
| A1 | Inconsistencia | ALTA | T053, T054; `app-bar.tsx:5`, `app-shell.tsx:74` | T053 mide el catálogo dentro del marco, pero la sección «Catálogo» se añade después, en T054 | `/tasks --fix`: la sección existe antes de medir; `evaluate.mjs` con `criterios.json` pasa dentro del marco |
| A2 | Inconsistencia | ALTA | T033, T038, T051–T053; `design-preview/main.tsx:59`, `preload/index.ts:11` | Al ampliar `Api`, el preload y la vista de diseño no compilan; T051 y T052 exigen typecheck limpio antes de que se arreglen | `/tasks --fix`: `pnpm typecheck` limpio al cerrar T038 |
| A3 | Inconsistencia | ALTA | T027, T038, T050, T051, T061; `security.e2e.ts:34-48` | T050 y T051 piden e2e en verde cuando T027 ya los puso en rojo; la lista del puente se actualiza muy tarde | `/tasks --fix`: criterios alcanzables en su momento; `security.e2e.ts` en verde al cerrar T038 |
| A4 | Inconsistencia | ALTA | CA7, CA13; plan → Reglas de datos y Canales; T019; `renderer/app/ipc.ts:4` | Un texto demasiado largo daría un fallo genérico («comunícate con soporte») en vez de un error junto a su campo | `/plan --fix`, `/tasks --fix`: límite + 1 da error en su campo (servicios) y mensaje claro en la búsqueda de 101 caracteres (e2e) |
| A5 | Cobertura | MEDIA | CA8; plan → Canales; T017, T026, T056 | Falta la confirmación al marcar universal un producto con modelos, y qué hace el main si recibe ambas cosas | `/plan --fix`, `/tasks --fix`: e2e de confirmar y cancelar; test de servicio de la combinación |
| A6 | Cobertura | MEDIA | CA14; T018 | Faltan «sin cambios no hay evento» y «si falla el evento no hay cambio» para modelos y categorías | `/tasks --fix`: ambos casos en T018 |
| A7 | Inconsistencia | MEDIA | T030, T038; `migrator.test.ts:64,72`, `registry.test.ts:118` | Tests existentes que se rompen y ninguna tarea ajusta | `/tasks --fix`: asignados a la tarea que los rompe, sin quitar aserciones |
| A8 | Inconsistencia | MEDIA | Plan → Cambios; T005; `support-reset.ts:8` | `support-reset.ts` también importa `inTransaction` de `auth-service` | `/plan --fix`, `/tasks --fix`: incluirlo; `pnpm typecheck` limpio |
| A9 | Inconsistencia | MEDIA | CA9; plan → «Marca de moto» | La regla impide corregir la escritura de una marca ya registrada | `/plan --fix`, `/tasks --fix`: corregir una marca se refleja donde se decida; test en T018 |
| A10 | Ambigüedad | MEDIA | Plan → `catalog:search`; CA1; T016, T052 | No se define qué trae cada renglón ni cómo se lee la compatibilidad sin filtro | `/plan --fix`: campos y textos fijados; test en `catalog-queries.test.ts` |
| A11 | Ambigüedad | MEDIA | CA3; `c2-catalogo.html`; T025, T052 | Un solo campo `F3` para moto y año, sin definir cómo se escribe el año | `/plan --fix`: interacción fijada; e2e con y sin año |
| A12 | Ambigüedad | MEDIA | Plan → Observabilidad; T017, T018, T023 | Sin forma definida del detalle de los eventos; quien los escribe y quien los lee podrían divergir | `/plan --fix`, `/tasks --fix`: campos por evento con nombres legibles; un test pasa un evento real por `audit-text` |
| A13 | Inconsistencia | MEDIA | `design.md` → Pantallas; T055, T058 | El acta pide medir también Ficha y Motos y categorías; las tareas solo las revisan a mano | `/tasks --fix`: `evaluate.mjs` pasa en ambas a 1366 y 1920 px |
| A14 | Ambigüedad | MEDIA | Plan → «Código propuesto» | Con códigos numéricos largos la consulta falla (`ERR_OUT_OF_RANGE`), y puede proponer uno ocupado | `/plan --fix`: la propuesta siempre es válida y libre; tests con 17 a 20 cifras y claves equivalentes |
| A15 | Ambigüedad | MEDIA | CA7, P13; T012 | «12,50» podría guardarse como $1,250.00 sin aviso | `/plan --fix`: comas mal colocadas se rechazan; casos en `money.test.ts` |
| A16 | Ambigüedad | MEDIA | Plan → Alta; T026; `app-shell.tsx:75` | Cambiar de sección o cerrar sesión a media captura perdería lo escrito sin avisar | `/plan --fix`: comportamiento decidido y probado en `product-form.e2e.ts` |
| A17 | Ambigüedad | BAJA | RNF; T025, T039 | Falta número de muestras, percentil y umbral en CI | `/tasks --fix` |
| A18 | Ambigüedad | BAJA | Plan → Clave normalizada | Un código o nombre solo de símbolos da una clave vacía | `/plan --fix`: se rechaza como inválido; tests en T017 y T018 |
| A19 | Inconsistencia | BAJA | Plan → P19 y Riesgos | Sigue diciendo que `plist` está sin corregir | `/plan --fix` |
| A20 | Inconsistencia | BAJA | T057, T061 | Listas de archivos que no coinciden con la cobertura | `/tasks --fix` |

## Decisiones pendientes del usuario
- A9: al corregir la escritura de una marca, ¿cambia en todos sus modelos o solo en el editado?
- A11: ¿el año va en el mismo campo de la moto o en uno aparte?
- A16: ¿qué pasa al salir del alta con cambios sin guardar?

## Aceptados
Ninguno.
