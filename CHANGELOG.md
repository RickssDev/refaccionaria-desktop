# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y
[SemVer](https://semver.org/lang/es/). Lo mantiene `/release`.

## [Unreleased]

## [0.9.0] - 2026-12-30

El programa ya vende: mostrador, cobro, cancelaciones y devoluciones. Reúne el mostrador (0.8.0), que no se entregó por separado. Todavía no imprime la nota.

Antes de vender una pieza hay que registrar cuántas hay: las que siguen «Sin contar» no se pueden cobrar.

### Added
- «Mostrador»: se buscan piezas, se juntan en una nota y se ve el total al momento. Es lo primero que se abre al entrar. (spec 008)
- Cobro en efectivo, con el cambio que hay que dar, o con tarjeta, anotando el número de operación de la terminal (de 6 a 12 cifras). (spec 008)
- Cada venta lleva su folio y baja la existencia de sus piezas; el historial de la pieza lo muestra. (spec 008)
- El administrador puede cambiar el precio de una pieza solo en una venta; el catálogo no cambia. (spec 008)
- «Ventas»: lo cobrado cada día, en efectivo y con tarjeta, y búsqueda por folio o número de operación. El empleado ve solo sus ventas de hoy. (specs 008 y 009)
- Cancelar una venta completa, solo el administrador y con un motivo. (spec 009)
- Devolver algunas piezas de una venta, solo el administrador: el programa calcula cuánto dinero entregar, y las piezas buenas vuelven a la existencia. (spec 009)
- «Ventas» muestra también lo regresado y lo que queda. El dinero se regresa siempre en efectivo, también si se pagó con tarjeta. (spec 009)

### Changed
- La Bitácora incluye ventas, cancelaciones y devoluciones. (specs 008 y 009)
- Antes de restaurar un respaldo se ve cuántas ventas hay y cuántas quedarán, y avisa que también se pierden las cancelaciones y devoluciones posteriores; los folios ya usados en esa PC no se repiten. (specs 008 y 009)

### Security
- Una venta, una cancelación o una devolución guardada no se puede cambiar ni borrar. (specs 008 y 009)
- Se corrigieron dos vulnerabilidades altas en una herramienta que solo se usa para armar el instalador; no viaja en el programa. (chore 2026-12-29-chore-tar)

## [0.7.0] - 2026-12-28

El programa sin atajos de teclado. Incluye los respaldos de la 0.5.0 y los colores de la 0.6.0, que no se entregaron por separado.

### Added
- Botón «Agregar modelo» al capturar un producto, para dar de alta una moto que falta. (spec 007)

### Changed
- «Agregar producto» lleva siempre el color de la acción principal, haya o no productos. (spec 007)

### Fixed
- «Guardar» se ve completo en Entrada y ajuste en pantallas de 1366 × 768. (spec 007)
- Si se pasa a otro campo mientras se actualiza la lista del catálogo, el programa ya no saca de ahí. (spec 007)

### Removed
- Los atajos de teclado y todas sus indicaciones en pantalla. Siguen Tab, Enter, las flechas y Esc para cerrar ventanas. (spec 007)

## [0.6.0] - 2026-12-28

No se entregó por separado: va incluida en la 0.7.0.

Los colores de la marca en todo el programa. Incluye los respaldos de la 0.5.0, que no se entregó por separado.

### Changed
- Todas las pantallas usan los colores del logo, los mismos que la tienda web: barra negra con sus franjas, botón principal rojo y renglón elegido en amarillo. (spec 006)
- El programa y su instalador tienen ícono nuevo: la «R» sobre las franjas del logo. (spec 006)
- «Desactivar» y «Eliminar» se distinguen de los demás botones: contorno rojo y una «×». (spec 006)
- Los errores, avisos y confirmaciones llevan un ícono además del texto; «Agotado» y «Por surtir» van en etiqueta. (spec 006)
- El control que tiene el teclado se distingue mejor, también en la lista de motos. (spec 006)

## [0.5.0] - 2026-12-24

No se entregó por separado: va incluida en la 0.7.0.

Respaldos: la información del taller se copia sola cada día, se lleva en USB y se recupera desde el programa.

### Added
- Sección «Respaldos» (`Alt+P`), solo para el administrador: cuándo fue la última copia en USB y los respaldos guardados en esta PC. (spec 005)
- Respaldo automático: uno al día al abrir el programa; se conservan los últimos 30. (spec 005)
- «Copiar a USB» (`Ctrl+U`). Una copia en el mismo disco del programa se guarda, pero avisa que no protege la información. (spec 005)
- Aviso en el catálogo del administrador cuando pasan más de 7 días sin copiar a USB o cuando el respaldo del día falla. (spec 005)
- Restaurar un respaldo de la lista (`Alt+R`) o de un archivo (`Alt+A`): antes de confirmar se ve qué trae y qué se pierde, y se guarda un respaldo de cómo estaba todo. Pide la contraseña del administrador. (spec 005)
- En una PC nueva se puede restaurar un respaldo en vez de empezar de cero, con el nombre y la contraseña de un administrador de ese respaldo. (spec 005)
- La Bitácora se conserva completa al restaurar, y muestra las copias y las restauraciones, también las rechazadas. (spec 005)

### Changed
- Los botones que no se pueden usar se ven atenuados en todas las pantallas. (spec 005)
- Si se cierra el programa durante una copia, espera a que termine; si se vuelve a abrir mientras tanto, se abre solo al acabar. (spec 005)

### Security
- Un respaldo dañado, modificado fuera del programa, de una versión más nueva o guardado en la red se rechaza sin tocar la información actual. (spec 005)
- La copia en USB no va cifrada; la pantalla lo advierte y recomienda guardarla bajo llave. (spec 005)

## [0.4.1] - 2026-12-23

Correcciones del Catálogo encontradas en su revisión.

### Changed
- La Bitácora dice qué decía antes y qué dice ahora cada campo de una pieza editada. Los cambios hechos con versiones anteriores siguen mostrando solo qué campo cambió. (spec 003)
- `Enter` en el buscador va a la primera pieza de la búsqueda, no a la que estaba elegida antes. (spec 003)

### Fixed
- Elegir una moto con el ratón funciona también cuando la lista queda encima de las piezas. (spec 003)
- Una moto escrita sin confirmar ya no se pierde al guardar una pieza: el programa la señala, y pregunta antes de salir. (spec 003)
- Cuando no hay piezas, el catálogo nombra todos los filtros puestos en vez de decir que no hay ninguna para esa moto. (spec 003)
- Al eliminar la categoría que estaba en el filtro, vuelven a verse todas las piezas. (spec 003)
- Con un texto de más de 100 caracteres en el buscador, volver de guardar una pieza ya no muestra un error ni el precio anterior. (spec 003)
- Si no se pueden leer las motos y categorías, el aviso ya no se borra solo; y si un cambio sí se guardó, lo dice. (spec 003)
- El lector de pantalla anuncia la lista vacía, cuántas motos coinciden y cuáles se agregan o quitan. (spec 003)

## [0.4.0] - 2026-12-23

Existencias: cuántas piezas hay, qué falta por surtir y qué pasó con cada una.

### Added
- El catálogo y la ficha dicen cuánto hay de cada pieza, o «Agotado» o «Sin contar». Cada una se cuenta por pieza, litro o metro, y su precio lo indica. (spec 004)
- «Ver por surtir» (`F6`): las piezas agotadas o en su mínimo, combinable con la búsqueda, la moto y la categoría. (spec 004)
- El administrador registra entradas (`F7`), con su costo y una nota, y ajustes (`F8`) por conteo, merma, uso en el taller u otro motivo. Antes de guardar se ve cuánto hay y cuánto quedará. (spec 004)
- Historial de movimientos de cada pieza: cuándo, qué pasó, quién lo hizo, cuánto había y cuánto quedó. (spec 004)
- Existencia mínima opcional al agregar o editar una pieza. (spec 004)
- La Bitácora muestra las entradas, los ajustes y los cambios de unidad o mínimo. (spec 004)

### Changed
- Una entrada con costo actualiza el costo de la pieza; si queda por encima del precio, avisa. (spec 004)
- Al desactivar una pieza se dice cuánto queda; su existencia y su historial se conservan. (spec 004)

### Fixed
- Un precio o costo escrito como «0,500» ya no se guarda como $500: se pide usar punto. (spec 004)
- Una tecla pulsada justo cuando aparece una pantalla ya no se pierde. (spec 004)

### Security
- Los movimientos no se pueden cambiar ni borrar, y la existencia solo cambia con uno. Un empleado ve cuánto hay, pero no puede registrar movimientos ni ver su historial, ni siquiera saltándose la pantalla. (spec 004)

## [0.3.0] - 2026-12-22

Catálogo: las piezas del taller, con sus precios y las motos y cuatrimotos a las que les quedan.

### Added
- Catálogo como primera pantalla para todos: se busca por código, número de parte, medida, nombre o marca, sin importar acentos ni mayúsculas, y se filtra por categoría. (spec 003)
- Filtro por moto y año en un solo campo («ft150 2020»): muestra las piezas que le quedan y, al final, las universales. (spec 003)
- Ficha de cada pieza con precio, costo, ubicación, notas y todas sus motos compatibles. (spec 003)
- El administrador agrega, edita y duplica piezas; el programa propone el código, avisa si el número de parte ya existe o si el precio es menor que el costo, y pregunta antes de salir de una captura con cambios. (spec 003)
- Las piezas que ya no se manejan se desactivan y se pueden reactivar; nunca se pierden. (spec 003)
- El administrador mantiene la lista de motos, cuatrimotos y categorías; no se elimina una que esté en uso. (spec 003)
- La Bitácora muestra las altas y los cambios de piezas, motos y categorías, con el precio o costo anterior y el nuevo. (spec 003)

### Changed
- Al entrar se abre el Catálogo. (spec 003)

### Fixed
- El título de Usuarios y de Bitácora ya no aparece rodeado por un recuadro grueso al entrar con el teclado. (fix 2026-12-16-fix-foco-titulos)

### Security
- Un empleado puede consultar el catálogo, incluido el costo, pero no cambiarlo ni ver las piezas inactivas, ni siquiera saltándose la pantalla; cada intento queda registrado. (spec 003)
- Se corrigieron dos vulnerabilidades en herramientas que solo se usan para preparar el programa, no van instaladas con él. (chore 2026-12-21-chore-plist, chore 2026-12-22-chore-pnpm)

## [0.2.0] - 2026-12-16

Usuarios y sesión: cada persona entra con su perfil y su contraseña.

### Added
- La primera vez que se abre la versión nueva se crea el administrador; después, la entrada muestra los perfiles por nombre y se entra eligiendo el propio y escribiendo la contraseña, todo con teclado. (spec 002)
- El administrador crea perfiles de empleado o administrador (hasta 3 activos y 2 administradores), cambia su rol, los desactiva o reactiva sin perder su historial y restablece su contraseña con una temporal que se cambia al entrar. (spec 002)
- «Mi contraseña» para que cada quien cambie la suya, con las reglas junto a cada campo. (spec 002)
- «Salir» siempre visible con atajo de teclado; la sesión no se cierra sola. (spec 002)
- Bitácora para el administrador: quién entró, salió o cambió perfiles y contraseñas, también los intentos rechazados, del más reciente al más antiguo. (spec 002)
- Procedimiento de soporte para recuperar el acceso si ningún administrador puede entrar, con un archivo válido solo para ese equipo, por 24 horas y una sola vez. (spec 002)

### Security
- Tras 5 contraseñas incorrectas seguidas, el perfil queda en espera 5 minutos, también si los intentos llegan a la vez. (spec 002)
- Las contraseñas nunca se guardan ni se registran en forma legible. (spec 002)
- Un empleado no puede gestionar perfiles ni ver la bitácora, ni siquiera saltándose la pantalla; cada intento queda registrado. (spec 002)
- Los eventos de la bitácora no se pueden editar ni borrar. (spec 002)

## [0.1.0] - 2026-12-13

Primera versión: la base del programa, sin funciones del taller todavía.

### Added
- El programa abre en Windows sin internet y muestra su nombre, su versión y el estado de la información ("Base lista"). (spec 001)
- La información se guarda en el propio equipo y, antes de cada actualización, se hace una copia de respaldo automática. (spec 001)
- Si una actualización falla, los datos no se modifican, se avisa dónde está el respaldo y solo se permite cerrar el programa. (spec 001)
- Si el programa no puede iniciar, muestra un aviso con un código para soporte. (spec 001)
- Solo puede haber un programa abierto a la vez; abrirlo de nuevo trae la ventana existente al frente. (spec 001)
- Instalador para Windows x64 que instala en una carpeta fija y conserva los datos al desinstalar. (spec 001)
- Los avisos de la pantalla se anuncian a lectores de pantalla y todo se maneja con teclado. (spec 001)

### Security
- La ventana no puede salir a internet, abrir otras páginas o ventanas ni leer otros archivos del equipo; cada intento bloqueado queda registrado en el log local. (spec 001)
- Cada cambio se revisa automáticamente en busca de secretos, vulnerabilidades y dependencias inseguras. (spec 001)
