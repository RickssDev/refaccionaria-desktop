---
id: 0007
status: accepted
date: 2026-12-14
---

# ADR 0007 · Autenticación local, sesión en el proceso main y restablecimiento firmado por soporte

## Contexto
La spec 002 introduce perfiles (máx. 3, máx. 2 administradores), entrada con contraseña,
permisos por rol y bitácora. `docs/security.md` pide huellas lentas (scrypt o argon2id), sesión
solo en memoria del main y nada de recuperación de contraseña dentro de la app. El usuario decidió
(2026-12-13) que la sesión **no** expira por inactividad, que se entra eligiendo el nombre y que, si
todos los administradores olvidan su contraseña, soporte restablece el acceso con acceso físico a
la PC (RS2.b). En el taller los empleados comparten la sesión de Windows con el dueño, así que
"estar frente a la PC" no distingue a soporte de un empleado.

Prueba de concepto (2026-12-14) dentro de Electron 45.5.0 / Node 24.22.3 (`ELECTRON_RUN_AS_NODE`):
`crypto.scrypt` con N = 2^17, r = 8, p = 1 tarda 0.87 s en la PC de desarrollo (2^16: 0.47 s);
`crypto.sign`/`verify` con Ed25519 funcionan y rechazan un mensaje alterado; `timingSafeEqual`
disponible. Nada requiere dependencias nuevas.

## Decisión
1. **Huella de contraseña:** `scrypt` de `node:crypto` (asíncrono), sal aleatoria de 16 bytes,
   clave de 32 bytes, N = 2^17, r = 8, p = 1 (parámetros de OWASP). Se guarda como
   `scrypt$<N>$<r>$<p>$<sal b64>$<huella b64>` para poder subir el coste después; la comparación
   usa `timingSafeEqual`.
2. **Sesión:** un único objeto en memoria del proceso main (`userId`, `role`,
   `mustChangePassword`), creado al entrar y borrado al salir o al cerrar la app. El renderer solo
   recibe nombre y rol para mostrarlos; nunca un token. Sin expiración por inactividad (decisión
   del usuario, 2026-12-13).
3. **Bloqueo por intentos:** contador por perfil **en la base** (sobrevive a reiniciar la app): 5
   fallos seguidos → espera de 5 minutos; un intento durante la espera se rechaza sin comparar la
   contraseña.
4. **Restablecimiento de soporte** (decisión del usuario, 2026-12-14): soporte genera, en su
   propia PC, un archivo `restablecer-soporte.json` firmado con **Ed25519**; la app solo contiene la
   **clave pública**. El archivo nombra el código de equipo (identificador aleatorio de la
   instalación, escrito por la app en `%APPDATA%/Refaccionaria/codigo-equipo.txt`), el nombre del
   administrador, la **huella scrypt** de una contraseña temporal (nunca la contraseña: soporte se la dice al dueño de palabra; decisión del usuario, 2026-12-14), un `nonce` y una caducidad de 24 h. El archivo se genera con `scripts/support/sign-reset.mjs`. Se copia por USB a
   `%APPDATA%/Refaccionaria/soporte/`; al arrancar, la app lo verifica (firma, equipo, caducidad,
   `nonce` no usado), **respalda la base**, guarda esa huella como contraseña del admin con cambio obligatorio,
   registra `support.admin-reset` en la bitácora y borra el archivo. Un archivo inválido se
   rechaza, se registra y se borra.
5. **Claves de soporte:** el par se genera con `scripts/support/generate-keys.mjs`; la clave
   privada vive **fuera del repositorio** en la PC de soporte (con su propio respaldo); solo la
   pública entra al código (`src/main/support/public-key.ts`). gitleaks vigila que no entre una
   clave privada.

## Alternativas consideradas
- argon2id (`argon2` o `@node-rs/argon2`) — algo más resistente a GPU, pero es un módulo nativo
  atado al ABI de Electron (el mismo problema que llevó al ADR 0005); scrypt cumple OWASP sin
  dependencias.
- Sesión con expiración por inactividad — la descartó el usuario; la bitácora registra quién hizo
  qué.
- Restablecer "ejecutando como administrador de Windows" — solo protege si la cuenta del
  mostrador es estándar, lo que no se puede garantizar.
- Procedimiento manual con una herramienta de SQLite — frágil y fuera de la bitácora.
- Código de recuperación impreso — contradice "sin recuperación de contraseña" (security.md).

## Consecuencias
- Positivas: cero dependencias nuevas; un empleado no puede fabricar un restablecimiento; copiar el USB no revela la contraseña temporal; el
  bloqueo no se evita reiniciando; el coste del hash se puede subir sin migrar contraseñas.
- Negativas: si soporte pierde la clave privada, hay que publicar una versión con otra clave
  pública; la entrada tarda ~0.9 s por el hash (dentro del objetivo de < 2 s); quien tenga acceso
  al archivo `.sqlite` puede borrar triggers o perfiles (RS1, fuera de alcance).
- Actualizar `docs/architecture.md` (Backend, Datos, Contrato), `docs/security.md`
  (Autenticación, clasificación de la clave de soporte) y `docs/deployment.md` (procedimiento de
  soporte) al implementar.
