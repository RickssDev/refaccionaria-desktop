---
spec: 010-gastos-ganancias
status: approved   # delegado por el usuario 2026-12-30 («tu implemente bb, sigue»); se le explica al volver
constitution_version: 2.0.0
created: 2026-12-30
---

# Plan · 010 Gastos y ganancias

> La constitución sigue en `draft`: este Constitution Check se hizo contra la versión 2.0.0 sin aprobar.

## Enfoque técnico
La migración `0007` añade **una tabla de apuntes, solo anexada**: anotar, corregir y quitar insertan una versión más, y la
última es la que cuenta. Así no se puede cambiar un gasto sin rastro ni escribiendo en la base. Gastos y otros ingresos
comparten tabla, servicio y pantalla. Las cuentas de un periodo no se guardan: se suman al pedirlas, desde ventas,
devoluciones, movimientos y apuntes. El costo de lo vendido ya está en cada renglón de venta; merma y uso empiezan a
guardar el suyo. Pantallas según `c3`, sin dependencias nuevas.

## Constitution Check
| Principio | Resultado | Justificación / ajuste | Cómo se verifica |
|---|---|---|---|
| P1 Ninguna implementación sin spec aprobada | ✅ | Spec 010 y `design.md` aprobados | manual: `aidd.py drift` en `/review` |
| P2 Test primero | ✅ | Cada tarea de comportamiento empieza por su test, también los e2e | manual: orden de tareas en `/implement` |
| P3 Dependencias verificadas y registradas | ✅ | Ninguna nueva | test: `test/repo/dependencies.test.ts` |
| P4 Secretos fuera del repositorio | ✅ | No maneja secretos | test: `gitleaks` en `/implement` y CI |
| P5 Arquitectura con ADR | ✅ | Módulo nuevo `ledger` con la forma de los que ya hay (reglas, servicio, consultas, canal): no cambia la arquitectura. Sin ADR nuevo | manual: `/analyze` y `/review` |
| P6 Entrega solo con aprobación humana | ➖ | Lo aplica `/release` | — |
| P7 Respaldo antes de cambiar la base | ✅ | `0007` pasa por el migrador, que respalda antes | test: `migrations.test.ts` (respaldo del esquema anterior) |
| P8 Migraciones versionadas y compatibles | ✅ | `0007-cuentas.sql` solo crea; las anteriores no se tocan | test: `migrations.test.ts` (base vacía y todas las versiones) |
| P9 Autorización en el proceso main, por rol | ✅ | Permiso nuevo `ledger.manage`, solo administrador | test: `access.test.ts` · e2e: `access.e2e.ts` |
| P10 Entrada validada, consultas parametrizadas | ✅ | Esquema zod estricto; SQL fijo con parámetros | lint: regla de SQL · test: `ledger-channels.test.ts` |
| P11 Electron endurecido | ✅ | Cuatro funciones nuevas en la lista cerrada del preload | e2e: `security.e2e.ts` |
| P12 100 % offline | ✅ | Nada usa red | e2e: `offline.e2e.ts` |
| P13 Dinero en centavos enteros | ✅ | Las sumas son de enteros; el costo por cantidad redondea igual que `lineAmount` | test: `ledger-queries.test.ts` (compara con `lineAmount`) · lint: `toFixed` y `parseFloat` |
| P14 Existencias solo por movimientos | ✅ | No cambia ninguna existencia; merma y uso solo ganan su costo | test: `stock-service.test.ts` · `test/repo/stock-writes.test.ts` |
| P15 Auditoría de lo que mueve dinero o inventario | ✅ | Seis eventos `expense.*` e `income.*` en la misma transacción | test: `ledger-service.test.ts` |
| P16 Logs locales sin datos sensibles | ✅ | Ids y tipo; nunca importes, conceptos ni motivos | test: `privacy.test.ts` |
| P17 Sin datos de tarjeta | ✅ | Un concepto o motivo con 13 cifras seguidas o más, aun con espacios o guiones, se rechaza | test: `ledger-rules.test.ts` · `privacy.test.ts` |
| P18 Costo cero | ✅ | Sin licencias ni servicios | manual: `/review` |
| P19 Vulnerabilidades y modelo de amenazas | ✅ | Modelo abajo. Sin dependencias nuevas; `pnpm audit` se repite en T061 | test: SCA en CI |
| P20 Contrato entre renderer y main | ✅ | Canales, tipos y esquemas solo en `src/shared` | test: `pnpm typecheck` · e2e: `security.e2e.ts` |
| P21 Accesibilidad y teclado | ✅ | Anotar solo con teclado, corregir y quitar solo con ratón, sin teclas escritas | e2e: `ledger.e2e.ts` con axe · `no-shortcuts.e2e.ts` |
| P22 La interfaz usa solo el sistema de diseño | ✅ | La primera tarea aplica los cambios de `design.md` | lint: stylelint · test: `design-tokens.test.ts` · `evaluate.mjs` |

