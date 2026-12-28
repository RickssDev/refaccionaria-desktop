---
version: 2.0.0
ratified: 2026-12-03
last_amended: 2026-12-28
status: draft   # draft hasta que el usuario la apruebe → approved
---

# Constitución de Refaccionaria Escritorio

Principios innegociables. Toda spec, plan y tarea debe cumplirlos. `/plan` y `/tasks` incluyen un
**Constitution Check** que evalúa cada principio; un incumplimiento sin justificación bloquea.

Ámbito: app de escritorio **offline** para el admin y hasta dos empleados del taller:
inventario, ventas de mostrador con nota térmica y Point Smart manual, gastos, ganancias y nómina
semanal. Es una de las dos propuestas para el cliente; la web vive en otro repositorio
(`refaccionaria-web`) y no se sincroniza con esta (decisión del usuario, 2026-12-03).

## Principios

### P1. Ninguna implementación sin spec aprobada
**Regla:** todo cambio de comportamiento parte de una spec `approved` en `docs/specs/` o de una ficha abierta de un carril (`/fix`, `/refactor`, `/chore`).
**Cómo se verifica:** `python .ai/bin/aidd.py drift` sin commits huérfanos; commits con `(NNN)` o `Ficha:`.
**Por qué:** lo entregado al cliente debe poder rastrearse a lo pedido.

### P2. Test primero
**Regla:** todo cambio de comportamiento lleva un test (Vitest) que falla antes del cambio y pasa después.
**Cómo se verifica:** orden de tareas en `/implement`; revisión en `/review`.
**Por qué:** inventario, dinero y nómina no admiten regresiones silenciosas.

### P3. Dependencias verificadas y registradas
**Regla:** ninguna dependencia nueva sin verificar (existe, versión con ≥ 7 días, licencia, scripts de instalación) y sin registrarla en un ADR. pnpm con `minimumReleaseAge`.
**Cómo se verifica:** diff de `package.json`/`pnpm-lock.yaml` contra los ADR en `/review`.
**Por qué:** una dependencia maliciosa en Electron tiene acceso al equipo del cliente.

### P4. Secretos fuera del repositorio
**Regla:** certificados de firma de código y cualquier credencial viven fuera del repo; nunca en código, logs ni docs.
**Cómo se verifica:** `gitleaks detect` en `/implement` y CI.
**Por qué:** un certificado filtrado permite firmar software ajeno como si fuera nuestro.

### P5. Arquitectura con ADR
**Regla:** toda decisión que contradiga `docs/architecture.md` o añada una dependencia de sistema (impresora, controlador) requiere un ADR.
**Cómo se verifica:** `/analyze` y `/review` comparan el plan con la arquitectura.
**Por qué:** mantener la propuesta coherente con lo ofrecido al cliente.

### P6. Entrega solo con aprobación humana
**Regla:** ningún instalador se entrega al cliente sin aprobación explícita del usuario y sin la prueba de actualización desde la versión instalada.
**Cómo se verifica:** `/release` exige la confirmación y la registra.
**Por qué:** la app maneja los datos reales del negocio en la PC del cliente.

### P7. Respaldo antes de cambiar la base
**Regla:** la app respalda la base SQLite (copia con fecha y versión) antes de aplicar cualquier migración o actualización, y permite respaldar y restaurar a mano (carpeta o USB).
**Cómo se verifica:** test que ejecuta una migración y comprueba que existe el respaldo y que se restaura.
**Por qué:** no hay servidor del que recuperar datos.

### P8. Migraciones versionadas y compatibles
**Regla:** todo cambio de esquema es una migración SQL versionada en el repo, aplicada al arrancar dentro de una transacción. Nunca se edita una migración ya aplicada.
**Cómo se verifica:** test que aplica todas las migraciones sobre una base vacía y sobre la de la versión anterior.
**Por qué:** cada instalación del cliente tiene datos reales.

### P9. Autorización en el proceso main, por rol
**Regla:** roles `admin` y `empleado`. Todo canal IPC verifica la sesión local y el rol en el proceso main antes de actuar; ninguno nuevo sin control de acceso explícito. Ocultar botones en la interfaz no cuenta como control.
**Cómo se verifica:** test por canal: sin sesión → rechazo; rol sin permiso → rechazo.
**Por qué:** el empleado tiene permisos limitados (p. ej. no ve nómina ni ganancias).

### P10. Entrada validada, consultas parametrizadas
**Regla:** todo mensaje IPC se valida con esquemas zod en el main; SQL siempre parametrizado, nunca concatenado.
**Cómo se verifica:** lint que prohíbe SQL con plantillas o concatenación; tests de entradas inválidas.
**Por qué:** un renderer comprometido no debe poder corromper la base.

