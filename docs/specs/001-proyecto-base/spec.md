---
id: 001
slug: proyecto-base
status: released
created: 2026-12-04
released: v0.1.0 (2026-12-13)
extends: []
---

# 001 · Proyecto base

## Problema
Hoy no existe la aplicación: solo hay documentos. Antes de construir inventario, mostrador o
nómina hace falta una base que ya cumpla las reglas que no se negocian: que abra en la PC del
taller sin internet, que guarde los datos en el propio equipo sin perderlos al actualizar, que un
contenido malicioso dentro de la ventana no pueda tocar el sistema y que cada cambio del código se
verifique solo. Si cada spec posterior resuelve esto por su cuenta, las reglas se aplicarán de
forma desigual y los errores llegarán a los datos reales del cliente. Esta spec atiende por
completo el riesgo RS4 (renderer comprometido); RS1 y RD4 se atienden solo parcialmente: sus
correcciones quedan fuera y tienen destino en el roadmap.

## Historias de usuario
- Como admin del taller, quiero que el programa abra en la PC del taller sin internet para trabajar aunque falle la conexión.
- Como admin del taller, quiero que al instalar una versión nueva se respalde la información antes de cambiarla para no perder nada si algo sale mal.
- Como desarrollador, quiero instalar, ejecutar, probar, revisar y generar el instalador con un comando cada uno para que cualquier cambio siga el mismo camino.
- Como desarrollador, quiero que cada cambio subido al repositorio se verifique automáticamente (calidad, pruebas, secretos, vulnerabilidades) para que nada roto o inseguro llegue a una entrega.
- Como responsable de la seguridad del equipo del cliente, quiero que la ventana de la app no pueda acceder al sistema ni a internet aunque se le inyecte contenido malicioso.

## Criterios de aceptación
- [x] CA1 · Dado una PC con Windows 10 u 11 de 64 bits sin conexión a internet, cuando se abre la app instalada, entonces en menos de 5 s se muestra la pantalla provisional con el nombre "Refaccionaria", el número de versión y el estado de la base ("Base lista · esquema N").
- [x] CA2 · Dado que toda conexión de red está bloqueada, cuando la app arranca y muestra la pantalla provisional, entonces no se registra ningún intento de conexión y la pantalla se ve completa, con la tipografía del sistema de diseño (no la de respaldo).
- [x] CA3 · Dado que no existe base de datos, cuando la app arranca por primera vez, entonces se crea en la carpeta de datos del usuario de Windows (nunca junto al programa instalado) con todas las migraciones aplicadas, y la pantalla muestra el esquema resultante.
- [x] CA4 · Dado una base de una versión anterior con datos y una migración pendiente, cuando la app arranca, entonces antes de aplicarla existe una copia de la base con fecha y versión de esquema en su nombre, y después de aplicarla los datos previos siguen intactos.
- [x] CA5 · Dado una migración pendiente que falla a medio camino, o una migración ya aplicada cuyo contenido cambió, cuando la app arranca, entonces la base queda exactamente como estaba, la app muestra en español que no pudo actualizar la información y en qué carpeta está el respaldo, y no permite operar.
- [x] CA6 · Dado que la app ya está abierta, cuando se intenta abrir otra vez, entonces no se abre una segunda ventana ni un segundo proceso con la base: se trae al frente la ventana existente.
- [x] CA7 · (abuso) Dado contenido de la ventana que intenta leer o escribir archivos, ejecutar programas o usar cualquier función del sistema que no esté en la lista cerrada de funciones expuestas, cuando lo ejecuta, entonces no tiene acceso; y la lista de funciones expuestas coincide exactamente con la documentada en el plan.
- [x] CA8 · (abuso) Dado contenido de la ventana que intenta navegar a otra dirección, abrir una ventana nueva, cargar un script, hoja de estilos, fuente o imagen remota, o evaluar código generado en tiempo de ejecución, cuando lo intenta, entonces se bloquea, la ventana sigue en la pantalla de la app y el intento queda en el log local.
- [x] CA9 · (abuso) Dado una llamada a una función expuesta con datos con forma o tipo inesperados, cuando llega al proceso principal, entonces se rechaza sin ejecutar nada, el error devuelto no revela rutas, consultas ni detalles internos, y el log local registra el rechazo con su identificador de operación.
- [x] CA10 · Dado una función expuesta registrada sin una regla de acceso por rol declarada, cuando se ejecutan las pruebas o arranca la app, entonces falla e indica qué función no tiene regla.
- [x] CA11 · Dado el instalador de entrega, cuando se instala en una PC con Windows 10/11 x64 y se usan los atajos o menús de herramientas de desarrollo, entonces no se abren; y al desinstalar, la carpeta de datos y sus respaldos se conservan.
- [x] CA12 · Dado el repositorio recién clonado en la PC del desarrollador, cuando se ejecutan los comandos de instalar, ejecutar en desarrollo, probar, revisar estilo, revisar tipos y generar el instalador, entonces cada uno termina sin errores y el último produce un instalador de Windows x64.
- [x] CA13 · Dado un cambio subido al repositorio remoto, cuando se ejecuta la verificación automática, entonces corre revisión de estilo, de tipos, pruebas, búsqueda de secretos, análisis estático y análisis de dependencias, y si cualquiera falla (p. ej. un secreto de prueba añadido o una dependencia con vulnerabilidad alta) la verificación queda en rojo.