## Cambios por módulo
| Módulo | Cambio | Riesgo |
|---|---|---|
| `docs/design/system.md`, `docs/design/system.html`, `src/renderer/styles/tokens.css` | Versión 2.4.0 | bajo |
| `migrations/0007-cuentas.sql` (nuevo) | Apuntes, triggers e índice de merma y uso | alto: hay bases con datos |
| `src/shared/domain/ledger-rules.ts` (nuevo), `src/shared/domain/returns-rules.ts` | Tipos, periodo, validación y resta final; exporta `cardProblem` | medio |
| `src/shared/schemas/ledger.ts` (nuevo), `src/shared/ipc/channels.ts`, `src/shared/access/policy.ts`, `src/preload/index.ts` | Contrato, permiso y API | medio |
| `src/main/ledger/ledger-service.ts` (nuevo) | Anotar, corregir y quitar | alto |
| `src/main/ledger/ledger-queries.ts` (nuevo) | Cuentas, lista y piezas sin costo | alto |
| `src/main/stock/stock-service.ts`, `src/main/stock/stock-queries.ts` | Costo en merma y uso; el historial se ve igual | medio |
| `src/main/catalog/catalog-context.ts`, `src/main/audit/audit-log.ts`, `src/main/ipc/channels/ledger.ts` (nuevo), `src/main/bootstrap.ts` | Eventos, canales y cableado | medio |
| `src/renderer/ledger/ledger-screen.tsx`, `src/renderer/ledger/entry-form.tsx`, `src/renderer/ledger/entry-row.tsx`, `src/renderer/ledger/bill.tsx`, `src/renderer/ledger/remove-dialog.tsx` (nuevos) | Pantallas | medio |
| `src/renderer/components/app-bar.tsx`, `src/renderer/app/app-shell.tsx` | Sección «Cuentas» y barra desde 1024 px | medio: la ven todas las pantallas |
| `src/renderer/audit/audit-text.ts`, `src/renderer/backups/restore-screen.tsx` | Textos | bajo |
| `src/renderer/styles/base.css`, `src/renderer/design-preview/main.tsx` | Estilos y vistas | bajo |
| Pruebas: `e2e/ledger.e2e.ts` (nuevo), `e2e/access.e2e.ts`, `e2e/security.e2e.ts`, `e2e/offline.e2e.ts`, `e2e/backups.e2e.ts`, `test/fixtures/schema-6.sqlite` (nuevo) | Flujos nuevos | medio |
| `docs/architecture.md`, `docs/security.md`, `docs/observability.md`, `docs/deployment.md`, `docs/roadmap.md` | Ver Impacto en arquitectura | bajo |

## Contratos y datos

### Migración `0007-cuentas.sql` (expand)
```sql
CREATE TABLE ledger_entries (
  seq INTEGER PRIMARY KEY CHECK (seq > 0),
  id TEXT NOT NULL UNIQUE,                 -- de esta versión; lo genera la pantalla: guardar dos veces no duplica
  entry_id TEXT NOT NULL,                  -- el apunte: el id de su primera versión
  version INTEGER NOT NULL CHECK (version BETWEEN 1 AND 9999),
  action TEXT NOT NULL CHECK (action IN ('alta', 'correccion', 'baja')),
  kind TEXT NOT NULL,                      -- 'gasto' o 'ingreso', con sus tipos
  category TEXT NOT NULL,
  happened_on TEXT NOT NULL,               -- AAAA-MM-DD: el día, sin hora
  concept TEXT NOT NULL, amount_cents INTEGER NOT NULL, method TEXT NOT NULL, reason TEXT,
  actor_user_id TEXT NOT NULL REFERENCES users(id), actor_name TEXT NOT NULL, occurred_at INTEGER NOT NULL,
  UNIQUE (entry_id, version)               -- + CHECK de cada límite y de tipo según kind
) STRICT;                                  -- + índice (happened_on)
CREATE INDEX stock_movements_loss ON stock_movements (occurred_at) WHERE kind IN ('merma', 'uso');
```
| Trigger | Qué garantiza |
|---|---|
| al actualizar o borrar | se rechaza: solo anexado |
| antes de insertar | `id`, `seq` y versión no existen (cierra `INSERT OR REPLACE`); una versión nueva sigue a la anterior, no cambia de gasto a ingreso ni sigue a una baja; una baja conserva los datos y lleva motivo |

