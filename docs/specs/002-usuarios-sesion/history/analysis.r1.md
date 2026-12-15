---
result: fail
round: 1
mode: full
constitution_version: 1.0.0
date: 2026-12-14
spec_sha: 9903b88cfeeb
plan_sha: 270815b51f3a
tasks_sha: 05deb62d2372
---

# Análisis · 002 Usuarios y sesión

## Resumen
Falla por una violación de P5: el plan cambia el router del cliente que fija `architecture.md` sin
ADR. También hay cinco altas: dependencias entre tareas de UI que no cuadran, el log de accesos
(OB1.a) sin test, la herramienta de soporte sin test y la contraseña temporal legible en el
archivo de soporte. Las cuatro decisiones pendientes las tomó el usuario (ver abajo).
Conteo: CRÍTICA 1 · ALTA 5 · MEDIA 9 · BAJA 5

## Cobertura
| Métrica | Valor |
|---|---|
| Criterios con tarea de test e implementación | 14 / 14 (CA5 y CA7 con huecos parciales: A9; CA11: A5) |
| Amenazas con control y test | 11 / 11 (falta una amenaza: A6; TM4 solo con unidad: A13) |
| Principios de la constitución evaluados | 22 / 22 (P5 violado: A1) |

## Seguimiento de rondas anteriores
Primera ronda.

