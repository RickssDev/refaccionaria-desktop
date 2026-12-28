---
id: 006
slug: colores-marca
status: released
released: v0.7.0 (2026-12-28)
created: 2026-12-24
extends: [001, 002, 003, 004, 005]
---

# 006 · Colores de la marca en el programa

## Problema
El programa usa crema y azul, colores elegidos cuando el negocio aún no tenía marca que mostrar. El
cliente ya tiene logo y la tienda web se está rediseñando con sus colores. Las dos propuestas son para el
mismo negocio, pero hoy parecen de empresas distintas. El usuario pidió usar esos colores también aquí.

## Historias de usuario
- Como dueño del negocio, quiero que el programa use los colores de mi marca para reconocerlo como mío y
  parte de lo mismo que mi tienda en línea.
- Como empleado de mostrador, quiero que todo siga en su lugar y con las mismas teclas para no volver a
  aprender el programa.
- Como administrador, quiero distinguir de un vistazo un botón, un error y una pieza agotada para no
  equivocarme con prisa.

## Criterios de aceptación
- [x] CA1 · Dada cualquier pantalla del programa, cuando se abre, entonces usa la paleta nueva: fondo
  blanco, barra negra, rojo para la acción principal, y naranja y amarillo para detalles. No queda crema ni
  azul en ninguna pantalla, ventana de confirmación, aviso ni estado.
- [x] CA2 · Dada la barra de arriba, cuando hay alguien dentro, entonces es negra, se leen la marca, las
  secciones con sus teclas, el nombre, el rol, «Mi contraseña» y «Salir», y se distingue la sección actual
  también sin ver el color. Las cuatro secciones del administrador siguen cabiendo en una línea a 1366 px.
- [x] CA3 · Dada una pantalla con acciones, cuando se muestra, entonces la principal es roja y es la única
  así en su zona. Las que quitan o desactivan algo se distinguen de ella por su forma y su texto, no solo
  por el tono.
- [x] CA4 · Dado un renglón elegido (perfil, pieza, usuario o respaldo), cuando se ve junto a los demás,
  entonces se nota cuál es y no parece un error: no lleva rojo.
- [x] CA5 · Dado un error, un aviso, una confirmación o un estado («Agotado», «Por surtir», «Sin contar»,
  «Desactivado», «En espera»), cuando se muestra, entonces se entiende por su texto sin depender del color.
  Los errores llevan además un ícono, para no confundirse con la acción principal.
- [x] CA6 · Dada cualquier pantalla de las specs 001 a 005 a 1366 × 768 y a 1920 × 1080 px, cuando se usa
  con los colores nuevos, entonces tiene los mismos datos, textos, orden y teclas que antes, y nada que
  antes se veía sin desplazarse deja de verse.
- [x] CA7 · Dado el programa, cuando se ve su ícono en la ventana, la barra de tareas o el instalador,
  entonces lleva los colores nuevos y se reconoce a 16 px. Al abrir, la ventana no parpadea en crema.
- [x] CA8 · Dadas la paleta de este programa y la de la tienda web ya aprobada, cuando se comparan,
  entonces el blanco, el negro, el rojo, el naranja, el amarillo y los colores de error, aviso y
  confirmación tienen los mismos valores.
- [x] CA9 · Dada una persona que recorre el programa con el teclado, cuando avanza por los controles,
  entonces siempre ve en cuál está, tanto sobre blanco como sobre la barra negra.

## Fuera de alcance
- Mover, agregar o quitar pantallas, datos, botones o teclas.
- El nombre y el logo del negocio: sigue «Refaccionaria» con la «R» provisional.
- Fotos de piezas, banners y tarjetas como los de la tienda web: aquí se trabaja con renglones.
- Replantear la barra para una quinta sección: es parte del mostrador.
- La nota impresa y sus colores (la impresora térmica es de un solo color).
- Modo oscuro y elegir colores desde el programa.
- Cambiar la tienda web: tiene su propia spec 006 en su repositorio.

## Seguridad y privacidad
No aplica: solo cambia el aspecto. No toca datos, permisos, contraseñas ni entradas nuevas, y todo lo que
hoy se rechaza o se registra sigue igual (CA6).

## Diseño
Rediseño de color de todas las pantallas: `/design-spec 006` genera los candidatos. Sistema actual:
[docs/design/system.md](../../design/system.md). Diseño: [design.md](design.md).

**Qué debe sentir quien lo usa:** que es el programa de su negocio y que sabe usarlo desde el primer día.

**De dónde salen los colores:** del logo del negocio, medidos en la spec 006 de la tienda web: negro
`#010102`, rojo `#D43F3B`, coral `#E96A47`, naranja `#F6AE4D` y amarillo `#F5DA83`. Los tonos finales son
los que apruebe el usuario en la web.

**Qué debe lograr cada pantalla:** lo mismo que hoy. En el mostrador, lo que más pesa a la vista es el
buscador y el renglón elegido, no la barra.

**Pantallas:** arranque y su falla, primer administrador, entrada, contraseña nueva, catálogo con y sin
moto, ficha, alta y edición, motos y categorías, entrada y ajuste de mercancía, historial, usuarios,
bitácora, respaldos, restaurar y las ventanas de confirmación.

**Qué debe diseñarse:** barra negra, renglón elegido, botones (principal, secundario, de renglón y
peligro), errores con ícono, avisos, existencias, foco sobre blanco y sobre negro, e ícono del programa.

