---
spec: 002-usuarios-sesion
verdict: changes_requested
round: 2
date: 2026-12-16
base: db4ca0e
head: 46b427a
human_signoff: pending
---

# Review · 002 Usuarios y sesión

## Resumen
Cambios pedidos. Los hallazgos R1–R7 de la ronda 1 están corregidos y no hay bloqueantes. La
corrección de R4 dejó un efecto nuevo: si todos los perfiles quedan en espera, al terminar la
espera el foco no vuelve al perfil (R32). El usuario decidió corregirlo antes de liberar. Los tres
menores nuevos y la deuda de la Bitácora aceptada durante `/implement` (R36) quedan como deuda.
Conteo: bloqueante 0 · importante 1 · menor 4

Ronda `--rerun` sobre `db4ca0e..46b427a` (diff de código de 38 KB, 14 archivos). Revisó un único
subagente de contexto limpio con los encargos A, C+D y S; la ronda anterior está en
[history/review.r1.md](../history/review.r1.md).

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` | ✅ 252/252 en dos corridas; en una tercera corrida, con la máquina cargada por el revisor, 3 tests del main agotaron los 5 s (R35). Aislados: 35/35 |
| `pnpm lint` | ✅ 0 errores |
| `pnpm typecheck` | ✅ |
| `pnpm build` | ✅ |
| `pnpm test:e2e` | ✅ 33/33 en dos pasadas (incluye los 4 nuevos y los del paquete) |
| `python .ai/bin/aidd.py validate docs/specs/002-usuarios-sesion` | ✅ 0 errores |

## Criterios de aceptación
| CA | Test | Estado | Nota |
|---|---|---|---|
| CA1, CA2, CA4–CA11, CA14 | sin cambios desde la ronda 1 | ✅ | |
| CA3 | `auth-service.test.ts` («más de cinco fallos a la vez…», «un acierto en vuelo…»), `e2e/auth.e2e.ts` (R4) | ✅ | Foco con todos en espera (R32) |
| CA12 | `e2e/users.e2e.ts` (R5, R6), `e2e/auth.e2e.ts` (R4) | ⚠ | R32 |
| CA13 | `users-service.test.ts` («intentos rechazados (CA13, R1)»), `e2e/users.e2e.ts` (R3) | ✅ | |

## Seguimiento de la ronda 1
| ID | Estado | Evidencia |
|---|---|---|
| R1 | corregido | `users-service.ts:89-99` `reject()`; llamado en `:131, :137, :154, :165-166, :180, :192-195, :209`. Los rechazos dentro de la transacción se confirman (regresan sin lanzar). Test `users-service.test.ts:248-302` con `toEqual` sobre eventos y logs |
| R2 | corregido | `auth-service.ts:181-197, 205-231`: relectura dentro de cada transacción. Tests `auth-service.test.ts:158-182`; control comprobado rompiendo cada relectura |
| R3 | corregido | Guarda `busyRef` + `try/finally` + `disabled` en las 4 pantallas; e2e `users.e2e.ts:76-114` |
| R4 | corregido con efecto nuevo (→ R32) | Sin `key` (`app-shell.tsx:58`); `login-screen.tsx:37-48`; e2e `auth.e2e.ts` con reloj falso |
| R5 | corregido | `users-screen.tsx:35-36`, `audit-screen.tsx`; e2e `users.e2e.ts:116-128` |
| R6 | corregido | `users-screen.tsx:37, 58, 63`; e2e con clics `users.e2e.ts:130-137` |
| R7 | corregido | `.gitleaksignore` (4 huellas exactas); gitleaks 8.30.1: «no leaks found» |

## Conformidad con el plan
- Cambios fuera del plan: ninguno (`scope.md`: 0 archivos sin tarea, 0 tareas sin diff).
- Partes del plan sin implementar: ninguna.

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P2 Tests primero | ✅ | Cada par T063–T073 falló antes del cambio (notas en `tasks.md`) |
| P15 Auditoría solo anexada | ✅ | R1 corregido |
| P21 Teclado y atajos visibles | ⚠ | R32: con todos en espera el foco cae en `body` al terminar la espera |
| Resto | ✅ | Sin cambios respecto a la ronda 1 |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks 8.30.1 | ✅ 0 hallazgos (91 commits) |
| semgrep, pnpm audit, osv-scanner | ✅ sin cambios en dependencias ni lockfile desde la ronda 1 (`deps.stat` vacío) |

| Tema OWASP (2025) | Resultado | Evidencia |
|---|---|---|
| A06 Diseño inseguro / A07 Autenticación | ✅ | TM1 y TM11 con intentos simultáneos (R2) |
| A09 Registro y alertas | ✅ | Rechazos de Usuarios auditados y en el log sin nombres (R1) |
| Resto | ✅ | Sin cambios desde la ronda 1 |

## Observabilidad
- Eventos de auditoría de la spec emitidos y probados: sí, también los rechazos de Usuarios
  (`users-service.test.ts` «intentos rechazados»).
- Datos sensibles en logs del código tocado: ninguno; el test comprueba que los logs de rechazo no
  llevan nombres.
- `operation_id` en los logs nuevos (`<acción>.rejected`, `auth.login.locked`): sí.

## Hallazgos
| ID | Severidad | Archivo:línea | Hallazgo | Sugerencia |
|---|---|---|---|---|
| R32 | importante | `src/renderer/auth/login-screen.tsx:38-47, 64-66` | Si todos los perfiles quedan en espera (p. ej. un solo administrador), el elegido es un radio deshabilitado y `focus()` no surte efecto: el foco cae en `body`. Al terminar la espera, el elegido vuelve disponible pero no entra en el `if` de la sincronización y nadie le devuelve el foco. Antes de R4 el remontaje sí lo enfocaba. Ningún test lo cubre | Devolver el foco al radio cuando el elegido pasa de en espera a disponible (T074, T075) |
| R33 | menor | `src/renderer/auth/login-screen.tsx:26-30, 52` | `now` solo avanza mientras hay espera; al llegar una lista con una espera nueva tras mucho rato abierta, la cuenta atrás sale inflada durante ≤ 1 s. Sin efecto de seguridad | Refrescar `now` al recibir la lista |
| R34 | menor | `my-password-screen.tsx:24-34`; `new-password-screen.tsx:34-44`; `user-dialog.tsx:28-38, 90-100` | La guarda de doble envío está copiada cuatro veces | Hook `useSubmitGuard` |
| R35 | menor | `src/main/db/migrator.test.ts`, `src/main/ipc/access.test.ts`, `src/main/users/users-service.test.ts` | Con la máquina cargada, 3 tests agotaron el límite de 5 s en 1 de 3 corridas («si el respaldo no se puede crear…», «cada canal deja pasar…», «no supera 3 perfiles…»); pasan aislados y en las otras corridas. Riesgo de fallos intermitentes en CI | Subir el límite de esos archivos, como se hizo con `privacy.test.ts` |
| R36 | menor | `src/renderer/audit/audit-screen.tsx:17-37` | Tras R1, la Bitácora rotula un cambio de rol, desactivación, reactivación o restablecimiento rechazado igual que uno hecho y sin el motivo; el alta rechazada por nombre repetido sale como «Alta de perfil rechazada (límite)» | Rótulos «… rechazado» con el motivo en español |

## Preparación para release
- Rollback factible: sí, sin cambios desde la ronda 1 (sin migraciones nuevas).
- Migraciones: sin cambios.
- Docs actualizadas: `docs/observability.md` documenta los logs `<acción>.rejected`.
- SCA: sin vulnerabilidades críticas ni altas.

## Tareas añadidas
- T074, T075 ← R32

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
