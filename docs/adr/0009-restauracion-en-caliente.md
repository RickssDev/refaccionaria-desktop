---
id: 0009
status: accepted
date: 2026-12-23
---

# ADR 0009 · Restaurar en caliente y reconocer el disco de destino

## Contexto
La spec 005 restaura un respaldo desde el programa. La base está abierta en modo WAL y todos los
servicios comparten esa conexión; si la PC se apaga a la mitad debe quedar completa la información
anterior o la nueva, nunca una mezcla. El archivo a restaurar puede venir de una USB, así que es una
entrada que no es de confianza. Además, una copia en el mismo disco físico no cuenta como copia en
USB, y ni Node ni Electron dicen en qué disco está una carpeta (`D:` puede ser otra partición del mismo).

## Decisión
- **Preparar aparte, publicar de una vez.** El archivo se copia a `data/`, se comprueba y se migra;
  con el resto del programa detenido recibe la bitácora actual y su evento, y al final se escribe sobre la base viva con la copia en línea de
  SQLite (`backup()` de `node:sqlite`), que es una sola transacción. La conexión no se cierra.
- **Comprobar la estructura.** Se rechaza todo archivo cuya estructura (tablas, índices y triggers) no
  sea idéntica a la que producen las migraciones del programa hasta su versión.
- **Reconocer el disco** con `powershell.exe` de Windows (ruta fija del sistema, sin shell, consulta fija
  y solo la letra de unidad como dato). Si no responde en 5 s, la copia se hace pero no cuenta como
  copia en USB. Las unidades de red se reconocen por su ruta real, sin esta consulta.

## Alternativas consideradas
- Sustituir el archivo y reiniciar la app — hay un instante sin base, deja `-wal` huérfanos y obliga a reabrir.
- Copiar tabla por tabla — choca con los triggers de solo anexar (P14, P15).
- Módulo nativo para los discos — dependencia que recompilar en cada Electron (P3).
- Comparar solo letras de unidad — daría por buena una copia en otra partición del mismo disco.

## Consecuencias
- Positivas: sin dependencias; probado el 2026-12-23 con Electron 45.5.0: 200,000 eventos (52 MB) en
  0.4 s, y con el proceso cortado en cinco momentos la base quedó siempre íntegra, la anterior o la nueva.
- Negativas: hace falta espacio para unas dos veces el archivo más tres veces la base actual; la app lanza un proceso de Windows
  (cerca de 1 s) al copiar; un respaldo editado a mano se rechaza aunque sus datos sean buenos.
- Actualizar `docs/architecture.md` (Main · datos, dispositivos locales) al implementar.
