---
id: 005
slug: respaldo-restauracion
status: released
released: v0.7.0 (2026-12-28)
created: 2026-12-23
extends: [001, 002]
---

# 005 · Respaldo y restauración

## Problema
Toda la información del taller vive en una sola PC. Hoy el programa solo la copia antes de una
actualización, y esa copia se queda en el mismo disco: si se descompone o se roban la PC, se pierden
el catálogo, las existencias y la bitácora, y recuperarlos de un error exige copiar archivos a mano.
Esta spec respalda cada día, permite llevar una copia en USB y restaurar desde el programa, también en
una PC nueva. Atiende RD1, RD2 y RS1 **parcialmente** (ver Cobertura de riesgos).

## Historias de usuario
- Como administrador, quiero que el programa se respalde solo cada día para no depender de que alguien se acuerde.
- Como administrador, quiero copiar la información a una USB para tenerla fuera de la PC.
- Como administrador, quiero ver cuándo fue la última copia en USB y que se me recuerde para no dejar pasar semanas.
- Como administrador, quiero volver a un respaldo cuando algo salió mal para seguir trabajando sin ayuda técnica.
- Como dueño del taller, quiero recuperar todo en una PC nueva para que una descompostura no me haga empezar de cero.

## Criterios de aceptación
- [x] CA1 · Dado que hoy no hay respaldo automático, cuando se abre el programa con información ya guardada, o cambia el día con el programa abierto, entonces se crea uno completo y con fecha en la PC, sin preguntar ni impedir trabajar. Hay como máximo uno automático por día y se conservan los 30 más recientes; los hechos antes de actualizar o de restaurar no cuentan en esos 30 ni se borran solos.
- [x] CA2 · Dado que el respaldo automático no se puede crear (p. ej. disco lleno), cuando falla, entonces se puede seguir trabajando, el administrador ve un aviso con el motivo en palabras sencillas, no se borra ningún respaldo anterior y se vuelve a intentar al abrir el programa otra vez.
- [x] CA3 · Dado un administrador, cuando abre «Respaldos», entonces ve la fecha de la última copia en USB (o «Nunca») y los respaldos guardados en la PC, del más reciente al más antiguo, con fecha, hora, tamaño y si fue diario, antes de actualizar, antes de restaurar o antes de un restablecimiento de soporte. Sin respaldos dice «Aún no hay respaldos».
- [x] CA4 · Dado un administrador con una USB conectada, cuando elige «Copiar a USB» y dónde guardarla, entonces se guarda una copia con la información de ese momento, se comprueba que se puede leer completa y solo entonces se dice que terminó, con su nombre y lugar, y cambia la fecha de la última copia. Se puede guardar en otra carpeta, pero si está en el mismo disco que el programa se avisa que no protege si se descompone la PC y no cuenta como copia en USB. Nunca reemplaza una copia anterior.
- [x] CA5 · Dado que la copia no se puede completar (sin espacio, USB protegida o retirada a la mitad), cuando falla, entonces se dice qué pasó y qué hacer, no cambia la fecha de la última copia, no queda un archivo incompleto que parezca bueno (si se retiró la USB, el programa lo rechaza al intentar restaurarlo) y la información de la PC sigue igual.
- [x] CA6 · Dado que han pasado más de 7 días desde la última copia en USB, o que nunca se ha hecho y el primer administrador se creó hace más de 7 días, cuando un administrador está en el catálogo, entonces ve un aviso con esa fecha y la forma de hacerla; no impide trabajar y desaparece al completarla. El empleado no lo ve.
- [x] CA7 · Dado un administrador, cuando elige restaurar un respaldo de la lista o un archivo de una USB, entonces antes de cambiar nada ve de cuándo es, cuántos productos y perfiles trae, y que se perderá lo hecho después de esa fecha (menos la bitácora) y se entrará con las contraseñas de entonces; para continuar escribe su contraseña actual. (abuso)
- [x] CA8 · Dada una restauración confirmada, cuando se realiza, entonces primero se respalda la información actual, después queda exactamente la del respaldo elegido —la bitácora conserva además lo ocurrido después—, la sesión se cierra y se pide entrar de nuevo. Si no se puede hacer ese respaldo previo, no se restaura. Si algo falla o se apaga la PC a la mitad, al volver a abrir está completa la información anterior o la restaurada, nunca una mezcla; y nada de lo guardado mientras se restaura se pierde sin aviso.
- [x] CA9 · Dado un respaldo de una versión anterior del programa, cuando se restaura, entonces la información se actualiza a la versión instalada; si es de una versión más nueva, se rechaza y se indica instalar primero esa versión. Un respaldo de la 0.1.0, de antes de que hubiera perfiles, se rechaza porque nadie podría entrar. (amplía 001 CA5)
- [x] CA10 · Dado un programa recién instalado y sin perfiles, cuando se abre, entonces además de crear el primer administrador se puede elegir «Restaurar un respaldo»; tras escoger el archivo pide el nombre y la contraseña de un administrador activo de ese respaldo y, si coinciden, restaura todo y pide entrar; sin perfiles no hay información que respaldar antes. Si el archivo es una copia en USB, esa cuenta como la última. Cinco fallos seguidos obligan a esperar 5 minutos, también si se cierra y abre el programa. Con perfiles ya creados, esta opción no existe. (amplía 002 CA1) (abuso)

