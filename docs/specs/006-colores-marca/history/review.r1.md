---
spec: 006-colores-marca
verdict: changes_requested
round: 1
date: 2026-12-28
base: 754f0b9
head: 95deadf
human_signoff: pending
---

# Review · 006 Colores de la marca

## Resumen
El código cumple los nueve criterios y no hay hallazgos de seguridad. El usuario decidió el 2026-12-28 corregir los trece hallazgos: uno de aspecto en contraste alto, uno al seleccionar texto, tres textos y ocho de pruebas.
Conteo: bloqueante 0 · importante 3 · menor 10

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` | ✅ 846/846. `privacy.test.ts` falla a veces por azar, desde antes de la 006: se corrige en su ficha |
| `pnpm lint` · `pnpm typecheck` · `pnpm build` | ✅ |
| `pnpm test:e2e` | ✅ 84/84 en las rondas 1 y 3; en la 2, un fallo aislado de velocidad (nota de T031) |
| `aidd.py validate` | ✅ 0 errores |

## Criterios de aceptación
| CA | Test | Estado | Nota |
|---|---|---|---|
| CA1 | `brand-palette.test.ts`, `design-tokens.test.ts` | ✅ | R4: selección de texto con el azul del sistema |
| CA2 | `brand.e2e.ts` | ⚠ | Cumple; R2: la prueba no detectaría un desborde |
| CA3 | `brand.e2e.ts` | ⚠ | Cumple; R3, R10 |
| CA4 | `brand.e2e.ts` | ✅ | R13 |
| CA5 | `brand.e2e.ts` | ⚠ | Cumple; R1 en contraste alto, R3 |
| CA6 | e2e anteriores sin cambios; medición de T003 y T030 | ✅ | 34 vistas a dos tamaños |
| CA7 | `app-icon.test.ts`, `brand-palette.test.ts` | ✅ | Instalador y barra de tareas: T095 |
| CA8 | `brand-palette.test.ts` | ✅ | Comparado también con la web |
| CA9 | `brand.e2e.ts` | ✅ | R11 |

## Conformidad con el plan
- Cambios fuera del plan: ninguno
- Partes del plan sin implementar: ninguna

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P1–P5 | ✅ | Spec aprobada, pruebas primero, sin dependencias, secretos ni cambio de arquitectura |
| P6–P10 | ➖ | Sin entrega, base, canales ni entradas nuevas |
| P11, P12 | ✅ | Solo cambia `backgroundColor`; máscaras `data:` permitidas por la CSP, sin red |
| P13–P17 | ➖ | No toca dinero, existencias, auditoría, logs ni tarjetas |
| P18, P19 | ✅ | Dibujo propio; sin dependencias nuevas |
| P20 | ➖ | El contrato no cambia |
| P21 | ⚠ | R1 |
| P22 | ✅ | Todo color sale de los tokens |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks | ✅ 0 hallazgos en `754f0b9..95deadf` |
| semgrep, osv-scanner | No instalados en esta PC: corren en CI al subir la rama. Pendientes antes de `/release` |
| `pnpm audit` | crít: 0 · alta: 0 · moderada: 3 · baja: 1 (anteriores a la spec) |
| contenedores | no aplica |

| Tema OWASP | Resultado | Evidencia |
|---|---|---|
| Configuración y CSP | ✅ | CSP y rutas protegidas sin cambios |
| Demás temas | ➖ | Solo cambia el aspecto |

## Observabilidad
- Eventos de auditoría de la spec emitidos y probados: no aplica
- Datos sensibles en logs del código tocado: ninguno
- `request_id` presente en los logs nuevos: sin logs nuevos

## Hallazgos
| ID | Severidad | Archivo:línea | Hallazgo | Sugerencia |
|---|---|---|---|---|
| R1 | importante | `base.css:157, 342` | En contraste alto de Windows los íconos nuevos quedan blancos sobre blanco (comprobado en Chromium) | `CanvasText` en `forced-colors`, con prueba |
| R2 | importante | `brand.e2e.ts:153` | La prueba de «una línea» no detecta que la barra se salga | Medir bordes y que nada se encime |
| R3 | importante | `brand.e2e.ts:80, 246` | No prueba que el ícono se vea: ni su tamaño ni que la CSP lo permita | Tamaño ≥ 16 px y sin `csp.blocked` |
| R4 | menor | `base.css` | La selección de texto usa el azul del sistema | `::selection` con los tokens |
| R5 | menor | `brand-palette.test.ts:67` | Falta el borde de «Ir a Respaldos» sobre el aviso (3.32:1, cumple) | Añadir el par |
| R6 | menor | `brand.e2e.ts` | «Mi contraseña» como pantalla actual sin prueba | Añadirla |
| R7 | menor | `base.css:810` | Comentario «2 px»; son 3 | Corregir |
| R8 | menor | `tokens.css:2` | Cita la versión 1.0.0 del sistema | Corregir |
| R9 | menor | `system.md:210` | Solo una de las dos fallas al iniciar lleva el «!» en su título | Describir las dos |
| R10 | menor | `brand.e2e.ts:83` | No distingue «×», «!» y palomita | Comparar el trazo |
| R11 | menor | `brand.e2e.ts:130` | El recorrido con `Tab` se corta si dos controles tienen el mismo texto | Marcar el elemento |
| R12 | menor | `brand.e2e.ts:226` | Esperas fijas | Esperar la transición |
| R13 | menor | `brand.e2e.ts:91` | La búsqueda de rojo no mira los diálogos ni `--sol-4` | Incluirlos |

## Preparación para release
- Rollback factible: sí, instalar la versión anterior encima; sin cambios de datos
- Migraciones compatibles con la versión anterior: no hay
- Docs actualizadas (architecture, deployment): sí (T090, T091)

## Tareas añadidas
- T040 ← R1, R2, R3, R4, R6, R10, R11, R12, R13
- T041 ← R5
- T042 ← R1, R4, R7
- T043 ← R8, R9

## Aceptados sin tarea
Ninguno.
