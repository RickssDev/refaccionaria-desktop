---
spec: 002-usuarios-sesion
verdict: approved
round: 3
date: 2026-12-16
base: 46b427a
head: 5ca17e8
human_signoff: pending
---

# Review · 002 Usuarios y sesión

## Resumen
Aprobada. R32, el único hallazgo abierto de la ronda 2, está corregido con su test, y el diff no
introduce hallazgos nuevos. La deuda aceptada (R8–R24, R26–R31, R33–R36) pasa al roadmap en
`/release`. Falta la revisión humana que exige la definición de terminado de la constitución.
Conteo: bloqueante 0 · importante 0 · menor 0 (nuevos)

Ronda `--rerun` sobre `46b427a..5ca17e8` (diff de código de 3,6 KB, 2 archivos). La revisé yo,
sin subagentes, releyendo los archivos desde cero. Rondas anteriores:
[history/review.r1.md](history/review.r1.md), [history/review.r2.md](history/review.r2.md).

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` | ✅ 252/252 |
| `pnpm lint` | ✅ 0 errores |
| `pnpm typecheck` | ✅ |
| `pnpm build` | ✅ |
| `pnpm test:e2e` | ✅ 34/34; el caso nuevo de R32, dos pasadas en verde |
| `python .ai/bin/aidd.py validate docs/specs/002-usuarios-sesion` | ✅ 0 errores |

## Criterios de aceptación
| CA | Test | Estado | Nota |
|---|---|---|---|
| CA1–CA14 | ver la ronda 2 | ✅ | |
| CA3, CA12 | `e2e/auth.e2e.ts` («con todos los perfiles en espera…») | ✅ | R32 corregido |

## Seguimiento de la ronda 2
| ID | Estado | Evidencia |
|---|---|---|
| R32 | corregido | `login-screen.tsx:48-50`: si el elegido estaba en espera en la lista anterior y en la nueva está disponible, vuelve a recibir el foco. Solo ocurre con todos en espera (si hay uno disponible, el elegido se mueve a él), así que no le quita el foco a nadie en el caso normal. El e2e falló antes del cambio, en la línea del foco (perfil ya habilitado, sin foco) |

## Conformidad con el plan
- Cambios fuera del plan: ninguno (`scope.md`: 0 archivos sin tarea).
- Partes del plan sin implementar: ninguna.

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P2 Tests primero | ✅ | T074 falló antes de T075 (nota en `tasks.md`) |
| P21 Teclado y atajos visibles | ✅ | R32 corregido; foco y `Tab` comprobados en el e2e |
| Resto | ✅ | Sin cambios respecto a la ronda 2 |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks 8.30.1 | ✅ 0 hallazgos en la ronda 2; este diff no añade secretos (solo contraseñas de test de patrón ya revisado) |
| semgrep, pnpm audit, osv-scanner | ✅ sin cambios en dependencias ni lockfile |

| Tema OWASP (2025) | Resultado | Evidencia |
|---|---|---|
| Todos | ✅ | Sin cambios de superficie: solo el foco del renderer y un e2e |

## Observabilidad
- Eventos de auditoría de la spec emitidos y probados: sí, sin cambios desde la ronda 2.
- Datos sensibles en logs del código tocado: ninguno; el diff no añade logs.
- `operation_id` en los logs nuevos: no hay logs nuevos.

## Hallazgos
| ID | Severidad | Archivo:línea | Hallazgo | Sugerencia |
|---|---|---|---|---|

Sin hallazgos nuevos.

## Preparación para release
- Rollback factible: sí. `0002` solo crea tablas y triggers; el migrador respalda antes de
  aplicarla y `deployment.md` describe la vuelta a 0.1.0.
- Migraciones compatibles con la versión anterior: solo *expand*.
- Feature flags: el plan no pide ninguno.
- Docs actualizadas: `architecture.md`, `deployment.md`, `observability.md`, `security.md` y
  roadmap. Los riesgos RS2, RS3 y OB1 los marca `/release`.
- SCA: sin vulnerabilidades críticas ni altas.

## Tareas añadidas
- Ninguna en esta ronda (ronda 2: T074, T075 ← R32).

## Aceptados sin tarea
Aceptados por el usuario el 2026-12-16 como deuda:
- **R33** → roadmap: cuenta atrás inflada un instante tras mucho rato con la Entrada abierta
- **R34** → roadmap: guarda de doble envío copiada cuatro veces
- **R35** → roadmap: tests del main al límite de 5 s con la máquina cargada
- **R36** → roadmap: rótulos de la Bitácora para los rechazos de Usuarios (aceptado el 2026-12-15, nota de T064)

Aceptados en la ronda 1, el 2026-12-15:
- **R8** → roadmap: el restablecimiento de soporte acepta un administrador desactivado
- **R9** → roadmap: e2e de CA8 con errores buscados en toda la página
- **R10** → roadmap: e2e de CA6 sin entrar con la contraseña restablecida
- **R11** → roadmap: e2e de CA9 sin comprobar que no hubo cambios
- **R12** → roadmap: sin límite de fallos de la contraseña actual en «Mi contraseña»
- **R13** → roadmap: el CLI de soporte muestra la contraseña; clave privada sin passphrase
- **R14** → roadmap: sin test del fallo de respaldo en el restablecimiento de soporte
- **R15** → roadmap: tope de memoria de scrypt con una huella manipulada
- **R16** → roadmap: longitud en zod (UTF-16) frente a las reglas (puntos de código)
- **R17** → roadmap: «Escribe tu nombre.» al crear el perfil de otra persona
- **R18** → roadmap: «Cargar más» sin guarda de carga
- **R19** → roadmap: límites, tamaños y etiquetas de rol repetidos
- **R20** → roadmap: `inTransaction` a `src/main/db/`
- **R21** → roadmap: código muerto (parámetro `enabled`, CSS de `option`, `void electronApp`)
- **R22** → roadmap: aserciones y nombres de tests mejorables
- **R23** → roadmap: paridad de `sign-reset.mjs` con el main
- **R24** → roadmap: un login con sesión abierta no registra la salida anterior
- **R26** → roadmap: `role="alert"` por campo además del del formulario
- **R27** → roadmap: pantalla de fallo con la alerta ya rellena
- **R28** → roadmap: título de «Contraseña nueva» frente a `design.md`
- **R29** → roadmap: estilo de botón deshabilitado
- **R30** → roadmap: radios de Rol bajo `--touch-min`
- **R31** → roadmap: `comboOf` sin Shift, Meta, `repeat` ni `isComposing`

R25 (espacios al final de línea) quedó corregido de paso en T068.
