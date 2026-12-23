---
spec: 003-catalogo-compatibilidades
verdict: changes_requested
round: 2
date: 2026-12-23
base: 7ad1d62
head: 279c0de
human_signoff: pending
---

# Review · 003 Catálogo y compatibilidades

## Resumen
Un revisor independiente comprobó las correcciones de la ronda 1 (`7f7b448..279c0de`, 51 KB): 16 de 17 están
resueltas, R13 a medias, y el arreglo de R4 dejó un texto falso nuevo (R27). Se corrigen los cuatro hallazgos.
Conteo abierto: bloqueante 0 · importante 1 · menor 12 (9 aceptados)

Ronda 1: [history/review.r1.md](../history/review.r1.md).

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` · `pnpm lint` · `pnpm typecheck` | ✅ 608/608, sin errores |
| e2e, dos pasadas con la app empaquetada | ✅ 71/71 y 71/71 |
| `evaluate.mjs` en las cuatro pantallas de la 003 y el catálogo de la 004 | ✅ |

## Hallazgos
| ID | Severidad | Archivo:línea | Hallazgo | Estado |
|---|---|---|---|---|
| R1–R12, R17–R19, R25 | ver ronda 1 | | | corregidos: T066–T076 |
| R13 | menor | `catalog-screen.tsx` | `Enter` va a la pieza elegida antes | parcial: solo al teclear; sigue en R28 |
| R14–R16, R20–R24, R26 | menor | ver ronda 1 | | aceptados |
| R27 | importante | `catalog-text.ts:21`, `catalog-screen.tsx:84` | Si se elimina la categoría puesta en el filtro, el filtro queda y dice «Aún no hay productos» habiéndolos. El filtro huérfano es anterior; el texto falso lo introdujo T070 | T077, T078 |
| R28 | menor | `catalog-screen.tsx:357` | Resto de R13: al cambiar moto, categoría o `F6`, `Enter` va a la pieza elegida antes | T077, T078 |
| R29 | menor | `lists-screen.tsx:68-97` | Si falla la relectura, se pisa el motivo de «en uso» y tras guardar invita a repetir | T077, T078 |
| R30 | menor | `access.e2e.ts:127` | La marca de la pieza no se comprueba en la ficha | T077 |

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
