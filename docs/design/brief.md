---
created: 2026-12-03
options: 3
---

# Brief de diseño de Refaccionaria

Respuestas de la entrevista de diseño de `/init` (Ronda 4b). Lo usan los candidatos y
`creative-direction.md`; no se edita después de elegir (los cambios van al sistema).

## Objetivo
Que quien llega encuentre **la pieza correcta para su moto** y confíe en el precio y en la
compatibilidad sin preguntar. Debe sentirse como un mostrador honesto: cuenta clara, pieza
correcta. En el mostrador (escritorio), que el empleado cobre rápido y sin errores con el teclado.

## Público y contexto de uso
- Tienda web: motociclistas en México (repartidores, trabajadores, aficionados), sobre todo desde
  celular Android con datos prepagados, a veces al sol, con una mano y prisa (`nicho.md`).
- Mostrador: admin y hasta 2 empleados en una PC con teclado, en interior, atendiendo a un cliente.

## Marca y color
Colores del logo del cliente: negro, rojo, coral, naranja y amarillo (petición del usuario, 2026-12-24, spec 006;
sustituye a "sin paleta" y a "evitar negro con rojo o naranja", 2026-12-03). El nombre y el logo del negocio no se
usan todavía: logotipo tipográfico provisional "Refaccionaria" y monograma provisional. Sigue fuera la estética
"racing": cromo, velocidad y letra itálica.

## Tipografía y modo
Solo modo claro (mejor al sol y coherente con el ticket impreso) (decisión del usuario, 2026-12-03).
Letra muy legible en pantallas pequeñas y con cifras y códigos inequívocos (0/O, 1/l/I, 5/S).

## Nicho
Investigación en `nicho.md` (completa); territorio elegido: **A · Remisión — "Cuenta clara, pieza correcta"**.

## Referencias
- Gustan: RevZilla (selector de moto y compatibilidad en la ficha), McMaster-Carr (búsqueda por número de parte, sin ruido), Mercado Libre MX (precio y envío donde el público los espera).
- No gustan: catálogos sin compatibilidad (Walmart MX refacciones); cromo y velocidad.

## Concepto firma y clichés del sector
- Concepto firma: el número de parte y la compatibilidad se leen como renglones de una nota de
  remisión; el carrito es literalmente una nota con total al pie, y el ticket del mostrador es la
  misma pieza impresa.
- Clichés del sector a evitar: cromo y velocidad, fotos recortadas sobre blanco, rejilla de
  tarjetas iguales con "Comprar", letra itálica de velocidad, banners de ofertas.

## Movimiento y densidad
Movimiento solo como respuesta en controles (agregar a la nota, foco, confirmaciones); nada de
entradas ni escenas (decisión del usuario, 2026-12-03). Densidad media en la tienda, alta en el
mostrador y los paneles.

## Librería de componentes
Ninguna decidida; componentes propios sobre tokens (se revisa en la spec 001).

## Criterios de diseño
Modo de la pantalla principal: **persuadir** (portada de la tienda) · umbral 80 · mínimo por
punto 3 · presupuesto 5 candidatos. Detalle en `criterios.json`.

| ID | Qué se mide | Objetivo | Sale de |
|---|---|---|---|
| K1 | Acción principal (buscar la pieza) en la primera pantalla | "Buscar refacción" visible entero a 390 y 1440 px | brief · objetivo |
| K2 | Qué es y cómo elegir la moto en la primera pantalla | "Refaccionaria" y "Elige tu moto" a la vista | brief · nicho (convención del sector) |
| K3 | Promesas reales del negocio presentes | "Envío gratis en zona centro", "Paga con tarjeta o en efectivo en tienda", "Escríbenos por WhatsApp" | requisitos del cliente |
| K4 | Orden: buscar antes que el catálogo | "Buscar refacción" → "Lo que más se pide" → "Envío gratis en zona centro" | brief |
| K5 | JavaScript de la ruta | ≤ 100 KB | propuesta web (docs/seo.md de refaccionaria-web) |
| K6 | Peso de la primera visita | ≤ 450 KB (fuentes incrustadas incluidas) | nicho: datos móviles |
| K7 | Estabilidad visual | CLS ≤ 0.1 | criterios §4 |
| K8 | Titulares | ≤ 3 líneas | criterios §4 |
| K9 | Fuentes de marca cargadas | Atkinson Hyperlegible Next y Mono | §2.4 tipografía |
| K10 | Imágenes de muestra | 0 | criterios §7 (no hay fotos propias; se dibuja) |

Puertas: todas las de `criterios.md` §2, con contraste 4.5:1 y toque 44 px (P21).
Rúbrica: pesos por defecto (jerarquía 25, primera pantalla 25, sistema 20, lectura 15, plantilla 15).

## Contenido real para los candidatos
- Nombre: "Refaccionaria" (provisional). Taller de motos y cuatrimotos.
- Categorías del cliente: llantas, balatas, baleros, aceites, piezas de motor, tornillería.
- Marcas de moto para el selector: Italika, Honda, Yamaha, Suzuki, Vento, Bajaj (datos de prueba).
- Productos de prueba realistas (marcados como datos de prueba, no precios del cliente):
  Balatas delanteras · Italika FT150 2019–2024 · nº de parte BD-FT150 · $185.00;
  Balero de rueda 6204-2RS · universal · $95.00; Llanta 90/90-18 · $890.00;
  Aceite 20W-50 4T 1 L · $165.00.
- Promesas del cliente: envío gratis en zona centro; fuera, costo según zona; pago con tarjeta
  (Mercado Pago) o en efectivo en tienda con ticket; chatbot y WhatsApp para dudas.
- Sin dirección, teléfono ni horario reales todavía: no se inventan; se muestran como
  "Dirección del taller (pendiente)".

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-03 | implícita | Nivel WCAG y contraste mínimo | WCAG 2.2 AA, 4.5:1 | docs/constitution.md (P21) |
| 2026-12-03 | implícita | Objetivo de toque | 44 px | docs/constitution.md (P21) · criterios §2 |
| 2026-12-03 | implícita | JS por ruta pública | ≤ 100 KB | docs/seo.md |
| 2026-12-03 | diseño | Territorio de identidad | A · Remisión | usuario |
| 2026-12-03 | diseño | Modo y movimiento | Solo claro; movimiento solo como respuesta en controles | usuario |
| 2026-12-03 | diseño | Marca | Sin logo ni paleta; logotipo y monograma provisionales | usuario |
| 2026-12-03 | supuesto | Pantalla principal del ciclo | Portada de la tienda (persuadir); el mostrador se muestra en el visor como segunda pantalla | /design-spec |
| 2026-12-03 | supuesto | Imágenes | Sin fotos propias: piezas dibujadas en línea (`dibujada`), sin fotos de muestra | /design-spec |
