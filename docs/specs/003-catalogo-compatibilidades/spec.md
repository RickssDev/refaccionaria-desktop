---
id: 003
slug: catalogo-compatibilidades
status: released
released: v0.4.1 (2026-12-23)
created: 2026-12-21
extends: [002]
---

# 003 · Catálogo y compatibilidades

## Problema
El programa ya sabe quién lo usa, pero no tiene productos: en el mostrador no se puede consultar
qué pieza le queda a una moto, cuánto cuesta ni en qué anaquel está, y la respuesta depende de la
memoria de quien atiende. Sin catálogo tampoco pueden existir las existencias (spec 004) ni la
venta de mostrador (objetivo 3). Esta spec crea los productos, la lista de motos y cuatrimotos, y
la relación entre ambos.

## Historias de usuario
- Como empleado o administrador, quiero encontrar una pieza por código, nº de parte, medida o nombre sin soltar el teclado para responderle al cliente de inmediato.
- Como empleado o administrador, quiero ver solo las piezas que le quedan a una moto o cuatrimoto (marca, modelo y año) para no vender una que no sirve.
- Como administrador, quiero dar de alta y editar productos rápido, también a partir de uno parecido, para cargar el catálogo a mano.
- Como administrador, quiero registrar motos, cuatrimotos y en qué años le queda cada pieza para que la compatibilidad no dependa de la memoria.
- Como administrador, quiero desactivar lo que ya no manejo y ver quién cambió un precio para confiar en el catálogo.

## Criterios de aceptación
- [x] CA1 · Dado un usuario con sesión, cuando abre «Catálogo» desde el marco (opción y atajo visibles para los dos roles), entonces ve los productos activos ordenados por nombre, en grupos de 50 con forma de ver más; cada renglón muestra código, nombre, nº de parte, medida, compatibilidad (o «Universal»), ubicación y precio. Si no hay productos, ve «Aún no hay productos» y, solo el administrador, la acción para agregar el primero.
- [x] CA2 · Dado el catálogo, cuando se busca un texto, entonces aparecen los productos cuyo código, nº de parte, medida, nombre o marca de la pieza contienen todas las palabras escritas, sin importar mayúsculas, acentos, guiones, diagonales ni espacios («bd ft150» encuentra BD-FT150; «909018» encuentra 90/90-18); primero va la coincidencia exacta de código, luego la de nº de parte y después el resto por nombre. Sin resultados se muestra «No encontramos «<texto>»»; al borrar el texto vuelve la lista completa.
- [x] CA3 · Dada una moto o cuatrimoto elegida (marca, modelo y, si se sabe, año), cuando se filtra por ella, entonces se ven solo los productos registrados para ese modelo en ese año (en cualquier año si no se indica) más los universales, marcados como tales y al final; el filtro se combina con la búsqueda y con la categoría, siempre se ve cuál está puesto y se quita con teclado.
- [x] CA4 · Dado un producto, cuando un usuario abre su ficha, entonces ve código, nombre, nº de parte, marca de la pieza, categoría, medida, ubicación, notas, precio, costo (o «Sin costo») y todas sus motos y cuatrimotos compatibles con sus años, o «Universal»; si no tiene compatibilidades ni es universal, dice «Compatibilidad sin registrar». El empleado ve lo mismo sin acciones para modificar.
- [x] CA5 · Dado un administrador, cuando da de alta un producto, entonces son obligatorios nombre, categoría, código y precio; el programa propone un código consecutivo que se puede cambiar; al guardar, el producto aparece en el catálogo y se puede capturar otro enseguida. Un código ya usado, también por un producto inactivo o que solo difiera en mayúsculas, acentos, espacios o signos («1/2» y «12» cuentan como el mismo), se rechaza diciendo qué producto lo tiene; un nº de parte repetido solo avisa y deja guardar.
- [x] CA6 · Dado un producto existente, cuando el administrador lo duplica, entonces se abre un alta con sus datos y compatibilidades copiados, un código nuevo propuesto y el nº de parte vacío, y nada se guarda hasta confirmar.
- [x] CA7 · Dado un administrador, cuando escribe un dato inválido (campo obligatorio vacío, precio de 0 o menos, costo negativo, importe de más de dos decimales o mayor a $999,999.99, texto más largo que su límite), entonces no se guarda nada, cada error se indica junto a su campo y lo escrito se conserva; un precio menor que el costo muestra un aviso, pero se puede guardar. Todo importe se muestra exactamente como se registró, en pesos con separador de miles y dos decimales ($1,234.50).
- [x] CA8 · Dado un administrador, cuando registra las compatibilidades de un producto, entonces puede marcarlo universal o agregar uno o más modelos, cada uno con «todos los años», un año o un rango (desde–hasta, o desde en adelante); un rango invertido, un año fuera de 1950 al año siguiente al actual, o un rango que se encime con otro del mismo modelo se rechaza; un producto universal no lleva modelos, y marcarlo como tal cuando los tiene pide confirmar que se quitarán.
- [x] CA9 · Dado un administrador, cuando agrega un modelo (tipo moto o cuatrimoto, marca y modelo), desde su lista o sin salir de la captura de un producto y sin perder lo escrito, entonces queda disponible para compatibilidades y filtros; un modelo repetido en la misma marca (sin importar mayúsculas, acentos, guiones ni espacios) se rechaza; corregir su nombre se refleja en todos sus productos, y uno en uso no se puede eliminar: se indica cuántos productos lo usan.
- [x] CA10 · Dado un administrador, cuando agrega o renombra una categoría, entonces queda disponible para productos y filtros; un nombre repetido se rechaza y una categoría en uso no se puede eliminar. El programa empieza con llantas, balatas, baleros, aceites, piezas de motor y tornillería, y sin productos ni motos.
- [x] CA11 · Dado un administrador, cuando desactiva un producto y lo confirma, entonces deja de aparecer en el catálogo, la búsqueda y los filtros de todos, pero conserva sus datos y su código; el administrador puede ver los inactivos y reactivarlos; ningún producto se borra.
- [x] CA12 · Dado un empleado o alguien sin sesión, cuando intenta crear, editar, duplicar, desactivar o reactivar un producto, cambiar un precio, ver los inactivos o modificar motos o categorías, aunque sea sin pasar por la pantalla, entonces se rechaza sin hacer cambios y queda registrado; sin sesión tampoco se puede consultar el catálogo. (abuso)
- [x] CA13 · Dado un texto con comillas, comodines, instrucciones de base de datos, marcado o más de 100 caracteres en la búsqueda, o cualquiera de ellos en los campos de un producto, modelo o categoría, cuando se envía, entonces se trata como texto literal o se rechaza con un mensaje claro; nunca altera otros datos, se ejecuta ni muestra un error interno. (abuso)

