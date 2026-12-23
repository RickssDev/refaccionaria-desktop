---
spec: 003-catalogo-compatibilidades
verdict: approved
round: 3
date: 2026-12-23
base: 7ad1d62
head: 55c0a3a
human_signoff: RickssDev 2026-12-23
---

# Review · 003 Catálogo y compatibilidades

## Resumen
El bloqueante, los importantes y los menores que se iban a corregir están resueltos en las dos rondas
anteriores. Quedan 9 menores aceptados por el usuario. Sin hallazgos nuevos.
Conteo abierto: bloqueante 0 · importante 0 · menor 9 (aceptados)

Rondas anteriores: [1](history/review.r1.md) (tres revisores independientes sobre toda la spec) y
[2](history/review.r2.md) (uno, sobre las correcciones). Esta revisa solo `279c0de..55c0a3a`, 4 archivos de
pruebas y 2 pantallas, sin subagentes, como indica el flujo para un diff pequeño: la hizo la misma sesión que corrigió.

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` · `pnpm lint` · `pnpm typecheck` | ✅ 608/608, sin errores |
| `pnpm build` y empaquetado | ✅ |
| e2e, dos pasadas con la app empaquetada | ✅ 73/73 y 73/73, sin omitidos. La primera se cortó por falta de memoria en la PC con 53 en verde y se completó por archivos |
| `evaluate.mjs` | ✅ catálogo por moto en esta ronda; alta, ficha y motos y categorías en la 2 |
| `aidd.py validate docs/specs/003-catalogo-compatibilidades` | ✅ |

## Criterios de aceptación
| CA | Estado | Nota |
|---|---|---|
| CA1, CA6, CA7, CA12 | ✅ | Sin cambios desde la ronda 1 |
| CA2 | ✅ | R9, R13 y R28 corregidos |
| CA3 | ✅ | R2, R4, R8 y R27 corregidos |
| CA4 | ✅ | R7 y R30 corregidos |
| CA5 | ✅ | R3 corregido; texto aclarado (R25); R21 aceptado |
| CA8 | ✅ | R3 y R12 corregidos |
| CA9, CA10 | ✅ | R11 y R29 corregidos; R22 y R23 aceptados |
| CA11 | ✅ | R4 corregido |
| CA13 | ✅ | R5 corregido; R24 aceptado |
| CA14 | ✅ | R1 y R10 corregidos |

## Conformidad con el plan
- Cambios fuera del plan: `catalog-text.ts` y `design-preview/main.tsx`, con tarea (T070, T075)
- Partes del plan sin implementar: ninguna

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P15 | ✅ | `products-service.test.ts`: un caso por cada campo editable, con antes → después |
| P21 | ✅ | Región de lista vacía siempre montada; e2e sin ratón y con axe |
| Resto | ✅ | Sin cambios desde la ronda 1 |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks, semgrep, osv-scanner | `en-ci`: no están en esta PC; las correcciones se confirman al hacer push |
| `pnpm audit` | crít: 0 · alta: 0 · moderada: 3 · baja: 1 (de desarrollo); sin dependencias nuevas |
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
| A09:2025 Registro | ✅ | Cada campo editado con antes → después (R1 corregido); TM4 |
| A10:2025 Condiciones excepcionales | ✅ | Al renderer solo llega el código del error, `registry.ts:80-83` |

## Observabilidad
- Eventos de auditoría de la spec emitidos y probados: sí, con antes → después; los de versiones anteriores se leen igual
- Datos sensibles en logs del código tocado: ninguno; el log solo lleva nombres de campo (`privacy.test.ts`)
- `operation_id` presente en los logs nuevos: sí

## Hallazgos
| ID | Severidad | Hallazgo | Estado |
|---|---|---|---|
| R1 | bloqueante | Edición sin antes → después (P15) | corregido: T066, T067 |
| R2 | importante | Clic en la lista de motos | corregido: T071, T073 |
| R3 | importante | Moto sin confirmar perdida | corregido: T072, T075 |
| R4 | importante | Texto de lista vacía falso | corregido: T069, T070 |
| R5 | importante | Error al volver con más de 100 caracteres | corregido: T071, T074 |
| R6 | importante | Región de avisos sin montar | corregido: T071, T073 |
| R7–R10 | importante | Pruebas que no comprobaban lo que decían | corregido: T066, T068, T071 |
| R11–R13, R17–R19 | menor | Avisos, foco y lector de pantalla | corregido: T071–T075, T078 |
| R25 | menor | Códigos «1/2» y «12» | decidido: se quedan como están; texto aclarado en T076 |
| R27 | importante | Filtro de una categoría eliminada | corregido: T077, T078 |
| R28–R30 | menor | `Enter` tras filtrar, avisos de las listas y marca sin probar | corregido: T077, T078 |
| R14–R16, R20–R24, R26 | menor | ver ronda 1 | aceptados |

## Preparación para release
- Rollback factible: sí. Sin migraciones: de la versión con estas correcciones se vuelve a 0.4.0 reinstalándola
- Migraciones compatibles con la versión anterior: no hay. 0.4.0 lee los eventos nuevos y muestra solo los nombres de los campos
- Docs actualizadas (architecture, deployment): `observability.md` al día; las demás no cambian

## Tareas añadidas
- Ronda 1: T066–T076 · Ronda 2: T077, T078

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
