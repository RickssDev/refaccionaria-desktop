---
id: 002
slug: usuarios-sesion
status: released
released: v0.2.0 (2026-12-16)
created: 2026-12-13
extends: []
---

# 002 · Usuarios y sesión

## Problema
Hoy cualquiera que abra el programa puede usarlo: no hay perfiles ni permisos. En el taller
comparten la misma PC el dueño y hasta dos empleados, y el empleado no debe ver nómina,
ganancias ni gastos, ni cambiar precios. Sin perfiles no se sabe quién hizo cada operación, y
las siguientes specs (catálogo, existencias, mostrador) no pueden proteger nada. Esta spec crea
los perfiles, la entrada con contraseña, el marco de la app por rol y la bitácora de accesos.
Atiende RS2, RS3 y OB1 por completo; RS1 queda fuera (ver Cobertura de riesgos).

## Historias de usuario
- Como dueño, quiero crear mi perfil de administrador la primera vez que abro el programa para que nadie más pueda configurarlo.
- Como empleado o administrador, quiero entrar eligiendo mi nombre y escribiendo mi contraseña para empezar a trabajar rápido en el mostrador.
- Como administrador, quiero dar de alta, desactivar y restablecer la contraseña de los perfiles para controlar quién usa el programa.
- Como cualquier usuario, quiero cambiar mi contraseña y salir cuando termino para que nadie use mi cuenta.
- Como administrador, quiero ver en una bitácora quién entró y quién cambió perfiles para detectar el uso de una cuenta ajena.
- Como soporte, quiero restablecer el acceso de un administrador con acceso físico a la PC para que el taller no pierda sus datos si los dos admins olvidan su contraseña.

## Criterios de aceptación
- [x] CA1 · Dado un equipo sin perfiles, cuando se abre el programa, entonces solo se muestra «Crear administrador» (nombre, contraseña y confirmación); al guardarlo se entra como ese administrador y no hay forma de usar el programa sin crearlo.
- [x] CA2 · Dado que existen perfiles activos, cuando se abre el programa o alguien sale, entonces la pantalla de entrada muestra los perfiles activos por nombre; elegir uno (con flechas y Enter o con el ratón) y escribir su contraseña correcta lleva al marco de la app con su nombre y rol visibles, en < 2 s desde Enter.
- [x] CA3 · Dada la pantalla de entrada, cuando la contraseña es incorrecta, entonces se muestra «Contraseña incorrecta» sin más detalle y se sigue en la misma pantalla; tras 5 intentos fallidos seguidos en un perfil, ese perfil queda en espera 5 minutos con el tiempo restante visible, y un intento correcto antes de que termine también se rechaza; la cuenta de fallos vuelve a cero al entrar con la contraseña correcta o al terminar la espera. (abuso)
- [x] CA4 · Dada una sesión abierta, cuando el usuario elige «Salir» (botón siempre visible con atajo de teclado), entonces vuelve a la pantalla de entrada; la sesión no se cierra sola por tiempo, y al cerrar y volver a abrir el programa siempre se pide la contraseña.
- [x] CA5 · Dado un administrador, cuando crea un perfil (nombre, rol y contraseña temporal), entonces el perfil aparece en la entrada; si ya hay 3 perfiles activos o el nuevo sería un tercer administrador, se rechaza con un mensaje que dice el límite (3 perfiles, 2 administradores), y un nombre repetido se rechaza.
- [x] CA6 · Dado un administrador, cuando restablece la contraseña de otro perfil con una contraseña temporal, entonces la próxima vez que ese perfil entra debe elegir una contraseña nueva antes de poder hacer cualquier otra cosa.
- [x] CA7 · Dado un administrador, cuando desactiva un perfil, entonces deja de aparecer en la entrada y no puede entrar, pero su historial se conserva y se puede reactivar; no se puede desactivar ni quitar el rol al último administrador activo, y desde Usuarios un administrador no puede desactivarse, quitarse el rol ni restablecer su propia contraseña (lo hace otro administrador; la suya la cambia en «Mi contraseña»).
- [x] CA8 · Dado cualquier usuario con sesión, cuando cambia su contraseña escribiendo la actual y la nueva dos veces, entonces la nueva queda vigente; toda contraseña nueva debe tener al menos 8 caracteres, ser distinta del nombre del perfil y coincidir con su confirmación, y cada regla incumplida se indica junto a su campo.
- [x] CA9 · Dado un empleado o alguien sin sesión, cuando intenta una operación de administrador (gestionar perfiles, restablecer contraseñas, ver la bitácora) aunque sea sin pasar por la pantalla, entonces el programa la rechaza sin hacer cambios y lo registra; al empleado esas opciones no le aparecen en el marco. (abuso)
- [x] CA10 · Dada cualquier contraseña creada o cambiada, cuando se revisan la base de datos, el log local, la bitácora o cualquier pantalla, entonces la contraseña no aparece en forma legible ni recuperable; solo se guarda una huella que no permite obtenerla. (abuso)
- [x] CA11 · Dado que ningún administrador puede entrar, cuando soporte sigue el procedimiento documentado frente a la PC con un archivo de restablecimiento que solo soporte puede generar, válido para ese equipo, por 24 horas y una sola vez, entonces puede poner una contraseña temporal a un administrador sin perder datos; un archivo hecho por otra persona, de otro equipo, caducado o ya usado no funciona; el archivo no contiene la contraseña temporal en forma legible, y el restablecimiento (o su rechazo) queda en la bitácora. (abuso)
- [x] CA12 · Dado el marco de la app, cuando entra un administrador, entonces ve su nombre, su rol, «Salir», «Mi contraseña», «Usuarios» y «Bitácora»; un empleado ve su nombre, su rol, «Salir» y «Mi contraseña»; todo se alcanza con teclado y con atajos visibles.