## Hallazgos nuevos
| ID | Categoría | Severidad | Ubicación | Hallazgo | Corrección |
|---|---|---|---|---|---|
| A1 | Constitución (P5) | CRÍTICA | plan → Decisiones «Navegación sin router», Impacto en arquitectura; `architecture.md` → Frontend → Routing; T090 | El plan cambia el router del cliente por una máquina de estados, lo que contradice `architecture.md`, y no hay ADR | Debe existir un ADR que registre la decisión, y T090 debe actualizar Frontend → Routing (comprobación: `/review` no encuentra contradicción entre plan y arquitectura) — `/plan 002 --fix A1` + `/tasks 002 --fix A1` |
| A2 | Inconsistencia | ALTA | T056 | Su «hecho cuando» exige T027 completo, que necesita Entrada (T057) y Usuarios (T059), pero T056 no depende de ellas | Ningún «hecho cuando» exige un caso que necesite tareas fuera de su `depende:`; T027 completo se exige en una tarea que dependa de T056, T057 y T059 — `/tasks --fix` |
| A3 | Inconsistencia | ALTA | T057–T061 | Los e2e que cierran cada pantalla necesitan otras pantallas (entrar, crear empleado, restablecer) que no están en `depende:` | Igual que A2, en cada tarea de UI — `/tasks --fix` |
| A4 | Cobertura de riesgos (OB1.a) | ALTA | spec → Cobertura de riesgos OB1.a; plan → Observabilidad; T016, T017, T019 | Ningún test comprueba que se emitan los logs `auth.*`, `user.*` y `access.denied` | Cada operación de CA13 deja su evento de log sin nombre (test: `auth-service.test.ts`, `users-service.test.ts`, `registry.test.ts` con un logger de prueba) — `/plan --fix` + `/tasks --fix` |
| A5 | Constitución (P2) | ALTA | T043; plan → Trazabilidad CA11 | Nada prueba automáticamente que `sign-reset.mjs` produce archivos que `support-reset.ts` acepta | Un archivo firmado por `sign-reset.mjs` con claves de prueba se acepta y uno alterado se rechaza (test en `support-reset.test.ts`, escrito antes de T043) — `/plan --fix` + `/tasks --fix` |
| A6 | Seguridad | ALTA | ADR 0007 §4; plan → TM8; T043/T044 | El archivo de soporte lleva la contraseña temporal legible y viaja por USB; ninguna amenaza lo cubre | **Decisión del usuario (2026-12-14): el archivo lleva solo la huella de la contraseña temporal; soporte la dice de palabra.** Amenaza nueva de divulgación con su test: el archivo y la base no contienen la contraseña temporal — ADR 0007 + `/plan --fix` + `/tasks --fix` |
| A7 | Inconsistencia | MEDIA | plan → Contratos (`self`), Decisiones; spec CA7 | La regla `self` del plan no está en la spec | **Decisión del usuario (2026-12-14): se mantiene.** Registrarla en Decisiones de la spec — `/specify --edit 002` |
| A8 | Inconsistencia | MEDIA | spec CA11, Seguridad (abuso), Decisiones RS2 | La spec dice «acceso a la cuenta de Windows»; el plan, archivo firmado por soporte (decisión del usuario del 2026-12-14) | CA11 y Decisiones reflejan el archivo firmado — `/specify --edit 002` |
| A9 | Cobertura | MEDIA | spec CA5, CA7; T016, T025 | Ningún test comprueba que la Entrada muestre al perfil creado o reactivado y oculte al desactivado | `getState` lista solo activos (test: `auth-service.test.ts`); tras crear o desactivar, la Entrada lo muestra u oculta (test: `users.e2e.ts`) — `/tasks --fix` |
| A10 | Ambigüedad | MEDIA | spec CA3; T016 | No se define qué reinicia la cuenta de fallos | **Decisión del usuario (2026-12-14): un acierto o el fin de la espera ponen la cuenta en 0.** Escribirlo en la spec y probarlo en `auth-service.test.ts` — `/specify --edit` + `/tasks --fix` |
| A11 | Ambigüedad | MEDIA | spec CA14; plan → Riesgos | CA14 promete rechazar cualquier modificación «por fuera del programa», pero quien tiene el `.sqlite` puede quitar los triggers (RS1, fuera) | CA14 acota: la base rechaza modificar o borrar eventos; la protección frente a quien controla el archivo es RS1 — `/specify --edit` |
| A12 | Ambigüedad | MEDIA | spec → Decisiones «3 perfiles activos» (implícita) | Es una interpretación de la constitución, no una implícita | **Decisión del usuario (2026-12-14): 3 activos.** La fila pasa a fuente `usuario` — `/specify --edit` |
| A13 | Cobertura (TM4) | MEDIA | T019, T045 | El emisor confiable solo se prueba en unidad; el cableado real no tiene test | Una llamada desde otra `webContents` en la app real se rechaza y deja `ipc.untrusted-sender` (test e2e) — `/tasks --fix` |
| A14 | Dependencias | MEDIA | T090–T092 | T091 verifica a mano el soporte de punta a punta sin depender de lo que lo construye | T091 depende de T044, T045, T058 y T061 — `/tasks --fix` |
| A15 | Inconsistencia | MEDIA | T020, T042 | `audit:list` no tiene casos de validación ni archivo explícito; T042 solo exige la parte `users` | T020 nombra el archivo con los casos de `audit:list` (`limit ≤ 100`, `before`) y T042 lo exige — `/tasks --fix` |
| A16 | Cobertura | BAJA | spec CA1; T016, T024 | No se afirma que tras crear el admin quede la sesión abierta y se vea el marco | Aceptado → nota |
| A17 | Constitución (P2) | BAJA | T010, T028 | Son guardas que pasan sin implementación nueva | Aceptado → nota |
| A18 | Cobertura | BAJA | tasks → Cobertura CA10/CA11; T062 | T062 (docs) cuenta como implementación; `roadmap.md` no está en el plan | `/tasks --fix` (quitar T062 de esas columnas) + `/plan --fix` (añadir roadmap.md) |
| A19 | Cobertura de riesgos | BAJA | plan → Rollout (RD1.c) | El plan cita RD1.c y la spec no la clasifica | `/plan --fix`: dejar claro que RD1.c la ejecuta `/release` (T095) y no la declara esta spec |
| A20 | Cobertura | BAJA | T025 | No se pasa axe con el diálogo abierto | Aceptado → nota |

## Decisiones pendientes del usuario
Resueltas el 2026-12-14 (A6, A7, A10, A12); ver Hallazgos.

## Aceptados
Aceptados por el usuario el 2026-12-14:
- **A16** → nota de T016, T024: tras crear el admin hay sesión de admin y se ve el marco
- **A17** → nota de T010, T028: comprobados rompiendo lo que protegen
- **A20** → nota de T025: axe también con el diálogo de crear o restablecer abierto