### Reglas de datos
- **Apunte vigente:** su versión más alta. Si es una baja, no suma y se ve «Quitado».
- **Fecha:** un día de calendario, del 2000 a hoy según la PC. Los periodos comparan días; ventas, devoluciones y movimientos, de medianoche a medianoche local, igual que «Ventas».
- **Periodo:** hoy · semana de lunes a domingo · mes del 1 al último · entre dos fechas incluidas.
- **Costo de un renglón:** cantidad por costo, medio centavo hacia arriba. Lo devuelto por partes va por acumulado, como el dinero en la 009: las partes suman el costo del renglón.
- **Costo de lo vendido** = lo vendido en el periodo − el costo de todo lo que volvió en el periodo. **Piezas perdidas** = costo de lo que volvió dañado + merma + uso, cada uno el día en que pasó.
- **Quedó** = cobrado + otros ingresos − regresado − costo de lo vendido − piezas perdidas − gastos.
- **Sin costo:** por pieza, lo vendido, mermado o usado sin costo menos lo que volvió bueno sin costo en el periodo; solo si queda más que cero. Se cuentan piezas distintas y se enseñan las primeras 100.
- **Merma y uso:** guardan el costo que tenga la pieza al salir. Una entrada, un conteo y un ajuste siguen igual. Los de antes quedan sin costo.
- **Lista:** por fecha y, en el mismo día, por la última versión guardada; páginas de 50. Los quitados siguen en su fecha.
- **Repetido:** el mismo `id` con lo mismo responde `ok` sin guardar otra; con algo distinto, `already-saved`. Corregir sin cambiar nada responde `ok` y no guarda versión ni evento.
- **Dos pantallas o un dato viejo:** corregir y quitar mandan la versión que se vio; si ya no es la última, `changed`.

### Canales IPC (permiso `ledger.manage`)
| Canal | Entrada | Salida (`data`) |
|---|---|---|
| `ledger:get` | `{period: 'hoy' \| 'semana' \| 'mes'}` o `{from, to}` | `ok {from, to, totals, categories, missing, entries, next}` · `invalid {fields}` |
| `ledger:list` | `{from, to, before}` | `{entries, next}` |
| `ledger:save` | `{id, entry: {kind, category, date, concept, amount, method}, replaces?: {entryId, version}}` | `ok {date}` · `invalid {fields}` · `changed` · `already-saved` |
| `ledger:remove` | `{id, entryId, version, reason}` | `ok` · `invalid {fields}` · `changed` · `already-saved` |

### Qué ve cada rol
| Pantalla / elemento | admin | empleado | Test |
|---|---|---|---|
| Sección «Cuentas» y sus cuatro canales | ✓ | — (no está en el DOM) | `access.test.ts` · e2e `access.e2e.ts` |

### Pantallas y estados (`design.md`, c3)
| Pantalla | Estados | Accesibilidad medible |
|---|---|---|
| Cuentas | cargando · con ganancia · con pérdida · vacía · sin costo · periodo al revés · «Ver más» · falla | lo que quedó con `aria-live="polite"`; periodo en `fieldset` |
| Anotar y corregir | vacía · con errores · guardando · falla · ya cambió | errores con `aria-describedby` y foco en el primero |
| Quitar | sin motivo · guardando · falla | diálogo modal; foco en el motivo y de vuelta al renglón |

Con algo escrito, salir pregunta «¿Descartar lo que escribiste?», con la guarda que ya existe. Al volver, «Cuentas»
conserva el periodo; si la fecha guardada queda fuera de él, el aviso lo dice.

## Estrategia de pruebas
- **Unitarias:** `ledger-rules.test.ts` (periodos con cambio de mes, año y horario; límites; tarjeta), `audit-text.test.ts`, `policy.test.ts`.
- **Integración con `node:sqlite`:** `migrations.test.ts`, `ledger-service.test.ts` (falla en cada paso → nada guardado; repetido; versión vieja), `ledger-queries.test.ts` (contra un cálculo aparte con `lineAmount` y contra «Ventas»), `stock-service.test.ts`, `ledger-channels.test.ts`, `access.test.ts`, `privacy.test.ts`, `restore-service.test.ts`.
- **Rendimiento:** `ledger-performance.test.ts` con el volumen de la spec.
- **e2e (Electron):** `ledger.e2e.ts`: anotar solo con teclado, corregir y quitar solo con ratón, con axe; barra a 1024 px; dos pasadas. Se escribe antes que las pantallas.
- **Diseño:** `evaluate.mjs` con los `criterios*.json` sobre la vista de diseño.