## Fuera de alcance
- Recuperación de contraseña por correo, pregunta secreta o código (decisión del usuario, 2026-12-03 y 2026-12-13).
- Cierre automático de sesión por inactividad (decisión del usuario, 2026-12-13).
- Más de 3 perfiles activos o más de 2 administradores.
- Permisos personalizados por usuario: solo los roles admin y empleado.
- PIN, huella o tarjeta para entrar.
- Secciones del negocio (catálogo, existencias, mostrador, gastos, nómina): llegan en las specs 003 en adelante; el marco solo prepara dónde irán.
- Filtros, búsqueda y exportación de la bitácora (solo lista cronológica).
- Retención y depuración de la bitácora (por definir con el cliente).
- Cifrado de la base y de los respaldos (RS1.b, spec propia si el cliente lo pide).

## Seguridad y privacidad
- Datos sensibles involucrados: contraseñas (restringida) y nombres de los perfiles (empleados, confidencial). `docs/security.md` → Clasificación de datos.
- Quién puede hacer qué:
  - Sin sesión → solo crear el primer administrador (si no hay perfiles) o entrar.
  - Empleado → entrar, salir, cambiar su contraseña.
  - Administrador → todo lo del empleado más crear, desactivar, reactivar y cambiar el rol de perfiles, restablecer contraseñas de otros y ver la bitácora.
- Casos de abuso:
  - Como empleado curioso, intento adivinar la contraseña del administrador → tras 5 intentos el perfil queda en espera y queda en la bitácora (CA3, CA13).
  - Como empleado, intento gestionar perfiles o ver la bitácora sin la opción en pantalla → se rechaza y se registra (CA9).
  - Como alguien con acceso a la base o al log, intento leer contraseñas → solo hay huellas irrecuperables (CA10).
  - Como empleado, intento fabricar o reutilizar un archivo de restablecimiento de soporte → no funciona y queda en la bitácora (CA11).
  - Como alguien que copia el archivo de soporte del USB, intento leer la contraseña temporal → no aparece en forma legible (CA11).

