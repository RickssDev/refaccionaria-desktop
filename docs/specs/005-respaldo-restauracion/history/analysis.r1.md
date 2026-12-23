---
result: fail
round: 1
mode: full
constitution_version: 1.0.0
date: 2026-12-23
spec_sha: 1219cd092ef6
plan_sha: 2375f5277553
tasks_sha: 56db5a0a1ea5
---

# Análisis · 005 Respaldo y restauración

## Resumen
No pasa: el plan y las tareas se contradicen sobre los respaldos de la 0.1.0, y restaurar dejaba dos
momentos en los que una escritura podía perderse o mezclarse. Revisión independiente (subagente);
sus 21 hallazgos se aceptan todos.
Conteo: CRÍTICA 1 · ALTA 6 · MEDIA 10 · BAJA 4

## Cobertura
| Métrica | Valor |
|---|---|
| Criterios con tarea de test e implementación | 14 / 14 |
| Amenazas con control y test | 11 / 11 |
| Principios de la constitución evaluados | 22 / 22 |

## Hallazgos nuevos
| ID | Categoría | Severidad | Ubicación | Hallazgo | Corrección |
|---|---|---|---|---|---|
| A1 | Inconsistencia | CRÍTICA | plan → «Validar un archivo»; T013, T014 | El esquema 1 no tiene perfiles: la regla lo rechaza siempre y los tests exigen aceptarlo | Un solo comportamiento para el esquema 1 y 0 productos en el 2 · `backup-file.test.ts` · `/specify --edit`, `/plan --fix`, `/tasks --fix` |
| A2 | Seguridad | ALTA | plan → «Restaurar»; T014, T016, T035 | La pausa llega después del respaldo previo: lo escrito entre ambos se pierde | Ninguna escritura confirmada fuera de las dos copias · `restore-service.test.ts` |
| A3 | Seguridad | ALTA | plan → pausa; T016 | Una llamada en curso (cálculo de contraseña) escribe sobre lo restaurado | No se publica con operaciones en curso · `restore-service.test.ts`, `registry.test.ts` |
| A4 | Inconsistencia | ALTA | T026, T038, T052 | T038 exige un e2e que usa una pantalla de T052 | Cada test se exige donde ya existe lo que usa · `/tasks --fix` |
| A5 | Cobertura | ALTA | CA14; plan → auditoría; T014 | Los eventos fallidos no llevan la fecha del respaldo | Fecha siempre que se conozca · `restore-service.test.ts`, `audit-text.test.ts` |
| A6 | Constitución | ALTA | spec → Decisiones; P15; 002 CA14 | Volver a la bitácora de esa fecha es una contradicción registrada como supuesto | Decisión del usuario · `restore-service.test.ts` |
| A7 | Inconsistencia | ALTA | T022, T054; `e2e/helpers/launch.ts` | En e2e no hay otro disco: ninguna copia puede contar | Vía de prueba que la app entregada ignore · `backups.e2e.ts`, `packaged.e2e.ts` |
| A8 | Inconsistencia | MEDIA | T051, T057 | Dependencia circular en la vista de diseño | El criterio de T051 se cumple con lo hecho hasta T051 · `/tasks --fix` |
| A9 | Seguridad | MEDIA | plan → «Validar un archivo»; TM4 | `integrity_check` evalúa expresiones del archivo antes de comparar su estructura | Nada del archivo se evalúa antes · `backup-file.test.ts` |
| A10 | Seguridad | MEDIA | plan → Riesgos; ADR 0009; T012 | Comparar letras da por buena una partición o una unidad de red | Sin disco reconocido la copia no cuenta y la red se rechaza · `disk.test.ts` |
| A11 | Ambigüedad | MEDIA | plan → Espacio | No dice de qué base; en PC nueva no protege | Cubre los dos archivos · `backup-file.test.ts` |
| A12 | Ambigüedad | MEDIA | plan → Pantallas; design.md | Faltan «comprobando el archivo», `busy`, `expired` y la vigencia del `token` | Definirlos · `backups.e2e.ts`, `backup-text.test.ts` |
| A13 | Ambigüedad | MEDIA | plan → pausa; `channels.ts` | No se define la respuesta en pausa ni el marco mientras se restaura | Definirlos en el contrato · `registry.test.ts`, `backups.e2e.ts` |
| A14 | Ambigüedad | MEDIA | plan → TM2, auditoría | `setup:*` con perfiles no dice qué evento deja | Nombrarlo · `backups-channels.test.ts` |
| A15 | Cobertura de riesgos | MEDIA | CA13; T022, T060 | La recomendación completa de RS1.a no la exige ningún criterio | Contraseña de Windows y cifrado del disco en pantalla · `backups.e2e.ts` |
| A16 | Inconsistencia | MEDIA | plan → `usb_copy_last` | Una copia en USB no se contiene a sí misma: en PC nueva diría «Nunca» | Esa copia cuenta · `restore-service.test.ts` |
| A17 | Ambigüedad | MEDIA | T020, T035 | No se dice cómo corre el proceso hijo | Ejecuta la misma publicación que la app · `restore-crash.test.ts` |
| A18 | Inconsistencia | BAJA | 002 CA12, CA13 | Cambios a la 002 sin declarar | Declararlos en la spec |
| A19 | Inconsistencia | BAJA | CA3; plan → Archivos | El cuarto tipo no está en CA3 | Reflejarlo · `backup.test.ts` |
| A20 | Ambigüedad | BAJA | plan → «Restaurar»; CA10 | En PC nueva el respaldo previo no sirve | No se crea · `restore-service.test.ts` |
| A21 | Redacción | BAJA | T090, T091, T092 | Sin «hecho cuando» y T092 sin dependencias | Añadirlos · validador |

## Decisiones pendientes del usuario
- Ninguna. A6: el usuario decidió el 2026-12-23 conservar la bitácora completa al restaurar.
