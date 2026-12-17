# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y
[SemVer](https://semver.org/lang/es/). Lo mantiene `/release`.

## [Unreleased]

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