## Cobertura de riesgos
| Corrección | Alcance | Criterios / motivo y destino |
|---|---|---|
| RS2.a — Permitir dos perfiles admin | dentro | CA5, CA7 |
| RS2.b — Procedimiento de soporte documentado (restablecimiento con acceso físico a la PC y respaldo) | dentro | CA11 (archivo firmado por soporte, decisión del usuario 2026-12-14) |
| RS3.a — Matriz de permisos por rol usada por las guardas | dentro | CA9, CA12 |
| RS3.b — Tests de rechazo por operación sin sesión o sin permiso | dentro | CA9 |
| OB1.a — Registrar logins exitosos y fallidos en el log local (sin datos personales) | dentro | CA13 |
| OB1.b — Confirmar si los logins y cambios de usuarios van a la auditoría formal | dentro | sí, decisión del usuario 2026-12-13 → CA13, CA14 |
| RS1.a — Recomendar al cliente cuenta de Windows con contraseña y BitLocker | fuera | recomendación al cliente, no comportamiento de la app → spec 005 (respaldo) y objetivo 5 (manual del cliente) |
| RS1.b — Evaluar cifrado de la base y de los respaldos | fuera | solo si el cliente lo pide → spec propia (roadmap, pendientes) |

## Auditoría
`audit.required: true`. Por decisión del usuario (2026-12-13, OB1.b) se añaden a la auditoría
formal los accesos y los cambios de perfiles (`docs/observability.md` se actualiza en el plan).
- [x] CA13 · Dado cualquier intento de entrada (correcto, incorrecto o en espera), salida, alta, desactivación, reactivación o cambio de rol de un perfil, restablecimiento o cambio de contraseña, o un rechazo por permiso, cuando ocurre, entonces queda en la bitácora quién (o «sin sesión»), qué acción, sobre qué perfil, con qué resultado y cuándo, sin ninguna contraseña; y en el log local un evento equivalente sin el nombre de la persona.
- [x] CA14 · Dada la bitácora, cuando un administrador la abre, entonces ve los eventos del más reciente al más antiguo; ningún usuario (ni el administrador) puede editar ni borrar un evento, y la propia base rechaza modificar o borrar eventos aunque se intente por fuera de las pantallas; la protección frente a quien controla el archivo de la base queda fuera (RS1).

## Diseño
Primeras pantallas reales de la app. Deben sentirse como el mostrador de siempre: rápidas,
claras, sin adornos, hechas para teclado. Sistema: [docs/design/system.md](../../design/system.md).

Pantallas y qué debe lograr cada una:
- **Crear administrador** (primer arranque): entender en 5 s que es la configuración inicial y que este perfil manda.
- **Entrada**: elegir tu nombre y escribir la contraseña sin tocar el ratón; el error y la espera se entienden sin leer dos veces.
- **Contraseña nueva obligatoria** (tras un restablecimiento): no se puede saltar.
- **Marco de la app**: encabezado con nombre, rol, «Salir» y la navegación del rol; es el armazón que usarán catálogo, existencias y mostrador. Se diseña con ciclo de candidatos a 1366 y 1920 px (decisión de la spec 001).
- **Usuarios** (admin): lista de perfiles con estado y rol; crear, desactivar/reactivar, cambiar rol y restablecer contraseña.
- **Mi contraseña**.
- **Bitácora** (admin): lista cronológica legible.

Recursos de marca: monograma provisional «R», paleta y tipografía del sistema; no hay logo.

Acta de diseño: [design.md](design.md) — candidato aceptado `c6` (81/100): la Entrada y Usuarios
comparten la hoja con título, regla y **renglón elegible que se abre en su sitio**, bajo la barra de la app.

## Criterios de diseño
Modo: operar · umbral 80 · mínimo por punto 3 · presupuesto 5 candidatos. Se miden dos pantallas a
1366 y 1920 px: **Entrada** (`design/criterios-entrada.json`) y **Marco con Usuarios**
(`design/criterios.json`). Crear administrador, Contraseña nueva, Mi contraseña y Bitácora se
componen con las mismas piezas y se miden en sus tareas.

