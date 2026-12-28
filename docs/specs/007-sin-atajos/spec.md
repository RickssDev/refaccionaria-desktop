---
id: 007
slug: sin-atajos
status: released
released: v0.7.0 (2026-12-28)
created: 2026-12-28
extends: [002, 003, 004, 005, 006]
---

# 007 · Programa sin atajos de teclado

## Problema
Casi todos los botones, campos y secciones llevan escrito su atajo («Ctrl+N», «F2», «Alt+P»). Al probar la
versión 0.6.0 el usuario dijo que estorban mucho a la vista y que nunca los usará. Además, «Agregar producto»
solo lleva color mientras el catálogo está vacío: con la primera pieza queda en blanco y deja de encontrarse.

## Historias de usuario
- Como empleado de mostrador, quiero ver solo el nombre de cada botón para encontrar rápido lo que busco.
- Como administrador, quiero que ninguna combinación de teclas haga algo por su cuenta para no activar nada
  sin querer.
- Como administrador, quiero que «Agregar producto» tenga siempre color para ubicarlo de inmediato.

## Criterios de aceptación
- [x] CA1 · Dada cualquier pantalla, ventana de confirmación o aviso, cuando se muestra, entonces no aparece
  ninguna indicación de teclas: ni en botones, campos o secciones, ni en textos de ayuda («↑ ↓ elegir»), ni
  anunciada al lector de pantalla.
- [x] CA2 · Dada cualquier pantalla, cuando se pulsa una combinación que antes era atajo (con Ctrl o Alt, F2 a
  F8, Supr, o Esc para salir de una pantalla), entonces el programa no hace nada con ella.
- [x] CA3 · Dada cada acción que tenía atajo, cuando se busca con el ratón, entonces tiene su botón, campo o
  sección a la vista, con los mismos permisos que antes. Agregar un modelo de moto desde el formulario de un
  producto, que solo se podía con teclas, tiene su botón.
- [x] CA4 · Dado el catálogo, con o sin piezas y con cualquier filtro, cuando se muestra, entonces «Agregar
  producto» lleva el color de la acción principal y ningún otro botón de esa pantalla lo lleva.
- [x] CA5 · Dada una persona que usa solo el teclado, cuando recorre el programa, entonces lo básico sigue
  igual: Tab avanza, Enter o Espacio activan, las flechas eligen en una lista, Enter envía un formulario o
  busca, y Esc cierra una ventana de confirmación o una lista desplegada.
- [x] CA6 · Dada cualquier pantalla a 1366 × 768 y a 1920 × 1080 px, cuando se quitan las indicaciones,
  entonces conserva sus datos, orden y colores, y nada que se veía sin desplazarse deja de verse. En Entrada y
  ajuste de mercancía, «Guardar» se ve completo sin desplazarse, también a 1366 × 768.

## Fuera de alcance
- Quitar el uso básico del teclado (CA5): hace falta para escribir, para un lector de códigos de barras y
  para quien no puede usar ratón.
- Una opción para mostrar u ocultar los atajos: se eliminan.
- Reacomodar pantallas o cambiar otros colores.
- La tienda web.

## Seguridad y privacidad
No aplica: no cambian datos, permisos ni entradas. Quitar un atajo no quita la comprobación de permisos de su
acción (CA3).

## Diseño
Las mismas pantallas, sin las indicaciones de teclas: [sistema de diseño](../../design/system.md) · [design.md](design.md). Lo nuevo
es el botón para agregar un modelo de moto, el color fijo de «Agregar producto» y los motivos de Entrada en una línea.

**Qué debe sentir quien lo usa:** que la pantalla está limpia y que cada botón dice solo lo que hace.

## Criterios de diseño
Se conservan los de las specs 002 a 006, salvo la parte que pedía el atajo a la vista.

## Requisitos no funcionales
- Accesibilidad WCAG 2.2 AA (P21): todo se puede hacer con teclado y con ratón.
- Mismos límites de velocidad, sin red ni dependencias nuevas, sin cambios en los datos guardados.

## Preguntas abiertas
Ninguna.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-28 | contradicción | La constitución (P21) y las specs 002 a 005 exigen atajos visibles; el usuario pide eliminarlos | Eliminarlos, a la vista y en el código. P21 se enmienda (versión 2.0.0): se conserva la accesibilidad con teclado y se quita la exigencia de atajos | usuario; la enmienda se aplica al aprobar esta spec |
| 2026-12-28 | brecha | ¿«Agregar producto» siempre con color? | Sí, el mismo que hoy lleva con el catálogo vacío | usuario |
| 2026-12-28 | supuesto | ¿También Tab, Enter, flechas y Esc en ventanas? | Se conservan, sin mostrarlos: no son atajos, son el uso normal del teclado | /specify |
| 2026-12-28 | brecha | «Guardar» quedaba cortado en Entrada y se aceptó porque existía `Ctrl+G` (roadmap, 004) | Entra en esta spec (CA6), aprobado junto con el plan | usuario |
| 2026-12-28 | supuesto | ¿En qué versión? | En la que se entregue al taller, que así recibe el programa ya sin atajos | /specify |

## Notas para /plan
- Reemplaza la parte de atajos de 002 CA4 y CA12, y 003 CA1.
- Los e2e navegan con atajos: pasan a usar botones, sin perder lo que comprueban.

## Historial
| Fecha | Cambio | Motivo |
|---|---|---|
| 2026-12-28 | Creada en `draft` | /specify, petición del usuario tras probar la 0.6.0 |
| 2026-12-28 | Aprobada, con la enmienda de P21 | usuario |
| 2026-12-28 | Liberada en v0.7.0 | /release |
