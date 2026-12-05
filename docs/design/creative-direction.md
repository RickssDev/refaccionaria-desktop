# Dirección creativa de Refaccionaria

Decisiones fijadas con el usuario a partir de `brief.md`. Cambiarlas requiere petición explícita;
las skills la leen antes de diseñar cualquier pantalla.

## Estética
- Mostrador honesto: papel, tinta y un sello; nada de cromo ni velocidad.
- Datos de la pieza (número de parte, medida, compatibilidad) como protagonistas, alineados en renglones.
- Una sola señal de color, usada como el sello de "pagado" en una nota.
- Referencias de sensación: McMaster-Carr (sobriedad, búsqueda primero, tablas que se leen de un
  vistazo); RevZilla (compatibilidad "le queda a tu moto" visible en la ficha); una nota de
  remisión de papelería mexicana (renglones, folio, total al pie).

## Identidad
- Territorio: A · Remisión — "Cuenta clara, pieza correcta" (`nicho.md` → Elección).
- Materiales del oficio que lo sostienen: nota de remisión, ticket térmico, sello de goma, etiqueta de anaquel.
- Tono de textos e imagen: directo, de mostrador, de usted a tú sin jerga de marketing ("Le queda a tu Italika FT150", no "¡Ofertas increíbles!").

## Concepto firma
Cada producto es un **renglón de remisión**: cantidad, número de parte, descripción con la moto
que le queda, importe. El carrito es la nota completa con folio y total al pie; el ticket térmico
del mostrador repite la misma composición impresa.

## Color y tipografía
- Fondo papel crema, tinta casi negra y un azul de sello como color de acción y de estado "pagado".
- Atkinson Hyperlegible Next para todo el texto (legibilidad en pantallas chicas y al sol;
  distingue 0/O e I/l/1); Atkinson Hyperlegible Mono solo para datos: número de parte, medidas,
  folios, importes en columnas y el ticket.

## Modo de las pantallas
- persuadir: portada de la tienda, ficha de producto, landing.
- operar: mostrador (venta), inventario, paneles admin/empleado/cliente, carrito y checkout.
- leer: aviso de privacidad, ayuda.

## Movimiento
- Intensidad: respuesta en controles.
- Carácter: físico y breve; el renglón se añade a la nota al agregar una pieza (≤ 250 ms); reglas de `design-spec/references/movimiento.md`.

## Superficies y fondos
- Claro: uso al sol (celular) y en interior (mostrador); el ticket impreso es claro.
- Papel crema liso; la nota (carrito, ticket, ficha) como hoja blanca con borde de renglones y
  remate perforado/dentado abajo; separadores como líneas de renglón.
- Recursos de marca disponibles: ninguno (sin logo ni fotos); piezas dibujadas en línea fina.
- Cambios entre secciones y separadores: línea de renglón doble (como el total de una nota).
- Tratamiento de imagen: fotos de producto sin recorte, sobre superficie real, cuando existan.

## Recursos propios
- El renglón de remisión, el folio, el sello azul "le queda a tu moto" / "pagado", el borde dentado del ticket.

## Prioridades ante conflicto
- Accesibilidad y rendimiento ganan sobre cualquier efecto visual.
- Con `prefers-reduced-motion: reduce`, versión estática igual de cuidada.
- En táctil, los efectos que dependen del cursor tienen alternativa.