| ID | Qué se mide | Objetivo | Sale de |
|---|---|---|---|
| K1 | Entrada: acción principal | «Entrar» visible sin desplazarse a 1366 y 1920 px | CA2 |
| K2 | Entrada: perfiles y estados | perfiles, «Contraseña incorrecta» y «En espera» visibles sin desplazarse | CA2, CA3 |
| K3 | Marco: identidad y navegación | nombre, rol, «Salir», «Mi contraseña», «Usuarios» y «Bitácora» visibles sin desplazarse | CA4, CA12 |
| K4 | Usuarios: límite de perfiles | «3 perfiles, 2 administradores» visible | CA5 |
| K5 | Titulares | ≤ 2 líneas | criterios §4 |
| K6 | Estabilidad visual | CLS ≤ 0.1 | criterios §4 |
| K7 | Fuentes de marca | Atkinson Hyperlegible Next y Mono cargadas | P22 |
| K8 | Imágenes de muestra | 0 | criterios §7 |

Puertas: las de `design-spec/references/criterios.md` §2 (contraste 4.5:1, foco visible, solo
colores del sistema, un `h1`, nada tapado, sin red, sin errores). Rúbrica: pesos por defecto.

A las tareas (no se miden en un boceto estático): entrar, salir y gestionar perfiles solo con
teclado (e2e, CA2, CA12, P21) · cada acción principal con su atajo en `<kbd>` (CA4, CA12) · errores
de CA3 y CA8 junto a su campo y anunciados en región viva (e2e y axe) · 0 violaciones serias o
críticas de axe en las seis pantallas (P21) · estilos solo con tokens (stylelint, P22).

## Requisitos no funcionales
- Entrada: < 2 s desde Enter hasta el marco en la PC de desarrollo (CA2).
- Accesibilidad: WCAG 2.2 AA en todas las pantallas; todos los flujos completos solo con teclado (P21).
- Ninguna petición de red (P12).
- Ni contraseñas ni nombres de personas en el log local (P16); contraseñas fuera también de la bitácora (CA10, CA13).
- Toda operación del programa verifica sesión y rol en el proceso principal, no en la pantalla (P9).

## Preguntas abiertas
Ninguna.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-13 | brecha | ¿Cómo dividir el objetivo 2? | 4 specs en orden: 002 Usuarios y sesión → 003 Catálogo y compatibilidades → 004 Existencias por movimientos → 005 Respaldo y restauración | usuario |
| 2026-12-13 | brecha | Recuperación si todos los admins olvidan su contraseña (RS2) | Hasta 2 admins y procedimiento de soporte con acceso físico a la PC; sin recuperación dentro de la app | usuario |
| 2026-12-13 | brecha | ¿Logins y cambios de usuarios en la auditoría formal? (OB1.b) | Sí: van a la bitácora además del log local | usuario |
| 2026-12-13 | contradicción | `docs/security.md` dice que la sesión «expira por inactividad»; el usuario no quiere cierre automático | La sesión solo se cierra con «Salir» o al cerrar el programa; `security.md` se actualiza en el plan. Riesgo aceptado: una sesión abierta la puede usar otra persona (la bitácora registra quién hizo qué) | usuario |
| 2026-12-13 | contradicción | `docs/security.md` dice «correo y contraseña» | Se elige el perfil por nombre y se escribe la contraseña; sin correo. `security.md` se actualiza en el plan | usuario |
| 2026-12-13 | brecha | «Máximo 3 perfiles» de la constitución: ¿activos o en total? | 3 perfiles activos; los desactivados se conservan por su historial (/analyze A12) | usuario (2026-12-14) |
| 2026-12-13 | implícita | Sin recuperación de contraseña; el admin restablece la de los empleados | Se mantiene | docs/security.md → Autenticación |
| 2026-12-13 | implícita | Contraseñas solo como huella irreversible | CA10 | docs/security.md → Clasificación de datos |
| 2026-12-13 | implícita | Permisos se comprueban en el proceso principal, no ocultando botones | CA9 | docs/constitution.md P9 |
| 2026-12-13 | implícita | Bitácora solo anexada, visible solo para el admin | CA14 | docs/observability.md, constitución P15 |
| 2026-12-13 | supuesto | Intentos fallidos antes de la espera y duración | 5 intentos seguidos por perfil → espera de 5 minutos | /specify |
| 2026-12-13 | supuesto | Reglas de contraseña | ≥ 8 caracteres, distinta del nombre del perfil, sin reglas de composición (criterio NIST) | /specify |
| 2026-12-13 | supuesto | ¿Se borran perfiles? | No: se desactivan para conservar su historial | /specify |
| 2026-12-13 | supuesto | Contraseña temporal al crear o restablecer | La pone el admin; el perfil debe cambiarla al entrar (CA6) | /specify |
| 2026-12-13 | supuesto | Tiempo de entrada aceptable | < 2 s desde Enter | /specify |
| 2026-12-13 | brecha | La spec queda con 14 criterios | Se mantiene junta: perfiles, entrada y bitácora de accesos no sirven por separado | usuario (al aprobar) |
| 2026-12-14 | brecha | Restablecimiento de soporte: «acceso físico» no distingue a soporte de un empleado en la misma sesión de Windows | Archivo de restablecimiento firmado por soporte, para un equipo, 24 h, un solo uso; lleva solo la huella de la contraseña temporal, que soporte dice de palabra (/plan, /analyze A6, A8) | usuario |
| 2026-12-14 | brecha | ¿Qué reinicia la cuenta de fallos? | Entrar con la contraseña correcta o terminar la espera la ponen en cero (/analyze A10) | usuario |
| 2026-12-14 | brecha | ¿Un administrador puede gestionarse a sí mismo en Usuarios? | No puede desactivarse, quitarse el rol ni restablecerse; lo hace otro admin (/analyze A7) | usuario |
| 2026-12-13 | diseño | Diseño de Entrada y Marco con Usuarios | Ciclo de 6 candidatos (presupuesto ampliado a 7 por el usuario); `c6` aceptado con 81/100, puertas 11/11 y KPIs 6/6 en las dos pantallas | /design-spec 002 · [design.md](design.md) |

