---
spec: 005-respaldo-restauracion
verdict: changes_requested
round: 1
date: 2026-12-23
base: 1776ec1
head: 4dee0df
human_signoff: pending
---

# Review · 005 Respaldo y restauración

## Resumen
Los flujos principales cumplen la spec y todas las pruebas pasan, pero hay dos incumplimientos de la constitución (R1, R2) y casos límite reales por corregir antes de liberar. Revisaron cuatro subagentes que no participaron en la implementación; cada hallazgo se comprobó en el código. No se probó con un lector de pantalla ni con una USB real.
Conteo: bloqueante 2 · importante 12 · menor 15

## Verificación automática
| Comando | Resultado |
|---|---|
| `pnpm test` | ✅ 719/719 (línea base: 608/608) |
| `pnpm lint`, `pnpm typecheck`, build | ✅ |
| e2e, incluidos los empaquetados | ✅ 78/78 dos veces, sobre el mismo código (durante `/implement`, T061); no se repitieron aquí |
| `evaluate.mjs` (Respaldos, Restaurar, Catálogo, Usuarios) | ✅ durante `/implement`, T058 |
| `aidd.py validate` | ✅ sin errores |

## Criterios de aceptación
| CA | Test | Estado | Nota |
|---|---|---|---|
| CA1 | `backup-service.test.ts`, `backup.test.ts`, e2e | ⚠ | R1, R6 |
| CA2 | `backup-service.test.ts`, e2e | ✅ | |
| CA3 | `backup-service.test.ts`, `backup.test.ts`, e2e | ✅ | R17 |
| CA4 | `backup-service.test.ts`, `disk.test.ts`, e2e | ⚠ | R7, R18 |
| CA5 | `backup-service.test.ts`, `backup-file.test.ts` | ⚠ | R7, R15 |
| CA6 | `backup-service.test.ts`, e2e | ⚠ | R8, R12 |
| CA7 | `restore-service.test.ts`, e2e | ✅ | |
| CA8 | `restore-service.test.ts`, `restore-crash.test.ts`, `registry.test.ts` | ✅ | R13, R14 |
| CA9 | `restore-service.test.ts`, `backup-file.test.ts` | ✅ | |
| CA10 | `restore-service.test.ts`, `backups-channels.test.ts`, e2e | ✅ | R16 |
| CA11 | `access.test.ts`, `access.e2e.ts` | ✅ | |
| CA12 | `backup-file.test.ts`, `restore-service.test.ts` | ⚠ | R3, R4 |
| CA13 | e2e | ✅ | |
| CA14 | `audit-text.test.ts`, `privacy.test.ts` | ✅ | R11 |

## Conformidad con el plan
- Cambios fuera del plan: cinco archivos sin tarea, justificados con nota (`launch.ts`, `session.ts`, `test-support.ts`, `button.tsx`, `notice.tsx`).
- Partes del plan sin implementar: ninguna. T060–T062 son documentos y comprobaciones.
- La aserción cambiada en `migrator.test.ts` no debilita el test: sigue comparando `app_meta` completa y exacta.

## Constitution Check (sobre el código)
| Principio | Resultado | Evidencia |
|---|---|---|
| P1, P3, P4, P5 | ✅ | Spec y tareas; sin dependencias nuevas; sin secretos; ADR 0009 |
| P2 | ❌ | R1 |
| P6 | ➖ | T095, en `/release` |
| P7, P8, P9, P10, P11 | ✅ | Respaldo previo; esquemas 1 a 4; matriz de acceso; zod estricto; diálogos en el main |
| P12 | ⚠ | R5 |
| P13, P17 | ➖ | Sin importes ni cobros |
| P14, P15, P16, P18, P19 | ✅ | Existencias sin escritura directa; bitácora unida; `privacy.test.ts`; sin servicios; modelo de amenazas |
| P20 | ❌ | R2 |
| P21, P22 | ✅ | e2e sin ratón con axe; sin valores fuera de tokens |

## Seguridad
| Herramienta | Resultado |
|---|---|
| gitleaks, semgrep, osv-scanner | No instaladas en esta PC; deben pasar en el CI antes de liberar |
| `pnpm audit` | Críticas 0 · altas 0 · moderadas 3 · bajas 1 (previas, de desarrollo) |
| Contenedores | no aplica |

