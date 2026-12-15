---
spec: 002-usuarios-sesion
status: approved         # aprobado por el usuario 2026-12-14
exploration: loop
threshold: 80
floor: 3
budget: 7                # 5 de project.yaml + 2 aprobados por el usuario (ver Decisiones)
accepted: c6
score: 81
system_version: 1.0.0
created: 2026-12-13
updated: 2026-12-14
---

# Diseño · 002 Usuarios y sesión

Hecho con `/design-spec 002` sobre `docs/design/system.md`. Criterios en la spec ("Criterios de
diseño"), en `design/criterios.json` (Marco con Usuarios) y en `design/criterios-entrada.json`
(Entrada); candidatos en `design/candidatos/` (los descartados se conservan). Cada candidato son
dos páginas: `cN-entrada.html` y `cN-marco.html`.

## Candidatos

| Candidato | Puertas | KPIs | Rúbrica | Resultado | Informe |
|---|---|---|---|---|---|
| `c1` | 11/11 · 11/11 | 6/6 · 6/6 | 65 | descartado: tarjeta de login y tabla CRUD de plantilla; botones de cada fila dominan sobre el dato; ámbar fuera de la paleta; «Cambiar rol» en la única administradora (CA7) y «Crear perfil» activo en el límite (CA5) | `.ai/inspect/002-c1-{entrada,marco}/report.md` |
| `c2` | 11/11 · 11/11 | 6/6 · 6/6 | 74 | descartado: hueco entre «Entrar» y la ayuda; aviso de la última administradora en el panel de otro perfil; dos paneles tipo dashboard | `.ai/inspect/002-c2-…` |
| `c3` | 11/11 · 11/11 | 6/6 · 6/6 | 77 | descartado: columna de estado lejos del nombre; botones del renglón pesan como los de la barra; perfil en espera con aspecto elegible | `.ai/inspect/002-c3-…` |
| `c4` | 11/11 · 11/11 | 6/6 · 6/6 | 77 | descartado: hoja ancha con el contenido a la izquierda; «Usuarios» y «Perfiles» repiten nivel; entrada como tarjeta flotante | `.ai/inspect/002-c4-…` |
| `c5` | 11/11 · 11/11 | 6/6 · 6/6 | 74 | descartado: vuelve la columna de estado lejana; regla bajo una línea de ayuda sin título; pie apretado | `.ai/inspect/002-c5-…` |
| `c6` | 11/11 · 11/11 | 6/6 · 6/6 | 81 | aceptado | `.ai/inspect/002-c6-{entrada,marco}/report.md` |

Notas del ciclo: todos pasaron puertas y KPIs; la diferencia estuvo en la rúbrica. `plantilla` se
quedó en 3 en cinco de seis candidatos (ver "Pendiente del evaluador").

## Resultado

**c6**, aceptado con 81/100 (umbral 80, ningún punto bajo 3). Páginas:
`design/candidatos/c6-entrada.html` y `design/candidatos/c6-marco.html`.

| Puerta o KPI | Objetivo | Medido | |
|---|---|---|---|
| G-desborde, G-h1, G-red, G-contraste, G-tokens, G-solapamiento, G-aparece, G-imagenes, G-foco, G-reducido, G-sin-js | las de `criterios.md` §2 (contraste 4.5:1) | sin fallos a 1366 y 1920 en las dos páginas | ✅ |
| G-toque | 44 px por debajo de 1024 px | no aplica (anchos 1366 y 1920); aun así todos los controles miden ≥ `--touch-min` | ➖ |
| K1 · «Entrar» sin desplazarse (CA2) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K2 · «Contraseña incorrecta» y «En espera» sin desplazarse (CA2, CA3) | a la vista | 2/2 a la vista | ✅ |
| K3 · Salir, Mi contraseña, Usuarios, Bitácora, Administrador sin desplazarse (CA4, CA12) | a la vista | 5/5 a la vista | ✅ |
| K4 · «3 perfiles, 2 administradores» (CA5) | presente | presente | ✅ |
| K5 · Titulares | ≤ 2 líneas | ≤ 2 líneas | ✅ |
| K6 · CLS | ≤ 0.1 | 0 | ✅ |
| K7 · Fuentes de marca | Atkinson Next y Mono cargadas | cargadas | ✅ |
| K8 · Imágenes de muestra | 0 | 0 | ✅ |

| Rúbrica | Peso | Nota | Evidencia |
|---|---|---|---|
| Jerarquía | 25 | 4 | `c6-marco/1366-claro` · «Usuarios», «Crear perfil» y la regla en una sola hoja; orden título → límites → renglones evidente. No es 5: «En espera 4:12» compite con el renglón elegido y «Crear perfil» pesa casi como el título |
| Primera pantalla | 25 | 4 | `c6-entrada/1366-claro` · «Elige tu perfil y escribe tu contraseña» + ↑ ↓ bajo la regla; misma barra que el marco. `c6-marco/1366-claro` · barra con nombre, rol, secciones, Mi contraseña y Salir, todos con atajo |
| Coherencia con el sistema y la marca | 20 | 5 | Las dos pantallas · papel crema, una hoja por pantalla con regla de 2 px, renglones con líneas, azul solo en selección y acción, rojo solo en el error, Mono solo en datos y `<kbd>`; estados siempre escritos |
| Lectura y ritmo | 15 | 4 | `c6-marco/1366-claro` · el aviso de la única administradora en su propia línea; la entrada aprieta la línea de instrucciones |
| Diferencia frente a una plantilla | 15 | 3 | `c6-entrada/1920-claro` y `c6-marco/1920-claro` · recursos propios (renglón que se abre, `<kbd>`, regla, «¿Quién atiende?»), pero la composición aún sería posible con otra marca |

### Pendiente del evaluador (no bloquea; se corrige al construir)
Los tres problemas que dejó el evaluador en c6 se aplican en las tareas de UI, sin rehacer el
ciclo, porque no cambian la composición aceptada:
1. «Nombres de ejemplo» no va en la línea de instrucciones: en la app no existe (los nombres son
   reales); solo es una nota del boceto.
2. Perfil en espera: «En espera 4:12 · tras 5 intentos fallidos» como metadato bajo el nombre
   (como «Desactivado» en Usuarios), con 4:12 en Mono, para que todos los renglones tengan la misma
   estructura.
3. Usuarios: acciones del renglón elegido alineadas a una columna fija del renglón.

## Imágenes de muestra

Ninguna.

## Pantallas

| Pantalla y estado | Ancho menor | Ancho mayor | Criterios |
|---|---|---|---|
| Entrada · un perfil en espera, otro elegido con «Contraseña incorrecta» | `candidatos/c6-entrada.html` a 1366 | a 1920 | CA2, CA3 |
| Marco + Usuarios (admin) · perfil elegido abierto con sus acciones, última administradora y perfil desactivado | `candidatos/c6-marco.html` a 1366 | a 1920 | CA4, CA5, CA6, CA7, CA12 |
| Crear administrador (primer arranque) | se compone como la Entrada: barra + hoja con h1 «Crear administrador», campos Nombre, Contraseña y Confirmación, botón primario «Crear y entrar» `Enter` | — | CA1, CA8 |
| Contraseña nueva obligatoria | hoja como la Entrada con h1 «Elige tu contraseña nueva», sin navegación ni salida salvo «Salir» | — | CA6, CA8 |
| Mi contraseña | marco + hoja con h1 «Mi contraseña»: actual, nueva, confirmación; errores junto al campo | — | CA8 |
| Crear perfil / restablecer contraseña | diálogo modal del sistema con foco atrapado; rechazo por límite en `role="alert"` con el texto del límite | — | CA5, CA6 |
| Bitácora (admin) | marco + hoja con h1 «Bitácora»: renglones del más reciente al más antiguo (fecha y hora en Mono · quién · acción · sobre quién · resultado) | — | CA13, CA14 |
| Marco del empleado | barra con nombre, rol, Mi contraseña y Salir; sin Usuarios ni Bitácora | — | CA9, CA12 |

Las pantallas sin candidato propio usan solo piezas de c6 y se miden con `evaluate.mjs` en su
tarea (mismas puertas; KPIs de sus literales).

## Componentes

- **Del sistema:** Botón primario (una acción por pantalla: «Entrar», «Crear perfil»), secundario
  («Salir»), callado («Mi contraseña»); Campo de formulario con error junto al campo
  (`aria-invalid`, `aria-describedby`, texto en `--color-danger`); Hoja con regla de 2 px; Aviso
  (`role="alert"` para errores); `<kbd>`; monograma.
- **Barra de la app (nueva en el sistema, ya dibujada en `system.html#mostrador-d`):** marca a la
  izquierda; navegación del rol con su atajo y la sección actual en azul con subrayado de 3 px
  (`aria-current="page"`); a la derecha nombre y rol, «Mi contraseña» y «Salir». En la Entrada solo
  marca y fecha en Mono.
- **Renglón elegible (nuevo):** renglón de la hoja con nombre (negrita) y metadatos debajo en
  `--text-small` (rol · **estado** · nota); el elegido lleva filete azul de 3 px a la izquierda y se
  **abre** en el sitio: en la Entrada con Contraseña + «Entrar»; en Usuarios con las acciones del
  perfil. Se recorre con ↑ ↓ (radios en un `fieldset` en Usuarios y en la Entrada; ver Decisiones 2026-12-15). Estados:
  normal, elegido, en espera (tinta atenuada + texto), desactivado (tinta atenuada + texto),
  bloqueado por regla (nota escrita, sin acción).
- **Botón de renglón (variante nueva):** botón con borde `--color-border`, fondo transparente, texto
  `--text-small` y `<kbd>`; solo dentro del renglón elegido.

Atajos fijados por el diseño: `Alt+U` Usuarios · `Alt+B` Bitácora · `Alt+C` Mi contraseña ·
`Ctrl+Q` Salir · `Ctrl+N` Crear perfil · `Alt+R` Restablecer contraseña · `Alt+A` Hacer
administrador / Hacer empleado · `Alt+D` Desactivar · `Alt+E` Reactivar · `↑ ↓` elegir ·
`Enter` entrar o confirmar · `Esc` cerrar diálogo.

## Cambios a incorporar al sistema

| Token, componente o regla | Modo | Valor (menor) | Valor (mayor) | Motivo |
|---|---|---|---|---|
| `--sheet-max` | fijo | 56rem | — | Ancho máximo de la hoja de una pantalla de gestión (Usuarios, Bitácora); evita la hoja a todo el ancho con el contenido a un lado (c4) |
| Componente «Barra de la app» | fijo | ver Componentes | — | Marco común de todas las pantallas desde la 002 |
| Componente «Renglón elegible» y su variante abierta | fijo | ver Componentes | — | Patrón firma de la 002 (entrada y gestión); lo reutilizan catálogo y existencias |
| Variante «Botón de renglón» | fijo | alto `--touch-min`; texto `--text-small`; relleno `--space-1` `--space-3`; borde `--color-border`; fondo transparente | — | Acciones secundarias dentro de un renglón: pesan menos que los botones de la barra sin bajar del objetivo de toque |
| Regla: «Los estados se escriben» | — | — | — | En espera, Desactivado, Activo y bloqueos siempre en texto; color solo de apoyo |

## Movimiento

Ninguno nuevo. Solo la respuesta de los controles del sistema (`--duration-fast`).

## Accesibilidad

- **Contraste, foco:** medidos por `evaluate.mjs` (G-contraste, G-foco) en las dos páginas.
- **Encabezados y estructura:** un `h1` por pantalla («¿Quién atiende?», «Usuarios»); la barra es
  `header` con `nav aria-label="Secciones"`.
- **Teclado:** Entrada: ↑ ↓ entre perfiles (el perfil en espera está deshabilitado y anuncia su
  tiempo con `aria-describedby`), Tab a la contraseña, Enter entra. Usuarios: ↑ ↓ en la lista, los
  atajos actúan sobre el perfil elegido.
- **Errores y estados:** «Contraseña incorrecta» en región `role="alert"` siempre montada; la cuenta
  de la espera se anuncia en una región `role="status"` (sin anunciar cada segundo).
- **Decorativos ocultos:** monograma `aria-hidden`.

## Decisiones

| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-13 | diseño | Criterios de la 002 | Dos pantallas medidas (Entrada; Marco con Usuarios) a 1366 y 1920 px; K1–K8; rúbrica por defecto; teclado, atajos y regiones vivas a las tareas | usuario |
| 2026-12-13 | brecha | Presupuesto agotado (5 candidatos; mejor c4 con 77) | 2 candidatos más; c6 llegó a 81 y se aceptó sin gastar el séptimo | usuario |
| 2026-12-13 | supuesto | Nombres de los perfiles en los bocetos | Nombres de ejemplo rotulados; no son datos del cliente | /design-spec |
| 2026-12-13 | diseño | Atajos | Los de "Componentes"; `Alt+letra` para secciones y acciones de renglón, `Ctrl+Q` salir, `Ctrl+N` crear | /design-spec 002 (c6) |
| 2026-12-13 | diseño | Observaciones del evaluador sobre c6 | Se aplican al construir (ver "Pendiente del evaluador"); no cambian la composición | /design-spec 002 |
| 2026-12-14 | diseño | Aprobación del acta | `design.md` aprobado con `c6` | usuario |
| 2026-12-15 | refinado | Usuarios: `listbox`/`option` con botones en el renglón abierto falla axe (`nested-interactive` serio; sin ellos dentro, `aria-required-children` crítico) | Radios en un `fieldset`, como la Entrada: misma composición, teclado (↑ ↓, atajos) y textos; cambia solo la semántica | usuario (durante /implement T059) |
| 2026-12-15 | refinado | `G-sin-js` falla en la build: el renderer de Electron siempre se dibuja con JavaScript (los candidatos c6 eran HTML estático) | `gates.no_js_content: false` en `criterios.json` y `criterios-entrada.json`; las demás puertas y los KPIs se siguen exigiendo | usuario (durante /implement T057, T059) |
