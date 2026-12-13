# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y
[SemVer](https://semver.org/lang/es/). Lo mantiene `/release`.

## [Unreleased]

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
