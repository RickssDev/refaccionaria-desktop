---
spec: 007-sin-atajos
verdict: approved
round: 1
date: 2026-12-28
base: cd05c76
head: dc44a1a
human_signoff: RickssDev 2026-12-28
---

# Review · 007 Programa sin atajos de teclado

## Resumen
Cumple la spec. La revisión encontró dos defectos, ya corregidos con su prueba (T040 y T041). La hizo quien implementó,
releyendo el diff y volviendo a medir las pantallas, sin subagentes: no es una revisión independiente.
Conteo: bloqueante 0 · importante 0 abiertos (2 corregidos) · menor 0

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` | ✅ 847 / 847 |
| `pnpm test:e2e` | ✅ 94 / 94; los de T040 y T041, dos veces; la suite anterior, 92 / 92 dos veces |
| `pnpm lint`, `pnpm typecheck` | ✅ |
| `aidd.py validate` | ✅ 0 errores |

## Criterios de aceptación
| CA | Test | Estado | Nota |
|---|---|---|---|
| CA1 | `no-shortcuts.test.ts`, `no-shortcuts.e2e.ts` «entrar» y «trabajar» | ✅ | También los anuncios al lector de pantalla |
| CA2 | Los mismos: 27 combinaciones en cada pantalla | ✅ | |
| CA3 | «Agregar modelo», «no saca de ahí» y los e2e pasados a botones | ✅ | Los e2e conservan casos y comprobaciones |
| CA4 | «Agregar producto lleva siempre el color» | ✅ | Seis estados del catálogo |
| CA5 | «lo básico del teclado» | ✅ | Comprobado rompiendo el Enter del buscador |
| CA6 | «Guardar se ve completo», «acciones del pie» y 34 vistas a dos tamaños | ✅ | Tras R1 |

## Conformidad con el plan
- Cambios fuera del plan: `docs/security.md` (A2) y la vista de diseño (A3), con su nota.
- Partes del plan sin implementar: ninguna.

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P9, P10, P14 (guardas, validación, existencias) | ✅ | `src/main`, `src/preload` y `src/shared` sin cambios |
| P11, P12 (Electron endurecido, sin red) | ✅ | `security.e2e.ts` y `offline.e2e.ts` |
| P21 (accesibilidad, sin atajos) | ✅ | axe en los e2e; `no-shortcuts.test.ts` |
| P22 (solo tokens) | ✅ | stylelint |
| Resto | ➖ | El cambio no los toca |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks | ✅ sin hallazgos |
| semgrep, osv-scanner | No instalados en esta PC: corren en CI al subir la rama. **Obligatorio en verde antes de `/release`** |
| `pnpm audit` | ✅ 0 críticas, 0 altas, 3 moderadas, 1 baja |

| Tema OWASP | Resultado | Evidencia |
|---|---|---|
| Control de acceso | ✅ | `access.e2e.ts`: el empleado no ve acciones de administrador; el main no cambió |
| Resto | ➖ | Sin entradas, datos ni dependencias nuevas |

## Observabilidad
- Eventos de auditoría de la spec emitidos y probados: no añade ninguno; los existentes siguen probados.
- Datos sensibles en logs del código tocado: ninguno.
- `request_id` presente en los logs nuevos: no hay logs nuevos.

## Hallazgos
| ID | Severidad | Archivo:línea | Hallazgo | Sugerencia |
|---|---|---|---|---|
| R1 | importante (corregido) | `src/renderer/styles/base.css` `.more`, `.nota__foot` | Al quitar «↑ ↓ elegir», «Motos y categorías», «Ver inactivos» y «Restaurar desde un archivo» se pasaron a la izquierda | T040 |
| R2 | importante (corregido) | `src/renderer/catalog/catalog-screen.tsx` | `F2` a `F4` cancelaban el foco pendiente; con el ratón, la lista al llegar sacaba del campo elegido | T041 |

## Preparación para release
- Rollback factible: sí; sin migraciones, se instala la versión anterior encima (`docs/deployment.md`).
- Migraciones compatibles con la versión anterior: no hay.
- Docs actualizadas (architecture, deployment): sí.

## Tareas añadidas
- T040 ← R1
- T041 ← R2

## Aceptados sin tarea
Ninguno.