## Fuera de alcance
- Cifrar la información o sus copias (RS1.b): solo si el cliente lo pide, en una spec propia.
- Copias en la nube, por correo o en otra PC de la red (P12).
- Copiar a la USB sin que nadie lo pida, y elegir la hora del respaldo diario.
- Restaurar solo una parte (p. ej. solo el catálogo) o combinar dos respaldos.
- Borrar respaldos desde el programa y cambiar cuántos se conservan.
- Que el empleado copie o restaure (decisión del usuario, 2026-12-23).
- Exportar a Excel o PDF: un respaldo solo lo lee este programa.
- Pasar la información a la propuesta web.

## Seguridad y privacidad
- Datos sensibles involucrados: un respaldo contiene **todo**: perfiles y sus contraseñas protegidas, costos y bitácora y, en specs posteriores, ventas y salarios (confidencial y restringida, `docs/security.md`). No va cifrado: quien tenga la USB puede leerlo con otras herramientas. «Respaldos» lo advierte junto a «Copiar a USB» y recomienda guardarla bajo llave, y proteger la PC con contraseña de Windows y cifrado del disco (CA13).
- Quién puede hacer qué:
  - Sin sesión → nada, salvo restaurar en un programa sin perfiles con la contraseña de un administrador del respaldo (CA10).
  - Empleado → nada; no ve «Respaldos» ni sus avisos.
  - Administrador → ver, copiar y restaurar.
- Casos de abuso:
  - Como empleado, intento copiar todo a mi USB o restaurar un respaldo viejo para borrar un movimiento → se rechaza y se registra (CA11).
  - Como empleado, encuentro abierta la sesión del administrador e intento restaurar → me pide su contraseña (CA7).
  - Como alguien que encontró la USB, intento abrirla en otra PC con el programa → sin la contraseña de un administrador no entro (CA10).
  - Como atacante, entrego un archivo alterado o que no es un respaldo → se rechaza sin tocar la información (CA12).
  - Como administrador, restauro para ocultar lo que hice → la bitácora conserva todo lo anterior más la restauración, y la información previa sigue en el respaldo de antes de restaurar (CA8, CA14).
- [x] CA11 · Dado un empleado o alguien sin sesión, cuando intenta ver, copiar o restaurar respaldos, aunque sea sin pasar por la pantalla, entonces se rechaza sin hacer cambios y queda registrado; la única excepción es CA10. (abuso)
- [x] CA12 · Dado un archivo dañado, incompleto, alterado en su estructura, de otro programa o de más de 2 GB, cuando se intenta restaurar, entonces se rechaza con un mensaje claro, la información actual no cambia y nada de lo que contiene se ejecuta ni se muestra como error interno. Un restablecimiento de soporte ya usado no vuelve a servir por restaurar un respaldo anterior. (abuso)
- [x] CA13 · Dado un administrador en «Respaldos», cuando va a copiar a USB, entonces lee que la copia no va cifrada, que conviene guardarla bajo llave y proteger la PC con contraseña de Windows y cifrado del disco, antes de elegir dónde guardarla.