## Fuera de alcance
- Existencias, entradas de mercancía, ajustes, mínimos y aviso de existencia baja: spec 004. Esta spec no muestra ninguna cantidad ni un «agotado» que no puede saber.
- Importar o exportar productos desde Excel o CSV (decisión del usuario, 2026-12-21).
- Código de barras, lector e impresión de etiquetas (decisión del usuario, 2026-12-21).
- Lista precargada de motos y cuatrimotos (decisión del usuario, 2026-12-21).
- Fotos o dibujos de productos.
- Vender o agregar a una nota desde el catálogo: objetivo 3.
- Proveedores, varios precios por producto, promociones y cambios de precio masivos.
- Cálculo de ganancias y margen: objetivo 4.
- Tolerancia a errores de escritura («valero» por «balero») y compatibilidad por cilindrada o versión del modelo.
- Sincronizar con el catálogo de la propuesta web.
- Rejilla de tarjetas con foto y estética «racing» (`docs/design/anti-cliches.md`).

## Seguridad y privacidad
- Datos sensibles involucrados: ninguno personal. Catálogo, precios y costos son datos internos (`docs/security.md` → Clasificación de datos).
- Quién puede hacer qué:
  - Sin sesión → nada.
  - Empleado → consultar productos activos (con precio y costo), motos y categorías.
  - Administrador → lo anterior más crear, editar, duplicar, desactivar y reactivar productos, ver los inactivos y administrar motos y categorías.
- Riesgo aceptado: al ver precio y costo, el empleado puede deducir el margen de cada pieza (decisión del usuario, 2026-12-21). Los reportes de ganancias siguen siendo solo del administrador.
- Casos de abuso:
  - Como empleado, intento cambiar un precio sin tener la opción en pantalla → se rechaza y se registra (CA12).
  - Como empleado, intento culpar a otro de un cambio de precio → la bitácora dice quién lo hizo, con el valor anterior y el nuevo (CA14).
  - Como usuario malintencionado, escribo instrucciones o marcado en la búsqueda o en un campo → se trata como texto o se rechaza (CA13).

## Cobertura de riesgos
RS3 ya está mitigado (v0.2.0); `docs/security.md` pide que cada spec con operaciones nuevas lo mantenga.

| Corrección | Alcance | Criterios / motivo y destino |
|---|---|---|
| RS3.a — Matriz de permisos por rol usada por las guardas | dentro | CA12 |
| RS3.b — Tests de rechazo por operación sin sesión o sin permiso | dentro | CA12 |