## Fuera de alcance
- Usuarios, inicio de sesión y roles reales (spec del objetivo 2); aquí solo existe la obligación de declarar la regla de acceso de cada función (CA10).
- Respaldo y restauración manual a carpeta o USB (objetivo 2); aquí solo el respaldo automático antes de migrar.
- Registro de auditoría: no hay todavía operaciones que muevan dinero o inventario (nace con el objetivo 2).
- Marco de navegación, menús y pantallas del negocio; diseño a 1366/1920 px (objetivo 2 con `/design-spec`).
- Impresión térmica y cualquier dispositivo externo.
- Firma de código del instalador y la advertencia de SmartScreen (RD4, objetivo 5).
- Actualización automática: no existe (P12); cada versión se instala a mano.
- Cifrado de la base y de los respaldos (RS1.b).
- Entrega del instalador al cliente (objetivo 5, con `/release`).

## Seguridad y privacidad
- Datos sensibles involucrados: ninguno todavía; la base solo contiene su esquema. Los respaldos automáticos se guardan en la carpeta de datos del usuario de Windows (clasificación "confidencial" en `docs/security.md`, porque contendrán datos del negocio en specs posteriores).
- Quién puede hacer qué: aún no hay roles; toda función expuesta declara su regla de acceso (CA10). La única función de esta spec (consultar versión y estado de la base) es pública dentro de la app, sin datos sensibles.
- El repositorio será **público**: no contiene datos reales del negocio ni del cliente, ni secretos (P4).
- Casos de abuso:
  - Como atacante que logra inyectar contenido en la ventana, intento usar funciones del sistema → no tienen acceso (CA7).
  - Como atacante, intento llevar la ventana a un sitio externo o cargar recursos remotos → se bloquea y se registra (CA8).
  - Como atacante, envío datos malformados a una función expuesta → se rechazan sin filtrar detalles internos (CA9).
  - Como desarrollador descuidado, añado una función sin control de acceso → la verificación falla (CA10).
  - Como colaborador, subo por error un secreto o una dependencia vulnerable → la verificación queda en rojo (CA13).

## Cobertura de riesgos
| Corrección | Alcance | Criterios / motivo y destino |
|---|---|---|
| RS4.a — `contextIsolation`, `sandbox`, sin `nodeIntegration` y preload con lista cerrada, con test (P11) | dentro | CA7, CA10 |
| RS4.b — CSP sin orígenes remotos ni `unsafe-eval`; navegación y `window.open` bloqueados | dentro | CA2, CA8 |
| RS4.c — DevTools deshabilitadas en builds de release | dentro | CA11 |
| RS1.a — Recomendar al cliente cuenta de Windows con contraseña y BitLocker | fuera | es una recomendación al cliente, no comportamiento de la app → objetivo 5 (manual del cliente) |
| RS1.b — Evaluar cifrado de la base y de los respaldos | fuera | solo si el cliente lo pide → spec propia (roadmap, pendientes) |
| RD4.a — Decidir con el cliente certificado de firma de código o documentar la advertencia | fuera | decisión comercial con el cliente → objetivo 5 |

## Auditoría
No aplica en esta spec: no hay usuarios ni operaciones que muevan dinero o inventario
(`docs/observability.md`). El log local con identificador de operación sí se crea (CA8, CA9).

## Diseño
Una sola pantalla provisional que confirma que la app arrancó bien: nombre "Refaccionaria",
versión y estado de la base, o el mensaje de error de CA5. Debe sentirse ya como la app (papel
crema, tinta, azul de sello) usando solo tokens y fuentes locales de
[docs/design/system.md](../../design/system.md). No es una pantalla del negocio y se sustituirá en
el objetivo 2; por eso no lleva ciclo de candidatos (ver Decisiones). Acta de diseño:
[design.md](design.md).

## Criterios de diseño
Modo: operar · sin ciclo de candidatos (pantalla provisional).