## Cobertura de riesgos
| Corrección | Alcance | Criterios / motivo y destino |
|---|---|---|
| RD1.a — Respaldo automático antes de migrar | dentro | ya mitigada (v0.1.0); se mantiene: CA9 |
| RD1.b — Respaldo manual y restauración a USB o carpeta | dentro | CA3, CA4, CA5, CA7, CA8 |
| RD1.c — Prueba de actualización antes de cada entrega | fuera | es parte de cada entrega, no del programa → `/release` y objetivo 5 |
| RD2.a — Recordatorio de copia externa con la última fecha visible | dentro | CA3, CA6 |
| RD2.b — Manual del cliente: restaurar en otra PC | fuera | el programa lo permite (CA10); el texto va en el manual → objetivo 5 |
| RS1.a — Recomendar contraseña de Windows y cifrado del disco | dentro | CA13; se repite en el manual → objetivo 5 |
| RS1.b — Evaluar cifrado de la base y los respaldos | fuera | solo si el cliente lo pide → spec propia (roadmap, pendientes) |

## Auditoría
`audit.required: true`.
- [x] CA14 · Dada una copia a USB o una restauración, completada, fallida o rechazada, cuando termina, entonces queda en la bitácora quién, qué hizo, de qué fecha era el respaldo si se conoce, el resultado y cuándo. La restauración queda registrada **en la información ya restaurada**, con el administrador que la confirmó. El respaldo diario fallido también se registra. El administrador los lee en «Bitácora» con textos comprensibles, sin rutas ni contraseñas.

## Diseño
Debe dar tranquilidad: en cinco segundos se sabe si la información está a salvo y qué falta hacer.
Restaurar debe sentirse serio, sin asustar. Sistema: [docs/design/system.md](../../design/system.md).
Diseño: [design.md](design.md).

Pantallas y qué debe lograr cada una:
- **Respaldos** (admin, nueva): ver la última copia en USB y hacer otra; debajo, los respaldos de la PC.
- **Restaurar** (admin): entender qué se recupera y qué se pierde antes de confirmar.
- **Primer arranque**: quien estrena PC distingue «empezar de cero» de «Restaurar un respaldo».
- **Catálogo** (admin): el aviso de copia vencida, sin quitar lugar a la búsqueda.

Qué debe diseñarse: «Respaldos» con copia al día, vencida, nunca hecha, en curso, terminada y
fallida; la confirmación de restaurar; el primer arranque con las dos opciones; y el aviso del
catálogo, a 1366 y 1920 px. Recursos de marca: monograma provisional «R», paleta y tipografía del sistema.

## Criterios de diseño
Modo: operar · umbral 80 · mínimo por punto 3 · presupuesto 5 candidatos. Se miden a 1366 y
1920 px **Respaldos** y la **confirmación de restaurar**.

| ID | Qué se mide | Objetivo | Sale de |
|---|---|---|---|
| K1 | Respaldos: estado | fecha de la última copia en USB, visible sin desplazarse | CA3 |
| K2 | Respaldos: acción principal | «Copiar a USB» y su atajo, visibles sin desplazarse | CA4 |
| K3 | Respaldos: advertencia | que la copia no va cifrada, visible junto a la acción | CA13 |
| K4 | Restaurar: consecuencias | fecha del respaldo, qué trae y qué se pierde, visibles antes de confirmar | CA7 |
| K5 | Restaurar: confirmación | contraseña, acción y cancelar, visibles sin desplazarse | CA7 |
| K6 | Titulares | ≤ 2 líneas | criterios §4 |
| K7 | Estabilidad visual | CLS ≤ 0.1 | criterios §4 |
| K8 | Fuentes de marca | Atkinson Hyperlegible Next y Mono cargadas | P22 |
| K9 | Imágenes de muestra | 0 | criterios §7 |

Puertas: las de `design-spec/references/criterios.md` §2. Rúbrica: pesos por defecto.

A las tareas (no se miden en un boceto estático): avisos de falla (CA2, CA5) · aviso en el catálogo
(CA6) · primer arranque (CA10) · el empleado no ve nada de esto (CA11) · textos de la bitácora (CA14).

## Requisitos no funcionales
- Con 5,000 productos y 100,000 movimientos, en la PC de desarrollo: el respaldo diario termina en < 10 s y, mientras corre, buscar sigue respondiendo en < 300 ms en el 95 % de los casos; restaurar termina en < 30 s.
- Toda operación de más de 1 s muestra que está en curso, y no se puede iniciar otra copia o restauración a la vez.
- Accesibilidad: WCAG 2.2 AA; copiar y restaurar se completan solo con teclado y con atajos visibles (P21); avance y resultado se anuncian al lector de pantalla.
- Ninguna petición de red (P12).
- Actualizar desde v0.4.1 conserva toda la información y los respaldos que ya existen (P7, P8), que aparecen en la lista.