## Modelo de amenazas
Flujo: administrador → renderer → preload → registro IPC (emisor, permiso, zod) → servicio y consultas de cuentas → SQLite.
Actores: empleado curioso; administrador que quiere ocultar dinero; renderer comprometido.

| ID | Amenaza (STRIDE) | Categoría OWASP | Componente | Control | Test |
|---|---|---|---|---|---|
| TM1 | Elevación y divulgación: un empleado ve o cambia las cuentas | A01:2025 | registro IPC, `policy.ts` | Permiso `ledger.manage` en los cuatro canales; el intento queda en la bitácora sin importes | `access.test.ts` · e2e `access.e2e.ts` |
| TM2 | Manipulación: cambiar o borrar un apunte sin rastro | A08:2025 | base de datos | Versiones solo anexadas; triggers | `migrations.test.ts` |
| TM3 | Repudio: negar una corrección | A09:2025 | servicio, `audit_events` | Actor de la sesión del main; evento en la misma transacción | `ledger-service.test.ts` |
| TM4 | Manipulación: guardar dos veces o pisar un cambio | A06:2025 | servicio | `id` único y versión vista | `ledger-service.test.ts` · e2e `ledger.e2e.ts` |
| TM5 | Divulgación: tarjeta en el concepto o el motivo; importes o conceptos en el log | A09:2025 | reglas, logger | Se rechaza y no se guarda ni se anota; el log lleva ids y tipo | `ledger-rules.test.ts` · `privacy.test.ts` |
| TM6 | DoS e inyección: textos enormes, periodos absurdos, SQL en el concepto | A05:2025 | esquema, consultas | Topes de texto, fechas válidas, SQL con parámetros, páginas de 50 | `ledger-channels.test.ts` · `ledger-performance.test.ts` |

Casos de abuso → TM1 (CA8), TM5 y TM6 (CA9), TM2 (CA10). RS3.a y RS3.b siguen mitigadas: los canales nuevos entran en la
matriz y en `access.test.ts`.

## Trazabilidad
| Criterio de aceptación | Cambio(s) | Test(s) |
|---|---|---|
| CA1: anotar un gasto | `ledger-service`, `entry-form` | `ledger-service.test.ts` · e2e `ledger.e2e.ts` · evaluate.mjs con `criterios-anotar.json` · verificación manual: contra `c3-anotar.html` |
| CA2: periodo y lista | `ledger-rules`, `ledger-queries`, `ledger-screen` | `ledger-rules.test.ts` · `ledger-queries.test.ts` · e2e `ledger.e2e.ts` |
| CA3: corregir y quitar | `ledger-service`, `0007` | `ledger-service.test.ts` · e2e `ledger.e2e.ts` |
| CA4: cuentas y lo que quedó | `ledger-queries`, `bill` | `ledger-queries.test.ts` · e2e `ledger.e2e.ts` · evaluate.mjs con `criterios.json` y `criterios-perdida.json` · verificación manual: contra `c3-cuentas.html` |
| CA5: devoluciones en su día | `ledger-queries` | `ledger-queries.test.ts` (igual que «Ventas») |
| CA6: merma y uso | `stock-service`, `ledger-queries` | `stock-service.test.ts` · `ledger-queries.test.ts` |
| CA7: piezas sin costo | `ledger-queries`, `bill` | `ledger-queries.test.ts` · e2e `ledger.e2e.ts` |
| CA8 (abuso): sin permiso | `policy.ts`, canales | `access.test.ts` · e2e `access.e2e.ts` |
| CA9 (abuso): datos inválidos | esquema, `ledger-rules` | `ledger-rules.test.ts` · `ledger-channels.test.ts` · e2e `ledger.e2e.ts` |
| CA10 (abuso): sin rastro no se cambia | triggers | `migrations.test.ts` |
| CA11: bitácora | `ledger-service`, `audit-text` | `ledger-service.test.ts` · `audit-text.test.ts` · e2e `ledger.e2e.ts` |
| CA12: restaurar | `restore-screen`, `0007` | `restore-service.test.ts` · e2e `backups.e2e.ts` |
| CA13: otros ingresos | los mismos | `ledger-service.test.ts` · `ledger-queries.test.ts` · e2e `ledger.e2e.ts` |
| TM1: sin permiso | `policy.ts`, canales | `access.test.ts` · e2e `access.e2e.ts` |
| TM2: apuntes alterados | triggers | `migrations.test.ts` |
| TM3: repudio | `ledger-service` | `ledger-service.test.ts` |
| TM4: repetido o pisado | `ledger-service` | `ledger-service.test.ts` |
| TM5: tarjeta o datos en registros | `ledger-rules`, logger | `ledger-rules.test.ts` · `privacy.test.ts` |
| TM6: volumen e instrucciones | esquema, consultas | `ledger-channels.test.ts` · `ledger-performance.test.ts` |
| RNF: mes < 500 ms, año < 1.5 s (p95) | índices, consultas | `ledger-performance.test.ts` |
| RNF: WCAG 2.2 AA, teclado y ratón | pantallas | e2e `ledger.e2e.ts` con axe · e2e `no-shortcuts.e2e.ts` |
| RNF: sin red | — | e2e `offline.e2e.ts` |
| RNF: importes exactos | `ledger-queries` | `ledger-queries.test.ts` |
| RNF: actualizar conserva los datos | `0007` | `migrations.test.ts` con `schema-1.sqlite` a `schema-6.sqlite` · verificación manual: instalar sobre la v0.9.0 (prueba de entrega) |