**Documentos que cambian con aprobación del usuario:** el sistema de diseño, la dirección creativa y el
brief, que pedían papel crema, azul de sello y evitar el negro con rojo.

## Criterios de diseño
Modo: operar · umbral 80 · mínimo por punto 3 · presupuesto 5 candidatos. Se miden a 1366 y 1920 px el
**catálogo**, la **entrada** y **respaldos**; las demás pantallas, ya construidas.

| ID | Qué se mide | Objetivo | Sale de |
|---|---|---|---|
| K1 | Barra del administrador | «Catálogo», «Usuarios», «Bitácora», «Respaldos» y «Salir» visibles en una línea | CA2 |
| K2 | Catálogo: primera pantalla | el buscador, sus filtros y el renglón elegido con sus acciones, sin desplazarse | CA6 |
| K3 | Entrada: acción principal | «Entrar» visible sin desplazarse | CA3, CA6 |
| K4 | Respaldos: acción principal | «Copiar a USB» y la fecha de la última copia, sin desplazarse | CA3, CA6 |
| K5 | Colores anteriores | 0 apariciones de `#F5EFE3`, `#FFFDF7` y `#1F45A0` en pantallas e ícono | CA1, CA7 |
| K6 | Medidas ya aprobadas | pasan los criterios de diseño de las specs 002 a 005 con la paleta nueva | CA6 |
| K7 | Titulares | ≤ 2 líneas | criterios §4 |
| K8 | Estabilidad visual | CLS ≤ 0.1 | criterios §4 |
| K9 | Fuentes de marca | las del sistema, cargadas | P22 |
| K10 | Imágenes de muestra | 0 | criterios §7 |

Puertas: las de `design-spec/references/criterios.md` §2, con contraste 4.5:1. Rúbrica: pesos por defecto.

A las tareas (no se miden en un boceto estático): errores y estados (CA5) · ícono a 16 px y apertura sin
parpadeo (CA7) · igualdad con la web (CA8) · recorrido con teclado (CA9).

## Requisitos no funcionales
- Accesibilidad WCAG 2.2 AA: texto a 4.5:1; bordes de control, íconos y foco a 3:1, sobre blanco y sobre
  negro (P21).
- El programa abre y responde igual de rápido: se mantienen los límites de las specs 001 y 003.
- Sin red (P12) y sin costo: ninguna fuente ni recurso de pago (P18).
- Volver a la versión anterior no exige restaurar nada: no cambian los datos guardados.

## Preguntas abiertas
Ninguna.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-24 | contradicción | El brief y la dirección creativa piden crema y azul, y evitar el negro con rojo; el usuario pide los colores del logo | Colores del logo, los mismos que la tienda web, porque las dos propuestas son para el mismo cliente | usuario |
| 2026-12-24 | implícita | ¿Tema claro u oscuro? | Claro: fondo blanco, barra negra y botones rojos, como eligió el usuario para la web | `refaccionaria-web/docs/specs/006-rediseno-visual/spec.md` |
| 2026-12-24 | implícita | ¿Nombre y logo del negocio? | No, solo sus colores, como en la web | `refaccionaria-web/docs/specs/006-rediseno-visual/spec.md` |
| 2026-12-24 | implícita | ¿Compartir los colores entre los dos proyectos? | Cada uno guarda su copia; se comprueba que coincidan (CA8) | `docs/adr/0003-repos-separados.md` |
| 2026-12-24 | supuesto | ¿También se reacomodan las pantallas? | No: el usuario pidió los colores. Lo aprendido con el acomodo actual se conserva | /specify |
| 2026-12-24 | supuesto | ¿En qué versión? | En una posterior a la 0.5.0, que ya está revisada | /specify |
| 2026-12-24 | supuesto | ¿Antes o después del mostrador? | Antes, para que las pantallas nuevas nazcan con estos colores | /specify |
| 2026-12-24 | supuesto | ¿Dividirla, si modifica cinco specs? | Una sola: con dos paletas a la vez el programa se vería a medias | /specify |
| 2026-12-24 | supuesto | ¿La letra de los títulos de la web? | La decide `/design-spec`; códigos y precios conservan una letra que distingue 0/O y 1/l/I | `docs/design/brief.md` |
| 2026-12-24 | diseño | Ciclo de candidatos | c2 aceptado: 85 en Catálogo, 86 en Entrada y 85 en Respaldos | /design-spec · design.md |

## Notas para /plan
- Todos los colores salen ya de un solo archivo; fuera de él solo los llevan el color inicial de la ventana,
  el generador del ícono y una prueba de estilo.
- El azul hoy significa cinco cosas (acción, sección actual, elegido, foco y marca) y en la paleta nueva no
  pueden compartir color: el rojo queda para la acción.
- 004 y 005 usan el color de error para «Agotado» y para los avisos de falla: revisar contra CA5.
- Deuda que toca lo mismo: 001/R16, 001/R17, 002/R29 y 004/R15.
- Los valores vigentes de la web están en su `design.md`, todavía sin aprobar; se copian cuando lo esté.

## Historial
| Fecha | Cambio | Motivo |
|---|---|---|
| 2026-12-24 | Creada en `draft` | /specify, petición del usuario |
| 2026-12-24 | Aprobada | usuario |
| 2026-12-28 | Liberada en v0.7.0 | /release |