## Preguntas abiertas
Ninguna.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-23 | brecha | ¿Cómo se respalda? | Automático diario en la PC y copia a USB con un botón | usuario |
| 2026-12-23 | brecha | ¿Quién copia a USB? | Solo el administrador | usuario |
| 2026-12-23 | contradicción | Solo un administrador restaura, pero una PC nueva no tiene ninguno (petición del usuario y 002 CA1) | Se restaura con la contraseña de un administrador del respaldo | usuario |
| 2026-12-23 | implícita | Tamaño: respaldo y restauración, ¿juntos? | Una sola spec, la última del objetivo 2 | `docs/specs/002-usuarios-sesion/spec.md` → Decisiones |
| 2026-12-23 | implícita | ¿Cada cuánto se recuerda la copia externa y dónde? | Más de 7 días, en la pantalla de inicio, que es el Catálogo | `docs/observability.md` → Métricas y alertas |
| 2026-12-23 | implícita | ¿Se cifra la copia? | No; se advierte | `docs/security.md` RS1.b; 001 y 002, fuera de alcance |
| 2026-12-23 | implícita | ¿Se puede copiar a una carpeta que no sea USB? | Sí | `docs/constitution.md` P7 |
| 2026-12-23 | contradicción | La bitácora es solo anexada (P15, 002 CA14), pero restaurar todo la haría volver a esa fecha | Se conserva completa: la del respaldo, más lo ocurrido después, más la restauración | usuario |
| 2026-12-23 | implícita | Criterios de la 002 que cambian | CA1 (primer arranque) y CA12 (el administrador ve también «Respaldos»); al restaurar, la sesión termina y el evento de restauración vale como su salida (CA13) | `docs/specs/002-usuarios-sesion/spec.md` |
| 2026-12-23 | supuesto | ¿Qué pasa si no se puede saber si la carpeta está en otro disco? | La copia se hace, se avisa y no cuenta como copia en USB | /analyze A10 |
| 2026-12-23 | supuesto | Respaldos de soporte hechos hasta la 0.4.1 | Se muestran como «antes de actualizar»: su nombre no los distingue | /analyze A19 |
| 2026-12-23 | supuesto | ¿En qué momento es el respaldo diario? | Al abrir el programa por primera vez en el día: no depende de que lo cierren bien | /specify |
| 2026-12-23 | supuesto | ¿Cuántos se conservan? | 30 diarios; los de antes de actualizar o restaurar, siempre | /specify |
| 2026-12-23 | supuesto | ¿Se pide la contraseña al restaurar con sesión abierta? | Sí: la sesión no expira y la acción deshace trabajo | /specify |
| 2026-12-23 | supuesto | Intentos en la PC nueva | 5 fallos y 5 minutos, igual que al entrar | /specify, según 002 |
| 2026-12-23 | supuesto | Tamaño máximo de un archivo a restaurar | 2 GB | /specify |
| 2026-12-23 | diseño | ¿Cómo se ven Respaldos y Restaurar? | Candidato c2, 84/100 | [design.md](design.md) |

## Notas para /plan
- Ya existen la copia en caliente antes de migrar y su nombre con fecha y esquema: reutilizarlos.
- El restablecimiento de soporte guarda su uso en la misma base (CA12): decidir cómo sobrevive a una restauración.
- La fecha de la última copia en USB no debe retroceder ni mentir al restaurar: decidir dónde vive.
- `docs/deployment.md` → Rollback ya menciona la pantalla de respaldos: actualizarlo. Volver a una versión anterior del programa sigue necesitando su propio respaldo previo.

## Historial
| Fecha | Cambio | Motivo |
|---|---|---|
| 2026-12-23 | Creación | /specify |
| 2026-12-23 | Aprobada por RickssDev | usuario |
| 2026-12-23 | CA3, CA7, CA8, CA9, CA10, CA13 y CA14 aclarados; la bitácora se conserva completa | /analyze A1, A2, A5, A6, A10, A15, A16, A18, A19, A20 |
| 2026-12-28 | Liberada en v0.7.0 | /release |
| 2026-12-30 | Comportamiento modificado por 008, 009 en v0.9.0: ventas, cancelaciones y devoluciones al restaurar | /release |