| Tema OWASP | Resultado | Evidencia |
|---|---|---|
| A01 Control de acceso | ✅ | `access.test.ts`; `setup:*` comprobado dos veces |
| A02 Configuración, A03 Componentes | ✅ | `REFACCIONARIA_TEST_DISK` solo sin empaquetar; rutas protegidas y lockfile sin cambios |
| A04 Criptografía | ✅ | Sin cifrar: riesgo aceptado (RS1.b) y advertido |
| A05 Inyección | ✅ | SQL parametrizado; `execFile` sin shell |
| A06 Diseño | ✅ | TM1–TM12 con control |
| A07 Autenticación | ✅ | Token ligado a la sesión; espera guardada |
| A08 Integridad | ❌ | R3 (TM4), R4 (TM8) |
| A09 Registro | ❌ | R4 |
| A10 Errores | ✅ | Límites y motivos sin detalles internos |

## Observabilidad
- Eventos de auditoría de la spec emitidos y probados: sí.
- Datos sensibles en logs del código tocado: ninguno.
- `operation_id` presente en los logs nuevos: sí, salvo el diario, que no nace de una llamada.

## Hallazgos
| ID | Severidad | Archivo:línea | Hallazgo | Sugerencia |
|---|---|---|---|---|
| R1 | bloqueante | `src/main/index.ts:55-90,144` | P2: sin test automático la espera al salir (tope de 30 s), la limpieza al abrir y salir, ni el reloj que hace el diario al cambiar el día | Extraer ese ciclo a un módulo con dependencias inyectadas y probarlo |
| R2 | bloqueante | `backup-file.ts:12`, `disk.ts:7`, `db/backup.ts:6` | P20: tres tipos del contrato redefinidos a mano | Importarlos de `@shared/schemas/backups` |
| R3 | importante | `backup-file.ts:64` | Al igualar espacios se pierde el fin de línea de los comentarios `--`: una línea comentada (una protección o una columna) pasa como estructura idéntica | Quitar comentarios de ambos lados antes de comparar, respetando cadenas |
| R4 | importante | `backup-file.ts:103`, `audit-log.ts:107` | Un evento importado con `detail` que no es JSON deja la Bitácora sin abrir de forma permanente | Validar los eventos al preparar y tolerar un detalle ilegible al listar |
| R5 | importante | `restore-service.ts:123` | Restaurar lee de una carpeta de red; copiar sí la rechaza (P12) | Rechazar con `disk.isNetwork` y motivo `network` |
| R6 | importante | `db/backup.ts:151` | Con el reloj atrasado y 30 diarios, el recién hecho se borra y se repite cada minuto, sin aviso | Nunca borrar el recién creado ni repetir en el mismo día |
| R7 | importante | `backups-screen.tsx:60-71` | Al cambiar de sección durante una copia se pierden el avance y el resultado, también si falló | Guardar el estado de la copia en el marco |
| R8 | importante | `backup-service.ts:156` | Una fecha de copia en el futuro apaga el recordatorio | Tratarla como vencida |
| R9 | importante | `backups-screen.tsx:177` | `fieldset disabled` quita el foco al copiar o abrir y no lo devuelve | No deshabilitar el control enfocado |
| R10 | importante | `backups-screen.tsx:135`, `setup-admin-screen.tsx:123` | Tras una restauración fallida, la alerta nace llena y puede no anunciarse | Montarla vacía y llenarla después |
| R11 | importante | `audit-text.test.ts:154` | La expresión acepta el código interno en inglés como si fuera el texto | Comparar el texto exacto por motivo |
| R12 | importante | `e2e/backups.e2e.ts:57,70,148` | «No hay aviso» se comprueba antes de que pueda aparecer; el caso «cancelar» pasa aunque el atajo no haga nada | Esperar la lista visible y comprobar que el selector se abrió |
| R13 | importante | `e2e/backups.e2e.ts:192` | La pausa de la Barra no se prueba de forma segura: la restauración puede terminar antes | Retener la restauración y comprobar `inert` y los atajos |
| R14 | importante | `restore-crash.test.ts:64` | Nada asegura que un corte caiga a media publicación | Cortar cuando el destino empieza a cambiar |
| R15 | menor | `backup-service.ts:174,192`, `restore-service.ts:237` | Con el disco de la PC lleno, la escritura del evento oculta el resultado real | Protegerla como en el diario |
| R16 | menor | `setup-admin-screen.tsx:86`, `backups.ts:55` | `restaurar.tmp` queda hasta cerrar el programa si se cancela en una PC nueva, se sale de la sección o se cierra la sesión | Descartarlo en esos casos |
| R17 | menor | `backups-screen.tsx:45` | «Respaldos» no se actualiza sola si queda abierta | Recargar cada minuto |
| R18 | menor | `e2e/backups.e2e.ts:131`, `tasks.md` T032 | El comentario del test y la nota dicen que se consulta el disco real, y no es cierto: con la misma letra no se lanza la consulta | Corregirlos y añadir un test con la consulta real |
| R19 | menor | `backup-file.ts:192`, `backup-service.ts:190` | Un error inesperado se pierde sin registrar su nombre | Registrar nombre y código, sin rutas |
| R20 | menor | `restore-screen.tsx:100` | Al quinto fallo enviado desde el botón se pierde el foco | Llevarlo a la contraseña |
| R21 | menor | `restore-screen.tsx:154` | «Se perderá…» no está asociado al campo ni al botón | `aria-describedby` |
| R22 | menor | `base.css:1270`, `setup-admin-screen.tsx:109` | Los botones deshabilitados no siguen `system.md` | Un solo estilo del sistema |
| R23 | menor | `backup-text.test.ts:85` | Expresiones que pasan aunque falte una frase | Comprobar las frases |
| R24 | menor | `passwords.ts:7` | En una PC nueva, la huella del archivo puede pedir mucha memoria (relacionado con 002/R15) | Limitar el costo al preparar |
| R25 | menor | `backup-file.ts:145` | Endurecer la lectura del archivo | `cell_size_check`, `mmap_size = 0` |
| R26 | menor | `restore-service.ts:188` | Columnas de la bitácora escritas a mano: una futura se perdería al unir | Test que las compare con el esquema |
| R27 | menor | `migrator.ts:63` | Se puede olvidar la carpeta de respaldos sin error de tipos | `string \| null` explícito |
| R28 | menor | `src/main/backups/` | Accesos a `app_meta` y nombre de la USB repetidos; código muerto en `restore-service.test.ts` | Unificar y quitar |
| R29 | menor | `src/main/index.ts:68` | Si se reabre el programa durante la espera al salir, parece que no abre | Relanzar al terminar |