| ID | Qué se mide | Objetivo | Sale de |
|---|---|---|---|
| K1 | Nombre, versión y estado de la base a la vista | visibles sin desplazamiento a 1366 y 1920 px | CA1 |
| K2 | Estilos con valores literales | 0 (solo tokens) | constitución P22 |
| K3 | Recursos cargados desde fuera del equipo | 0 | CA2, constitución P12 |
| K4 | Violaciones serias o críticas de accesibilidad | 0 | constitución P21 |

## Requisitos no funcionales
- Arranque hasta la pantalla provisional: < 5 s en la PC de desarrollo (CA1).
- Accesibilidad: WCAG 2.2 AA en la pantalla provisional y en el mensaje de error (P21).
- Ninguna petición de red en tiempo de ejecución (P12).
- Toda dependencia nueva: versión exacta, publicada hace ≥ 7 días, licencia compatible y registrada en un ADR (P3).
- El log local no contiene datos sensibles; nivel `info` en la versión de entrega (P16).
- La verificación automática termina en < 15 min por cambio.

## Preguntas abiertas
Ninguna.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-04 | brecha | ¿Dónde corre la verificación automática si el repo no tiene remoto? | El usuario crea un repositorio **público** en GitHub; la verificación corre ahí en cada cambio | usuario |
| 2026-12-04 | brecha | ¿Qué interfaz entrega la 001? | Pantalla provisional con tokens del sistema; sin ciclo de candidatos; el marco se diseña en el objetivo 2 | usuario |
| 2026-12-04 | brecha | La spec junta app base, base de datos y verificación (13 CA) | Se mantiene junta: es el objetivo 1 y ninguna parte se entrega por separado | usuario |
| 2026-12-04 | implícita | Respaldo antes de migrar | Obligatorio desde la primera migración | docs/constitution.md P7 |
| 2026-12-04 | implícita | Migraciones ya aplicadas no se editan; se aplican en transacción | Si cambian o fallan, la app no opera (CA5) | docs/constitution.md P8 |
| 2026-12-04 | implícita | Ubicación de la base | Carpeta de datos del usuario de Windows, nunca junto al ejecutable | docs/architecture.md → Datos |
| 2026-12-04 | implícita | Fuentes de la interfaz | Empaquetadas en la app; nada remoto | docs/constitution.md P12, P22 |
| 2026-12-04 | implícita | Sin actualizador automático | Cada versión se instala a mano | docs/deployment.md |
| 2026-12-04 | supuesto | ¿Puede haber dos instancias abiertas? | No: una sola instancia para evitar dos escritores sobre la base (CA6) | /specify |
| 2026-12-04 | supuesto | Tiempo de arranque aceptable | < 5 s hasta la pantalla provisional | /specify |
| 2026-12-04 | supuesto | Duración aceptable de la verificación automática | < 15 min por cambio | /specify |
| 2026-12-04 | supuesto | ¿La desinstalación borra los datos? | No: conserva la base y los respaldos (CA11) | /specify |
| 2026-12-04 | diseño | Diseño de la pantalla provisional | Sin ciclo (`exploration: none`); composición con componentes del sistema en [design.md](design.md) | /design-spec 001 |

## Notas para /plan
- Stack del ADR 0002: Electron + React/Vite (TSX), SQLite local (se propone better-sqlite3; query builder, p. ej. Drizzle, a decidir con ADR), pnpm, Node 24, Vitest.
- Comandos previstos en `AGENTS.md`: `pnpm install`, `pnpm dev`, `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build:win`.
- Empaquetador por decidir (electron-builder está en rutas protegidas de `docs/security.md`); `minimumReleaseAge` de pnpm en 7 días.
- CI en GitHub Actions (repo público: minutos gratis); herramientas: gitleaks, semgrep (`p/typescript`, `p/react`, `p/nodejs`), `pnpm audit` y osv-scanner (`.ai/project.yaml → security.tools`).
- Fuentes Atkinson Hyperlegible Next y Mono: empaquetarlas localmente y verificar su licencia (OFL).
- Rellenar la tabla de auditoría de la plantilla base en `docs/architecture.md` (webPreferences, actualizador, DevTools, telemetría).
- Rama principal: `.ai`/git esperan `main`; el repo local está en `master` sin commits.
- Identificadores UUID v7 y modo WAL según `docs/architecture.md`.

## Historial
| Fecha | Cambio | Motivo |
|---|---|---|
| 2026-12-04 | Creación | /specify |
| 2026-12-04 | Aprobada (status: approved) | usuario |
| 2026-12-09 | Vuelve a approved: /review ronda 1 pide cambios (R1–R11) | /review 001 |
| 2026-12-09 | Implementada (status: implemented) | /implement 001: 13/13 CA con test en verde; CI 48373849937 |
| 2026-12-28 | Comportamiento modificado por 005, 006 en v0.7.0 | /release |
