---
spec: 001-proyecto-base
status: approved         # draft | approved (solo el usuario aprueba)
exploration: none        # sin ciclo de candidatos: pantalla provisional (decisión del usuario)
threshold: 80
floor: 3
budget: 0
accepted: none
score: 0
system_version: 1.0.0
created: 2026-12-04
updated: 2026-12-09
---

# Diseño · 001 Proyecto base

Hecho con `/design-spec 001` sobre `docs/design/system.md`, en versión ligera. Criterios en la
spec ("Criterios de diseño").

## Candidatos

Ninguno. Sin ciclo (ver Resultado).

## Resultado

**Sin diseño nuevo.** La spec solo pide una pantalla provisional que confirme que la app arrancó
(nombre, versión y estado de la base) o que explique por qué no puede operar (CA5). No es una
pantalla del negocio y se sustituye en el objetivo 2, donde el marco de la app sí pasa por el
ciclo de candidatos a 1366 y 1920 px. Por decisión del usuario (2026-12-04) se compone con
componentes ya aceptados del sistema, sin candidatos ni rúbrica. Lo que sí se comprueba en
`/implement` y `/review` son los KPI de la spec:

| KPI | Objetivo | Cómo se comprueba |
|---|---|---|
| K1 · Nombre, versión y estado a la vista (CA1) | sin desplazamiento a 1366×768 y 1920×1080 | test e2e con captura en ambos tamaños |
| K2 · Estilos con valores literales (P22) | 0 | lint de estilos |
| K3 · Recursos desde fuera del equipo (CA2, P12) | 0 | test e2e con la red bloqueada; fuentes cargadas (no las de respaldo) |
| K4 · Violaciones serias o críticas de accesibilidad (P21) | 0 | axe en los tres estados |

## Imágenes de muestra

Ninguna.

## Pantallas

Una sola ventana, sin menú ni navegación. Contenido centrado en la ventana sobre `--color-bg`,
dentro de una **hoja** (`--color-surface`, borde `--border-width` `--color-border`,
`--radius-lg`, `--shadow-1`, padding `--space-6`/`--space-7`) de ancho `--measure`. La hoja **no**
lleva remate dentado: no es una nota (regla de uso del sistema).

Contenido de la hoja, de arriba abajo:
1. **Marca:** monograma provisional "R" (dibujo del sistema, 48 px) + "Refaccionaria" en
   `--text-h1`, Atkinson Next 700, `--color-text`. Es el único `h1`.
2. **Versión:** "Versión 0.1.0" en `--text-small`, `--color-text-muted`; el número en `--font-mono`.
3. Regla de 2 px `--color-text` (encabezado de hoja).
4. **Estado de la base** (aviso del sistema, ver estados).

| Pantalla y estado | Ancho menor | Ancho mayor | Contenido del estado | Criterios |
|---|---|---|---|---|
| Arranque · preparando | 1366×768 | 1920×1080 | Aviso informativo `aria-busy`: "Preparando la información…" | CA1 |
| Arranque · lista | 1366×768 | 1920×1080 | Aviso de éxito (`role="status"`, `--color-success` con texto): "Base lista · esquema **N**" (N en mono) | CA1, CA3, CA4 |
| Arranque · no se pudo iniciar | 1366×768 | 1920×1080 | Aviso de error (`role="alert"`) cuando el estado no llega (error del main o llamada rechazada): título "No se pudo iniciar Refaccionaria"; texto "Cierra el programa y vuelve a abrirlo. Si se repite, comunícate con soporte."; "Código: **<operationId>**" (en `--font-mono`; se omite si no hay código). Botón primario **"Cerrar Refaccionaria"** con `<kbd>Esc</kbd>` y foco inicial | CA1, CA5 |
| Arranque · error de actualización | 1366×768 | 1920×1080 | Aviso de error (`role="alert"`): título "No se pudo actualizar la información"; texto "Tus datos no se modificaron. Hay un respaldo en:" + ruta de la carpeta en `--font-mono` con corte de línea permitido; "Comunícate con soporte antes de volver a abrir el programa." Si el respaldo no se pudo crear, en lugar de la ruta y esa frase: "Tus datos no se modificaron." + "No se pudo crear un respaldo. No uses el programa y comunícate con soporte." Botón primario **"Cerrar Refaccionaria"** con atajo visible `<kbd>Esc</kbd>` | CA5 |

En 1920×1080 la hoja conserva su ancho (`--measure`); no crece.

## Componentes

- **Del sistema:** Hoja de remisión (sin remate dentado ni folio) · Aviso (informativo, éxito,
  error) · Botón primario con `<kbd>` (reposo, hover, foco, activo) · monograma provisional.
- **Exclusivos de esta pantalla:** ninguno.

## Cambios a incorporar al sistema

| Token, componente o regla | Modo | Valor (menor) | Valor (mayor) | Motivo |
|---|---|---|---|---|
| `icon.ico` (16, 32, 48, 256 px) en "Marca en el navegador y al compartir → Íconos" | fijo | rasterizado del monograma provisional sobre `--color-bg` | — | ícono de ventana, barra de tareas e instalador (CA11, CA12); el sistema lo marca como "pendiente" |

## Movimiento

Ninguno. Solo la respuesta del botón (`--duration-fast`); 0 con movimiento reducido.

## Accesibilidad

- **Contraste y foco:** solo tokens del sistema con contraste declarado; anillo de foco de 3 px.
- **Encabezados y estructura:** un `h1` ("Refaccionaria"); el estado es una región viva
  (`status` o `alert`) para lectores de pantalla.
- **Teclado:** en estado de error el foco inicia en "Cerrar Refaccionaria" y `Esc` cierra (en los dos estados de error); en los
  demás estados no hay elementos enfocables.
- **Decorativos ocultos:** el monograma lleva `aria-hidden="true"`; el nombre está en texto.
- **Idioma:** `lang="es-MX"`.

## Decisiones

| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-04 | diseño | ¿Ciclo de candidatos para la pantalla provisional? | No: `exploration: none`; se compone con componentes aceptados del sistema | usuario |
| 2026-12-04 | implícita | Fuentes | Atkinson Hyperlegible Next y Mono autoalojadas (subconjunto latino woff2) | docs/design/system.md → Tipografía |
| 2026-12-04 | implícita | Remate dentado en la hoja | No: solo en hojas que son una nota | docs/design/system.md → Reglas de uso |
| 2026-12-04 | supuesto | Tamaños de medición | 1366×768 y 1920×1080 (anchos de `design.widths` con su alto habitual) | /design-spec |
| 2026-12-04 | supuesto | Acción en el estado de error | Solo "Cerrar Refaccionaria" (`Esc`); la spec pide no permitir operar | /design-spec · spec CA5 |
| 2026-12-04 | supuesto | Ícono de la app | `icon.ico` desde el monograma provisional hasta que haya logo | /design-spec · docs/design/brief.md |
| 2026-12-09 | refinado | ¿Qué ve el usuario si el estado no llega (review R3)? | Estado «No se pudo iniciar Refaccionaria» con el código de operación y «Cerrar Refaccionaria» (`Esc`), con los mismos componentes que el error de actualización | /review R3 · usuario |
| 2026-12-09 | refinado | ¿Qué dice el error de actualización si el respaldo no se pudo crear (review R5)? | No se muestra ruta: «No se pudo crear un respaldo. No uses el programa y comunícate con soporte.» | /review R5 · usuario |