## Preparación para release
- Rollback factible: sí; sin migración, basta reinstalar la 0.4.1.
- Migraciones compatibles con la versión anterior: no hay.
- Docs actualizadas (architecture, deployment): sí.
- Pendiente antes de entregar: CI (secretos y SAST) y una USB real en otro disco físico (T095).

## Tareas añadidas
Decisión del usuario (2026-12-23): corregir R1–R14 y los menores que se notan, más R18.
- T063, T064 ← R1, R29 · T065 ← R2 · T066, T067 ← R3, R4 · T066, T068 ← R5
- T069, T070 ← R6, R8, R15 · T069, T071 ← R15, R16 · T072 ← R11 · T073 ← R14 · T074 ← R18
- T075, T076 ← R7, R9, R12, R13, R16, R17 · T075, T077 ← R10, R20, R21 · T078 ← R22 · T079 ← verificación

## Aceptados sin tarea
Aceptados por el usuario el 2026-12-23:
- **R19** → roadmap: registrar el nombre de un error inesperado al abrir o copiar
- **R23** → roadmap: expresiones de `backup-text.test.ts` que no exigen todas las frases
- **R24** → roadmap: limitar el costo de la huella que trae un archivo en una PC nueva
- **R25** → roadmap: endurecer la lectura del archivo (`cell_size_check`, `mmap_size`)
- **R26** → roadmap: columnas de la bitácora escritas a mano al unirla
- **R27** → roadmap: carpeta de respaldos del migrador opcional sin aviso
- **R28** → roadmap: accesos a `app_meta` repetidos y código muerto en un test