## Auditoría
`audit.required: true`. Eventos obligatorios según `docs/observability.md` y la constitución (P15).
- [x] CA14 · Dada un alta, edición, desactivación o reactivación de un producto, un cambio de precio o costo, o un alta, cambio o eliminación de modelo o categoría, cuando ocurre, entonces queda en la bitácora quién, qué acción, sobre qué producto, modelo o categoría, con qué resultado y cuándo; las ediciones dicen qué campos cambiaron y muestran antes → después de cada uno, también precio, costo y compatibilidad. Guardar sin cambios no genera evento; si el evento no puede registrarse, el cambio tampoco se guarda. El administrador los lee en «Bitácora» con textos comprensibles.

## Diseño
El catálogo debe sentirse como la libreta de precios del mostrador: renglones densos que se leen de
un vistazo, con el código, la medida y la compatibilidad como protagonistas. Se usa con un cliente
enfrente, de prisa y con teclado. Sistema: [docs/design/system.md](../../design/system.md).

Pantallas y qué debe lograr cada una:
- **Catálogo** (los dos roles): en cinco segundos, saber si hay pieza registrada para esa moto, cuánto cuesta y dónde está. Buscar es la acción principal. Estados: vacío, sin resultados, filtrado por moto e inactivos (admin).
- **Ficha del producto**: confirmar que la pieza le queda a la moto y su precio.
- **Alta y edición de producto** (admin): capturar decenas de piezas seguidas sin ratón, con las compatibilidades en la misma captura.
- **Motos y categorías** (admin): listas cortas para agregar, corregir y eliminar lo que no se usa.

Qué debe diseñarse: esas pantallas con sus estados, dentro del marco de la spec 002, a 1366 y
1920 px. Recursos de marca: monograma provisional «R», paleta y tipografía del sistema; no hay logo
ni fotos.

Acta de diseño: [design.md](design.md) — candidato aceptado `c2` (80/100), aprobado por
el usuario el 2026-12-21.

## Criterios de diseño
Modo: operar · umbral 80 · mínimo por punto 3 · presupuesto 5 candidatos. Se miden a 1366 y
1920 px el **Catálogo filtrado por moto** y el **Alta de producto**; las demás pantallas se
componen con las mismas piezas y se miden en sus tareas.

| ID | Qué se mide | Objetivo | Sale de |
|---|---|---|---|
| K1 | Catálogo: acción principal | el campo de búsqueda y su atajo, visibles sin desplazarse | CA1, CA2 |
| K2 | Catálogo: filtro puesto | la moto elegida y la forma de quitarla, visibles sin desplazarse | CA3 |
| K3 | Catálogo: datos del renglón | código, medida, compatibilidad, ubicación y precio de un producto, visibles sin desplazarse | CA1 |
| K4 | Catálogo: universales | «Universal» aparece después de las piezas específicas | CA3 |
| K5 | Alta: acción principal | «Guardar» y su atajo, visibles sin desplazarse | CA5 |
| K6 | Alta: compatibilidad | modelo y años en la misma pantalla que los datos del producto | CA8, CA9 |
| K7 | Titulares | ≤ 2 líneas | criterios §4 |
| K8 | Estabilidad visual | CLS ≤ 0.1 | criterios §4 |
| K9 | Fuentes de marca | Atkinson Hyperlegible Next y Mono cargadas | P22 |
| K10 | Imágenes de muestra | 0 | criterios §7 |

Puertas: las de `design-spec/references/criterios.md` §2 (contraste 4.5:1, foco visible, solo
colores del sistema, un `h1`, nada tapado, sin red, sin errores). Rúbrica: pesos por defecto.

A las tareas (no se miden en un boceto estático): buscar, filtrar, abrir una ficha y dar de alta
solo con teclado (CA1–CA9, P21) · ficha, duplicado, categorías e inactivos (CA4, CA6, CA10, CA11) ·
errores junto a su campo y anunciados (CA7) · el empleado no ve acciones de administrador (CA12) ·
textos de la bitácora (CA14).

## Requisitos no funcionales
- Con 5,000 productos activos, 300 modelos y 20,000 compatibilidades, la búsqueda y los filtros muestran resultados en < 300 ms en el 95 % de los casos, en la PC de desarrollo.
- Accesibilidad: WCAG 2.2 AA; buscar, filtrar, consultar y capturar se completan solo con teclado y con atajos visibles (P21).
- Ninguna petición de red (P12).
- Precios y costos exactos al centavo, sin diferencias por redondeo (P13).
- Actualizar desde v0.2.0 conserva perfiles y bitácora, con respaldo previo (P7, P8).