### P11. Electron endurecido
**Regla:** en todas las ventanas `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; el renderer solo habla con el main por un `preload` que expone una lista cerrada de funciones; no se carga contenido remoto ni se abren URLs externas; CSP estricta.
**Cómo se verifica:** test que inspecciona las `webPreferences` de cada ventana y la lista de canales.
**Por qué:** un XSS en el renderer no debe dar acceso al sistema ni a la base.

### P12. 100 % offline
**Regla:** la app no hace ninguna petición de red en tiempo de ejecución (sin telemetría, sin actualizaciones automáticas, sin fuentes ni recursos remotos), salvo una spec futura aprobada que lo cambie (p. ej. API de Point Smart).
**Cómo se verifica:** test e2e que bloquea la red y recorre los flujos principales; CSP sin orígenes remotos.
**Por qué:** es la condición de esta propuesta.

### P13. Dinero en centavos enteros
**Regla:** precios, costos, descuentos, gastos y nómina se guardan y calculan como enteros en centavos de MXN; redondeo definido en un solo módulo y probado. Prohibido `float` para dinero.
**Cómo se verifica:** tests de cálculo; revisión que rechaza `toFixed`/`parseFloat` sobre importes.
**Por qué:** evitar diferencias de centavos en ganancias, notas y nómina.

### P14. Existencias solo por movimientos
**Regla:** la existencia nunca se edita directamente: cambia solo con movimientos registrados (entrada de mercancía, venta, cancelación, devolución, ajuste con motivo). No queda negativa salvo ajuste explícito de un admin.
**Cómo se verifica:** tests de dominio; ausencia de `UPDATE … SET stock` fuera del servicio de movimientos.
**Por qué:** el control de inventario es el núcleo del sistema y debe ser auditable.

### P15. Auditoría de lo que mueve dinero o inventario
**Regla:** cambios de precio, movimientos de inventario, alta/edición/baja de productos, ventas, cancelaciones, devoluciones, gastos y pagos de nómina generan un evento de auditoría solo anexado con actor, acción, recurso, antes → después, resultado y fecha.
**Cómo se verifica:** test por operación; test que comprueba que la tabla rechaza `UPDATE`/`DELETE` (triggers).
**Por qué:** saber quién cambió qué, cuándo y por cuánto (decisión del usuario, 2026-12-03).

### P16. Logs locales sin datos sensibles
**Regla:** el log local no contiene contraseñas, salarios ni datos de clientes; nivel `info` en builds de release; cada operación IPC lleva un `operation_id`.
**Cómo se verifica:** test que ejecuta una operación con datos sensibles y busca su ausencia en el log.
**Por qué:** el archivo de log puede salir del equipo al reportar un problema.

### P17. Sin datos de tarjeta
**Regla:** la app nunca recibe ni guarda datos de tarjeta; con tarjeta solo registra el importe y el número de operación de la Point Smart.
**Cómo se verifica:** revisión del modelo de datos; test de validación del campo de operación.
**Por qué:** alcance PCI nulo.

### P18. Costo cero
**Regla:** ninguna licencia ni servicio con costo sin ADR aprobado por el usuario (excepción posible: certificado de firma de código).
**Cómo se verifica:** revisión de ADR en `/analyze` y `/review`.
**Por qué:** meta del proyecto (decisión del usuario, 2026-12-03).

### P19. Vulnerabilidades y modelo de amenazas
**Regla:** ninguna vulnerabilidad crítica o alta llega a una entrega sin excepción con vencimiento en `docs/security.md`. Toda spec que toca autenticación, nómina, respaldos o datos personales lleva modelo de amenazas en su plan.
**Cómo se verifica:** SCA/SAST en `/release`; validador del plan.
**Por qué:** ASVS nivel 2 aplicado al proceso main.

### P20. Contrato entre renderer y main
**Regla:** los esquemas zod de `src/shared/schemas` y la API del `preload` son la fuente de verdad entre el renderer y el main; nadie los redefine localmente.
**Cómo se verifica:** `tsc --noEmit`; revisión.
**Por qué:** un solo contrato evita que interfaz y datos diverjan.

### P21. Accesibilidad y teclado
**Regla:** WCAG 2.2 AA y **todo flujo de mostrador se completa solo con teclado y también solo con ratón** (buscar, agregar, cobrar, imprimir). Sin atajos propios ni indicaciones de teclas: solo el uso normal de Tab, Enter, Espacio, flechas y Esc.
**Cómo se verifica:** axe (sin violaciones serias o críticas); test e2e del flujo de venta sin ratón.
**Por qué:** el mostrador se usa con prisa, y los atajos escritos en pantalla estorban a quien lo usa.

### P22. La interfaz usa solo el sistema de diseño
**Regla:** colores, tipografía, espaciados, radios, sombras y duraciones salen de los tokens de [docs/design/system.md](design/system.md); ningún valor literal en estilos o componentes. Un valor nuevo se añade primero al sistema.
**Cómo se verifica:** lint de estilos que falla con colores, tamaños o espaciados literales.
**Por qué:** mantiene la coherencia entre specs sin revisar cada pantalla a mano.

## Restricciones
- Windows 10/11 x64, sin conexión; máximo 3 perfiles (admin y empleados).
- Impresora térmica de tickets (58/80 mm, ESC/POS); modelo por confirmar.
- Presupuesto: sin licencias ni servicios de pago.
- Legal (México): conservación de registros por definir con el cliente.
- Runtime: Node 24 LTS (Electron); pnpm.

## Definición de terminado
- [ ] Tests nuevos y existentes en verde (Vitest; e2e donde la spec lo pida), escritos antes del cambio.
- [ ] Lint y `tsc --noEmit` limpios.
- [ ] `python .ai/bin/aidd.py validate` sin errores.
- [ ] Secretos y SAST sin hallazgos nuevos en los archivos tocados.
- [ ] Documentación afectada actualizada (spec, arquitectura, ADR, CHANGELOG).
- [ ] Revisión humana del usuario antes de entregar.

## Gobierno
- Cambiar esta constitución requiere subir `version` (SemVer: MAJOR elimina o redefine un principio, MINOR añade uno, PATCH aclara redacción) y registrar la enmienda abajo.
- Ante conflicto, la constitución prevalece sobre specs, planes y `AGENTS.md`.

## Enmiendas
| Versión | Fecha | Cambio | Motivo |
|---|---|---|---|
| 1.0.0 | 2026-12-03 | Versión inicial | /init |
| 2.0.0 | 2026-12-28 | P21: se quita la exigencia de atajos visibles; se conserva el uso completo con teclado | El usuario probó la 0.6.0 y pidió eliminarlos (spec 007) |