## Observabilidad
- **Logs nuevos** (`info`; `actorId`, `operationId`, `targetId`): los seis eventos, con `kind`. Rechazos (`warn`): `ledger.rejected` con `reason` = estado, sin valores.
- **Eventos de auditoría** `expense.created`, `expense.corrected`, `expense.removed`, `income.created`, `income.corrected`, `income.removed`, en la transacción; objetivo = el apunte y su concepto. Detalle: los datos al anotar; `changes` con antes → después al corregir; los datos y `reason` al quitar.
- **Métricas y alertas:** ninguna nueva.
- **Verificación después de entregar:** un gasto de prueba anotado y quitado aparece en «Cuentas» y en «Bitácora», y `logs/app.log` no trae `ipc.failed`.

## Rollout
- **Feature flag:** ninguno; es una app local y se entrega con el instalador.
- **Orden:** la migración `0007` corre al abrir, con respaldo antes.
- **Compatibilidad:** la versión anterior no abre una base ya migrada. Un respaldo anterior sí se restaura en la nueva.
- **Rollback:** reinstalar la versión anterior y restaurar el respaldo hecho antes de actualizar. **Se pierde lo hecho desde entonces**: se anota antes.
- **Qué vigilar:** `db.migration.failed`, `ipc.failed` y `ledger.rejected` en el log.
- **Versión propuesta:** 0.10.0.

## Impacto en arquitectura
- `docs/architecture.md`: módulo `ledger`, entidad de la `0007`, permiso y canales.
- `docs/security.md`: matriz. `docs/observability.md`: eventos y logs. `docs/deployment.md`: vuelta atrás. `docs/roadmap.md`: avance del objetivo 4.
- ADR nuevos: ninguno.

## Decisiones
| Decisión | Opciones | Elegida y motivo |
|---|---|---|
| Historial de un gasto | fila editable con su evento · versiones anexadas | Versiones: CA10 pide que ni sin pasar por la pantalla se cambie sin rastro |
| Gastos e ingresos | dos tablas · una | Una: mismos campos, reglas y pantalla |
| Totales | guardarlos · sumarlos | Sumarlos: no pueden contradecir a «Ventas» |
| Quién fija el periodo | la pantalla · el main | El main, con la fecha de la PC: una regla y una prueba |
| Nombre en el código | `account` · `ledger` | `ledger`: `account` ya es la cuenta de la persona («Mi contraseña») |
| Historial de existencias | enseñar el costo de merma y uso · no | No: la spec no lo pide |
| Fichas pendientes | mezclar `fix/detalles-ventas` aquí · aparte | Aparte: se integra por su lado, con permiso |

## Riesgos y mitigaciones
| Riesgo | Mitigación |
|---|---|
| La migración falla con datos reales | Respaldo previo y transacción; pruebas con las bases de todas las versiones |
| El dueño toma lo que quedó como utilidad final | La cuenta dice que no incluye sueldos y avisa de piezas sin costo |
| La barra nueva descuadra otras pantallas | Solo cambia con menos de 1200 px; se repiten los e2e que miden la barra |
| Reloj de la PC mal puesto | La fecha se ve y se corrige; una futura se rechaza |