## Preguntas abiertas
Ninguna.

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-21 | brecha | ¿Cómo entran los productos la primera vez? | Solo a mano, con duplicado de un producto parecido; importar CSV sería otra spec | usuario |
| 2026-12-21 | contradicción | El empleado no ve ganancias (`docs/constitution.md` P9), pero precio y costo permiten deducir el margen por pieza | El empleado ve el costo; los reportes de ganancias siguen siendo solo del admin | usuario |
| 2026-12-21 | brecha | ¿Con qué código se identifica un producto? | Código interno único más nº de parte opcional; sin código de barras | usuario |
| 2026-12-21 | brecha | ¿De dónde sale la lista de motos y cuatrimotos? | La captura el admin y empieza vacía; los años van en cada compatibilidad | usuario |
| 2026-12-21 | implícita | ¿Quién modifica el catálogo y los precios? | Solo el admin; el empleado consulta | `docs/security.md` → Autenticación y autorización |
| 2026-12-21 | implícita | Orden de las specs del objetivo 2 | 003 catálogo → 004 existencias → 005 respaldo | `docs/specs/002-usuarios-sesion/spec.md` → Decisiones |
| 2026-12-21 | implícita | Categorías iniciales | Las seis del cliente | `docs/design/brief.md` → Contenido real |
| 2026-12-21 | implícita | El marco de la 002 (CA12) no tiene secciones del negocio | Se añade «Catálogo» para los dos roles y la administración de motos y categorías para el admin | `docs/specs/002-usuarios-sesion/spec.md` → Fuera de alcance |
| 2026-12-21 | supuesto | ¿Puede repetirse el nº de parte? | Sí, con aviso: distintas marcas de pieza pueden compartirlo | /specify |
| 2026-12-21 | supuesto | ¿El costo es obligatorio? | No; sin él se muestra «Sin costo» | /specify |
| 2026-12-21 | supuesto | ¿Se borran productos, motos o categorías? | Los productos solo se desactivan; motos y categorías se eliminan si nadie las usa | /specify |
| 2026-12-21 | supuesto | ¿El precio incluye IVA? | Sí, es el precio final al cliente; no se desglosa | /specify (`docs/design/nicho.md` también lo supone) |
| 2026-12-21 | supuesto | Volumen y tiempo de búsqueda | 5,000 productos, < 300 ms (p95) | /specify |
| 2026-12-21 | supuesto | Límites | Precio y costo hasta $999,999.99; búsqueda hasta 100 caracteres; 50 productos por grupo; años desde 1950 | /specify |
| 2026-12-21 | brecha | La spec queda con 14 criterios | Se mantiene junta: productos y compatibilidades comparten pantallas y captura | usuario (al aprobar) |
| 2026-12-21 | diseño | Diseño del Catálogo y del Alta de producto | Ciclo de 2 candidatos; `c2` aceptado con 80/100, puertas y KPIs completos en las dos pantallas | /design-spec 003 · [design.md](design.md) |

## Notas para /plan
- Módulo de dinero en `src/shared/domain` (centavos enteros, P13): es la primera spec que lo necesita.
- Los eventos `product_write` y `price_change` ya están en `.ai/project.yaml`; faltan los de motos y categorías, también en `docs/observability.md`.
- Registrar los canales nuevos en la matriz de permisos y en `access.test.ts` (RS3).
- `docs/architecture.md` prevé `F2` para buscar la pieza y lista Proveedor como entidad: aquí queda fuera.
- Aclarar en `docs/security.md` que el empleado también lee el costo.
- Volver a mirar la deuda 002/R20 (`inTransaction`) y 002/R31 (atajos), que esta spec va a usar.
- La spec 004 definirá si una entrada de mercancía actualiza el costo.

## Historial
| Fecha | Cambio | Motivo |
|---|---|---|
| 2026-12-21 | Creación | /specify |
| 2026-12-21 | Aprobada (status: approved) | usuario |
| 2026-12-22 | Implementada y liberada en v0.3.0. **Sin `/review`** por decisión del usuario; el validador lo señala como error y no se creó una revisión que no existió | usuario |
| 2026-12-23 | Comportamiento modificado por 004 en v0.4.0: existencia, unidad y «Por surtir» en el catálogo y la ficha (CA1, CA3, CA4), unidad y mínimo en la captura (CA5, CA6), cuánto queda al desactivar (CA11), eventos nuevos en la bitácora (CA14) e importes como «0,500» rechazados | /release |
| 2026-12-23 | Vuelve a `approved` por la review posterior a v0.3.0: T066–T076 | /review |
| 2026-12-23 | CA5: se aclara cuándo dos códigos son el mismo (decisión del usuario, R25); CA14: antes → después de cada campo editado, como pide P15 (R1) | /review |
| 2026-12-23 | Correcciones de la review liberadas en v0.4.1 (primera entrega: v0.3.0, 2026-12-22) | /release |
| 2026-12-28 | Comportamiento modificado por 006, 007 en v0.7.0 | /release |
| 2026-12-30 | Comportamiento modificado por 008 en v0.9.0: se agrega a la nota desde el catálogo y la ficha | /release |