## Notas para /plan
- Deuda 001/R26: validar el emisor de cada mensaje IPC antes de los canales con rol.
- `src/shared/access/policy.ts` ya define `Role`, `Access` y `Session`; el registro IPC ya exige regla de acceso por canal y tiene `getSession` (hoy devuelve `null`).
- Huella de contraseña: scrypt o argon2id según `docs/security.md` (scrypt está en `node:crypto`, sin dependencia nueva).
- Sesión solo en memoria del proceso main, nunca en el renderer (`docs/security.md`).
- Bitácora: tabla `audit_events` solo anexada con triggers que rechazan `UPDATE`/`DELETE` (`docs/observability.md`, P15); añadir los eventos de acceso y usuarios a `.ai/project.yaml → observability.audit.events`.
- Actualizar `docs/security.md` (identificación por nombre, sesión sin expiración por inactividad, RS2/RS3) y `docs/observability.md` (OB1).
- RS2.b: archivo de restablecimiento firmado por soporte (ADR 0007), documentado en `docs/deployment.md`.
- La pantalla provisional de la 001 se sustituye por el marco.

## Historial
| Fecha | Cambio | Motivo |
|---|---|---|
| 2026-12-13 | Creación | /specify |
| 2026-12-13 | Aprobada (status: approved) | usuario |
| 2026-12-14 | CA3 (reinicio de la cuenta), CA7 (autogestión), CA11 (archivo firmado), CA14 (alcance); decisiones A6, A7, A10, A12 | /analyze A7, A8, A10, A11, A12 |
| 2026-12-14 | Aprobada de nuevo (status: approved) | usuario |
| 2026-12-22 | Comportamiento modificado por 003 en v0.3.0: el marco suma «Catálogo» para los dos roles y es la pantalla inicial (CA12) | /release |
| 2026-12-22 | Corregido por la ficha 2026-12-16-fix-foco-titulos en v0.3.0 (CA12) | /release |
| 2026-12-28 | Comportamiento modificado por 005, 006, 007 en v0.7.0 | /release |
