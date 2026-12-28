---
spec: 005-respaldo-restauracion
status: approved         # aprobado por el usuario 2026-12-23
exploration: loop
threshold: 80
floor: 3
budget: 5
accepted: c2
score: 84
system_version: 1.0.0
created: 2026-12-23
updated: 2026-12-23
---

# Diseño · 005 Respaldo y restauración

Hecho con `/design-spec 005` sobre `docs/design/system.md`. Criterios en la spec ("Criterios de
diseño"), en `design/criterios.json` (Respaldos) y en `design/criterios-restaurar.json`
(confirmación de restaurar); candidatos en `design/candidatos/` (los descartados se conservan). Cada
candidato son dos páginas: `cN-respaldos.html` y `cN-restaurar.html`.

## Candidatos

| Candidato | Puertas | KPIs | Rúbrica | Resultado | Informe |
|---|---|---|---|---|---|
| `c1` | 9/10 · 9/10 | 7/7 · 6/6 | — | descartado: G-desborde, 81 px de más a 1366 (la barra no admite una cuarta sección) | `.ai/inspect/005-c1-{respaldos,restaurar}/report.md` |
| `c2` | 10/10 · 10/10 | 7/7 · 6/6 | 84 | aceptado | `.ai/inspect/005-c2-{respaldos,restaurar}/report.md` |

## Resultado

**c2**, aceptado con 84/100 (umbral 80, ningún punto bajo 3). Páginas:
`design/candidatos/c2-respaldos.html` y `design/candidatos/c2-restaurar.html`.

| Puerta o KPI | Objetivo | Medido | |
|---|---|---|---|
| Puertas de `criterios.md` §2 | contraste 4.5:1, foco visible, solo tokens de color, un `h1`, nada tapado, sin red, sin errores… | sin fallos a 1366 y 1920 en las dos páginas | ✅ |
| G-sin-js | — | desactivada: el renderer siempre se dibuja con JavaScript (decisión de la 002) | ➖ |
| K1 · Fecha de la última copia en USB (CA3) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K2 · «Copiar a USB» y `Ctrl+U` (CA4) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K3 · «no va cifrada» (CA13) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K4 · Fecha, qué trae y qué se pierde (CA7) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K5 · Contraseña, restaurar y cancelar (CA7) | a la vista | a la vista en 1366 y 1920 | ✅ |
| K6 · Titulares | ≤ 2 líneas | dentro del objetivo | ✅ |
| K7 · CLS | ≤ 0.1 | dentro del objetivo | ✅ |
| K8 · Fuentes de marca | Atkinson Next y Mono cargadas | cargadas | ✅ |
| K9 · Imágenes de muestra | 0 | 0 | ✅ |

| Rúbrica | Peso | Nota | Evidencia |
|---|---|---|---|
| Jerarquía | 25 | 4 | `c2-restaurar/1366-claro` · orden claro: fecha, tabla, aviso, contraseña y acción. No es 5: en Respaldos, el título y «Hace 9 días» compiten |
| Primera pantalla | 25 | 4 | `c2-respaldos/1366-claro` · antigüedad, aviso y acción juntos. No es 5: el estado del respaldo de la PC hay que deducirlo |
| Coherencia con el sistema y la marca | 20 | 5 | `c2-restaurar/1366-claro` frente a `004-c2-movimiento` · misma cabecera, «Quedarán», pie y renglón elegible |
| Lectura y ritmo | 15 | 4 | `c2-restaurar/1920-claro` · medida corta y cómoda. No es 5: la advertencia va pequeña y junta tres ideas |
| Diferencia frente a una plantilla | 15 | 4 | `c2-restaurar/1366-claro` · «Volver al 20 de diciembre» y «Hoy hay / Quedarán». No es 5: la lista de la PC es genérica |

### Pendiente del evaluador (no bloquea; se corrige al construir)
1. **Un solo dato dominante:** en Respaldos, el `h1` baja a `--text-h2` y «Hace 9 días» conserva `--text-h1`.
2. **Qué está a salvo y qué falta, sin deducir:** «En esta PC: el respaldo de hoy está hecho, 8:52» junto al estado de la USB, y el aviso dice «Ya toca otra copia: si esta PC se descompone, lo que hay en ella se pierde».
3. **Advertencia y lista:** «La copia no va cifrada: quien tenga la USB puede leer todo» a `--text-body` y primero; los consejos, aparte y en pequeño. La lista lleva encabezados «Fecha», «Tipo» y «Tamaño».

## Imágenes de muestra

Ninguna.

## Pantallas

| Pantalla y estado | Ancho menor | Ancho mayor | Criterios |
|---|---|---|---|
| Respaldos · copia vencida y un renglón abierto | `candidatos/c2-respaldos.html` a 1366 | a 1920 | CA3, CA4, CA13 |
| Restaurar · confirmación | `candidatos/c2-restaurar.html` a 1366 | a 1920 | CA7 |
| Respaldos · copia al día | igual, sin aviso ámbar: «Al día» en `--color-success` | — | CA3 |
| Respaldos · nunca | «Nunca» en lugar de los días, con el aviso | — | CA3, CA6 |
| Respaldos · copiando | botón en `aria-busy` con «Copiando…»; las demás acciones, deshabilitadas | — | CA4 |
| Respaldos · terminada | mensaje de éxito con nombre y lugar de la copia y «Expulsa la USB desde Windows antes de retirarla» | — | CA4 |
| Respaldos · fallida | aviso de error: qué pasó, qué hacer y que la información sigue igual | — | CA5 |
| Respaldos · sin respaldos o con el diario fallido | «Aún no hay respaldos» · aviso ámbar con el motivo | — | CA2, CA3 |
| Respaldos y primer arranque · comprobando el archivo | el botón pulsado en `aria-busy` con «Comprobando el respaldo…»; lo demás, deshabilitado | — | CA7, CA10 |
| Marco · restaurando | la Barra y sus atajos no responden hasta terminar | — | CA8 |
| Restaurar · contraseña incorrecta, archivo rechazado, en curso | error junto a su campo · aviso de error sin abrir la confirmación · «Restaurando…» sin poder cancelar | — | CA7, CA8, CA9, CA12 |
| Primer arranque | «Crear administrador» conserva su hoja; al pie, tras una regla, «¿Ya usabas el programa en otra PC?» y el botón secundario «Restaurar un respaldo» `Alt+R` | — | CA10 |
| Restaurar en PC nueva | la hoja de Restaurar sin «Hoy hay» ni aviso de pérdida; pide nombre y contraseña de un administrador del respaldo. La espera de 5 minutos, como en la Entrada | — | CA10 |
| Entrada tras restaurar | la pantalla actual con el mensaje «Se restauró el respaldo del…» | — | CA8 |
| Catálogo · copia vencida | aviso de una línea sobre la hoja: cuándo fue la última y «Ir a Respaldos» `Alt+P` | — | CA2, CA6 |

Las pantallas sin candidato propio usan solo piezas de c2 y del sistema, y se miden con `evaluate.mjs` en su tarea.

## Componentes

- **Del sistema:** Barra, Hoja, Botón, Botón de renglón, Renglón elegible, Campo, `<kbd>`, Aviso, Mensajes.
- **Barra (cambia):** separaciones menores para admitir cuatro secciones a 1366 px; el nombre no se parte.
- **Renglón de respaldo:** variante del Renglón elegible: fecha y hora · tipo · tamaño; el elegido se abre con «Restaurar este respaldo».
- **Cuenta de restauración:** tabla «Hoy hay · Quedarán», hermana de la Cuenta del movimiento.

Atajos nuevos: `Alt+P` Respaldos · `Ctrl+U` copiar a USB · `Alt+R` restaurar · `Alt+A` restaurar
desde un archivo. Se conservan `Enter` y `Esc`.

## Cambios a incorporar al sistema

| Token, componente o regla | Modo | Valor (menor) | Valor (mayor) | Motivo |
|---|---|---|---|---|
| Barra de la app | fijo | separación `--space-4`; enlace `--space-2`; `<kbd>` `--space-1`; botones `--space-3`; nombre en una línea | — | Caben cuatro secciones a 1366 px |
| Componentes «Renglón de respaldo» y «Cuenta de restauración» | fijo | ver Componentes | — | Pantallas nuevas |

Ningún token nuevo. **Límite conocido:** la barra ya no admite una quinta sección a 1366 px; el
objetivo 3 (Mostrador) debe replantear la navegación.

## Movimiento

Ninguno nuevo. Solo la respuesta de los controles del sistema (`--duration-fast`).

## Accesibilidad

- **Contraste y foco:** medidos por `evaluate.mjs` (G-contraste, G-foco) en las dos páginas.
- **Teclado:** al abrir Respaldos, el foco va al título; los respaldos son radios en un `fieldset` (↑ ↓). En Restaurar, el foco va a la contraseña y `Esc` vuelve al mismo renglón.
- **Avisos:** «Copiando…», «Restaurando…» y el resultado, en la región `role="status"`; las fallas, en `role="alert"`.
- **Lector de pantalla:** «Hace 9 días» se lee con su fecha; la tabla lleva encabezados de fila y columna.

## Decisiones

| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-23 | diseño | Criterios de la 005 | K1–K9, dos pantallas a 1366 y 1920 px, rúbrica por defecto | usuario (al aprobar la spec) |
| 2026-12-23 | implícita | `G-sin-js` en una app de escritorio | Desactivada también aquí | `docs/specs/002-usuarios-sesion/design.md` → Decisiones |
| 2026-12-23 | diseño | Confirmar en diálogo o en pantalla | Pantalla propia: hay que comparar, leer y escribir la contraseña | /design-spec 005 (c2) |
| 2026-12-23 | diseño | Botón «Restaurar» | Primario, no de peligro: la información actual se guarda antes | /design-spec 005 (c2) |
| 2026-12-23 | diseño | Observaciones del evaluador sobre c2 | Se aplican al construir (ver "Pendiente del evaluador") | /design-spec 005 |
| 2026-12-23 | supuesto | Fechas, personas y cantidades de los bocetos | Datos de ejemplo rotulados; no son del cliente | /design-spec |
| 2026-12-23 | diseño | Aprobación del acta | `design.md` aprobado con `c2` y las correcciones de "Pendiente del evaluador" | usuario |
| 2026-12-23 | refinado | Estados que faltaban y mensaje al terminar la copia | «Comprobando el respaldo…», marco en pausa y «Expulsa la USB…» | /analyze A12, A13 y plan |
