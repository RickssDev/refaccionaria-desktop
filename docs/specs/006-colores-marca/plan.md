---
spec: 006-colores-marca
status: approved   # aprobado por el usuario 2026-12-28 (corregido tras /analyze)
constitution_version: 1.0.0
created: 2026-12-24
---

# Plan · 006 Colores de la marca

> La constitución sigue en `draft`: este Constitution Check se hizo contra la versión 1.0.0 sin aprobar.

## Enfoque técnico
Es un cambio de estilos. Casi todos los colores salen de `tokens.css`: se cambian ahí, primero en `system.md`
2.0.0, y `base.css` recibe las reglas del candidato aceptado `c2`, que ya pasan el lint del proyecto sin
aflojarlo. En las pantallas solo cambian dos piezas: el monograma y un botón de **peligro** para «Desactivar» y
«Eliminar». El color inicial de la ventana y el ícono se atan a los mismos tokens con pruebas. No hay
migración, canales, textos, teclas ni dependencias nuevas: **los e2e existentes deben pasar sin cambiar ninguna
aserción**, y esa es la prueba principal de que nada más se movió (CA6).

## Constitution Check
| Principio | Resultado | Justificación / ajuste | Cómo se verifica |
|---|---|---|---|
| P1 Ninguna implementación sin spec aprobada | ✅ | Spec y `design.md` aprobados el 2026-12-24 | manual: `python .ai/bin/aidd.py drift` en `/review` |
| P2 Test primero | ✅ | Cada cambio empieza por su prueba en rojo: paleta, ícono, ventana y `brand.e2e.ts` | manual: orden de tareas en `/implement` |
| P3 Dependencias verificadas y registradas | ✅ | Ninguna dependencia nueva | test: `test/repo/dependencies.test.ts` |
| P4 Secretos fuera del repositorio | ✅ | No maneja secretos; los candidatos se revisaron con gitleaks | test: `gitleaks detect` en CI |
| P5 Arquitectura con ADR | ✅ | Sin cambio de arquitectura | manual: `/analyze` y `/review` |
| P6 Entrega solo con aprobación humana | ✅ | La entrega espera la prueba de actualización y la aprobación escrita | manual: T095 y T096 en `/release` |
| P7 Respaldo antes de cambiar la base | ➖ | No toca la base | — |
| P8 Migraciones versionadas y compatibles | ➖ | Sin migración | — |
| P9 Autorización en el proceso main, por rol | ✅ | No cambia ningún canal ni permiso | e2e: `access.e2e.ts` sin cambios |
| P10 Entrada validada, consultas parametrizadas | ➖ | Sin entradas ni consultas nuevas | — |
| P11 Electron endurecido | ✅ | La CSP no cambia: los íconos van como `data:` en el CSS, que `img-src` ya permite. De la ventana solo cambia el color | e2e: `security.e2e.ts` |
| P12 100 % offline | ✅ | Íconos y dibujo, dentro del programa; la letra no cambia | e2e: `offline.e2e.ts` |
| P13 Dinero en centavos enteros | ➖ | No calcula importes | — |
| P14 Existencias solo por movimientos | ➖ | Solo cambia cómo se ve la existencia | — |
| P15 Auditoría de lo que mueve dinero o inventario | ➖ | Ninguna operación cambia | — |
| P16 Logs locales sin datos sensibles | ➖ | Sin logs nuevos | — |
| P17 Sin datos de tarjeta | ➖ | No toca cobros | — |
| P18 Costo cero | ✅ | Dibujo propio; sin fuentes ni licencias de pago | manual: `/review` |
| P19 Vulnerabilidades y modelo de amenazas | ✅ | No toca lo que exige modelo. `pnpm audit` del 2026-12-24: ninguna alta ni crítica (3 moderadas y 1 baja) | test: SCA en CI |
| P20 Contrato entre renderer y main | ✅ | No cambia | test: `pnpm typecheck` |
| P21 Accesibilidad y teclado | ✅ | Contraste calculado desde los tokens; foco visible sobre blanco y sobre negro; mismas teclas | test: `brand-palette.test.ts` · e2e: `brand.e2e.ts` con axe y teclado |
| P22 La interfaz usa solo el sistema de diseño | ✅ | Primero `system.md`; el monograma toma sus colores de los tokens y deja de haber valores sueltos sin prueba | lint: stylelint · test: `design-tokens.test.ts`, `app-icon.test.ts` y `brand-palette.test.ts` |

## Cambios por módulo
| Módulo | Cambio | Riesgo |
|---|---|---|
| `docs/design/system.md`, `docs/design/system.html` | Versión 2.0.0: paleta, componentes, iconografía (tamaño, trazo y máscara) y reglas de uso de `design.md` | medio: es la fuente de los tokens |
| `docs/design/creative-direction.md`, `docs/design/brief.md`, `docs/design/anti-cliches.md` | Colores del logo en lugar de crema y azul; «negro con rojo» deja de ser cliché, el cromo y la velocidad no | bajo |
| `src/renderer/styles/tokens.css` | Valores nuevos; `--color-primary-strong`, `--color-*-bg`, barra, `--color-focus-on-bar`, `--sol-1` a `--sol-4` y `--stripe` | medio: llega a todas las pantallas |
| `src/renderer/styles/base.css` | Reglas de `c2`, cada una en su sección y no en un bloque al final | alto: es fácil mover algo sin querer |
| `src/renderer/components/button.tsx` | Propiedad `danger`: contorno, texto y «×»; se combina con los tamaños que ya hay | bajo |
| `src/renderer/components/confirm-dialog.tsx` | `danger` en el botón que confirma. El foco y `Enter` no cambian | bajo |
| `src/renderer/users/users-screen.tsx`, `src/renderer/catalog/lists-screen.tsx`, `src/renderer/catalog/product-sheet.tsx` | Usan `danger` en «Desactivar» y «Eliminar» | bajo |
| `src/renderer/components/monogram.tsx` | La «R» sobre las franjas, con colores de los tokens | bajo |
| `build/icon.svg` (nuevo), `scripts/build-icon.mjs`, `build/icon.png` | El dibujo pasa a un archivo; el script lo lee y genera el PNG | bajo |
| `src/main/window/create-main-window.ts` | Color inicial de la ventana igual a `--color-bg` | bajo |
| `test/repo/brand-palette.test.ts`, `test/repo/app-icon.test.ts`, `e2e/brand.e2e.ts` (nuevos), `test/repo/lint-rules.test.ts` | Ver Estrategia de pruebas; el color de ejemplo del lint deja de ser el crema | bajo |
| `docs/specs/006-colores-marca/design/previos/` (nuevo) | Los 9 criterios de las specs 002 a 005 con la paleta nueva, para repetir la medición; los originales no se tocan | bajo |
| `docs/architecture.md`, `docs/roadmap.md`, `docs/deployment.md`, `AGENTS.md` | Ver Impacto en arquitectura | bajo |

## Contratos y datos
Sin canales, esquemas ni datos nuevos.

### Pantallas y estados (`design.md`, c2)
| Pieza | Estados | Accesibilidad medible |
|---|---|---|
| Barra | sección actual, «Mi contraseña» actual, foco | subrayado de 3 px y `aria-current`; foco `--color-focus-on-bar` ≥ 3:1 sobre negro |
| Renglón elegido (perfil, pieza, usuario, moto, categoría, respaldo) | normal, elegido, en espera, desactivado | filete, radio marcado y contenido abierto; texto secundario ≥ 4.5:1 sobre `--sol-1` |
| Botón de peligro | reposo, ratón encima, foco, deshabilitado, ocupado | contorno, «×» y verbo; **nunca relleno rojo**, tampoco con el ratón encima |
| Error de campo, avisos y falla al iniciar | error, advertencia, confirmación, vacío | «!» en error y advertencia, palomita en confirmación; decorativos (no se anuncian) y con el mismo texto; vacíos no ocupan lugar. El informativo y la advertencia junto a un campo no llevan ícono |
| Lista de motos | opción señalada con ↑ ↓ | amarillo y filete negro ≥ 3:1: indica dónde está el teclado |
| Existencia | con cifra, «Por surtir», «Agotado», «Sin contar» | siempre con texto |

**Qué cambia de tamaño o lugar** (medido en `c2` contra lo de hoy, 18 páginas a los dos tamaños):

| Pieza | Diferencia | Empuja lo que sigue |
|---|---|---|
| Contenido de un renglón abierto (perfil, usuario, moto, categoría, respaldo) | baja 8 px dentro del renglón, que mide lo mismo | no |
| Botón de peligro | 20 px más ancho, por la «×» | solo «Cancelar», 20 px a la izquierda en su ventana |
| Etiquetas «Por surtir» y «Agotado» | del ancho de su texto; 2 o 3 px más altas | en la ficha, «Hay 2 piezas» se recorre 18 px a la izquierda |
| Avisos de error, advertencia y confirmación | texto de 32 a 40 px más adentro; de 2 a 4 px menos altos | lo de abajo sube esos 2 a 4 px |
| Error de un campo y falla al iniciar | texto recorrido por el ícono | no |
| Aviso de copia vencida | crece 8 px hacia los huecos de arriba y abajo; texto más adentro | no |
| Advertencia de restaurar | filete de 3 a 8 px; texto 5 px más adentro | no |
| Opciones de la lista de motos | texto 3 px más adentro | no |

Cualquier otra diferencia es un error de la implementación.

## Estrategia de pruebas
- **Paleta** (`brand-palette.test.ts`), leyendo `tokens.css`:
  - los colores compartidos valen lo mismo que la tabla del diseño aprobado de la web, copiada en la prueba con su fecha (CA8);
  - contraste de una **lista cerrada de los pares que existen**: texto ≥ 4.5:1; bordes de control, íconos, foco, filete del elegido y contorno de peligro ≥ 3:1. Los decorativos (`--color-rule`, franjas y filete naranja) se declaran aparte;
  - ningún color anterior en `src/`, con control positivo;
  - el color inicial de la ventana es `--color-bg` (CA7).
- **Tokens** (`design-tokens.test.ts`): ya compara `tokens.css` con `system.md`; recoge solo los tokens nuevos.
- **Ícono** (`app-icon.test.ts`): `icon.svg` y el monograma llevan el mismo dibujo y solo colores del sistema; ningún color anterior en `scripts/` ni `build/`; `icon.png` se lee punto por punto, para detectar que no se regeneró.
- **e2e** (`brand.e2e.ts`), con teclado y a 1366 × 768: secciones en una línea y la actual con subrayado; la acción principal roja y como mucho una por hoja o ventana; «Desactivar» y «Eliminar» con contorno, texto y «×», sin relleno, también con el ratón encima; elegido amarillo y sin rojo; un dibujo distinto para error y confirmación; foco visible en cada parada de `Tab` y en la lista de motos con ↓. Con axe en cada pantalla.
- **Lo que no debe cambiar** (CA6): toda la suite existente sin tocar aserciones, y una medición de posiciones, tamaños, textos y orden, antes y después, de las 30 vistas de la vista de diseño y de 4 estados que se abren con el teclado, a 1366 × 768 y 1920 × 1080 y **con la misma fecha fija**; las diferencias deben ser solo las de la tabla de arriba.
- **Diseño:** `evaluate.mjs` sobre la vista de diseño ya construida, con los tres `criterios*.json` de esta spec y los 9 de `design/previos/`: los de las specs 002 a 005 con la paleta nueva, porque los originales rechazan cualquier color que no sea de la anterior.

## Modelo de amenazas
No aplica: solo cambia el aspecto. No hay datos, permisos, canales ni entradas nuevas, y la CSP y los ajustes de
seguridad de la ventana quedan igual (`security.e2e.ts`).

## Trazabilidad
| Criterio de aceptación | Cambio(s) | Test(s) |
|---|---|---|
| CA1: paleta nueva en todo, sin crema ni azul | `system.md`, `tokens.css`, `base.css` | `design-tokens.test.ts` · `brand-palette.test.ts` · evaluate.mjs · verificación manual: las 18 páginas a 1366 y 1920 px contra `candidatos/c2-*.html`, y sin página propia: arranque y su falla, primer administrador, contraseña nueva, «Mi contraseña», ajuste, restaurar en una PC nueva y los demás estados de respaldos |
| CA2: barra negra y sección actual | `base.css`, `monogram.tsx` | e2e `brand.e2e.ts` · evaluate.mjs (K1) |
| CA3: principal roja única; quitar se distingue | `button.tsx`, `confirm-dialog.tsx`, tres pantallas | e2e `brand.e2e.ts` |
| CA4: elegido sin rojo | `base.css` (también la vista previa del alta) | e2e `brand.e2e.ts` |
| CA5: estados con texto, errores con ícono | `base.css` | e2e `brand.e2e.ts` · e2e existentes, que buscan esos textos |
| CA6: mismos datos, orden y teclas; nada deja de verse | todos | e2e existentes sin cambios · evaluate.mjs con `design/previos/` · verificación manual: medición de posiciones antes y después |
| CA7: ícono y apertura | `icon.svg`, `build-icon.mjs`, `create-main-window.ts` | `app-icon.test.ts` · `brand-palette.test.ts` · verificación manual: ícono a 16, 32 y 48 px sobre claro y oscuro · verificación manual: ventana, barra de tareas e instalador, en T095 |
| CA8: mismos valores que la web | `tokens.css` | `brand-palette.test.ts` · verificación manual: comparar con los tokens de `refaccionaria-web` antes de `/release` |
| CA9: foco visible en blanco y negro | `base.css` | e2e `brand.e2e.ts` · `brand-palette.test.ts` |
| RNF: WCAG 2.2 AA | `tokens.css`, `base.css` | `brand-palette.test.ts` · e2e `brand.e2e.ts` con axe |
| RNF: abre y responde igual de rápido | — | e2e `startup.e2e.ts` (abre en < 5 s) y `catalog.e2e.ts` (busca en < 300 ms), sin cambios |
| RNF: sin red y sin costo | — | e2e `offline.e2e.ts` · `dependencies.test.ts` |
| RNF: volver atrás sin restaurar nada | — | `migrator.test.ts` sin cambios (no hay migración) · verificación manual: en T095 |

## Observabilidad
No aplica: ninguna operación, log ni evento de auditoría cambia. Tras instalar basta con ver el programa con los
colores nuevos y su versión.

## Rollout
- **Versión:** 0.6.0, después de la 0.5.0. Esta rama sale de la de respaldos: su solicitud de cambios se abre cuando la de la 0.5.0 esté fusionada.
- **Feature flag:** no. Con dos paletas a la vez el programa se vería a medias, y volver atrás es instalar la versión anterior.
- **Orden:** un solo instalador.
- **Compatibilidad:** mismos datos y mismo esquema que la 0.5.0.
- **Rollback:** instalar la 0.5.0 encima; no hay nada que restaurar.
- **Qué vigilar:** que la persona encuentre lo que busca en el primer día y que el ícono nuevo aparezca en el escritorio y la barra de tareas.

## Decisiones (→ ADR si son arquitectónicas)
- **Reglas en su sección, no un bloque al final** de `base.css`: el candidato las añadió al final para probar. El resultado debe medir y verse igual.
- **`danger` como propiedad y no como otra variante:** «Desactivar» aparece en tres tamaños de botón; una variante obligaría a repetirlos.
- **«Restaurar» sigue en rojo pleno** y «Seguir capturando» también, porque en esa ventana lo principal es no perder lo escrito (`design.md` → Decisiones).
- **El dibujo del ícono pasa a `build/icon.svg`.** El monograma lo repite dentro del programa, porque ahí los colores salen de los tokens; una prueba comprueba que coinciden.
- **Valores de la web copiados, no leídos de su carpeta:** en CI ese repositorio no existe (ADR 0003). Su diseño consta como aprobado por el usuario el 2026-12-24, con los mismos valores que `c2`.
- **Deuda:** 001/R17 (colores sueltos en TS) queda resuelta: el del ícono sale del SVG y el de la ventana, comprobado contra el token. 002/R29 (botón deshabilitado) ya la resolvió la T078 de la 005: se tacha. 001/R16 y 004/R15 no son de color y siguen.

## Impacto en arquitectura
- `docs/architecture.md`: la fila «Empaquetado» añade `build/icon.svg`. Sin ADR nuevo.
- `docs/roadmap.md`: 001/R17 y 002/R29 atendidas.
- `docs/deployment.md`: volver de la 0.6.0 a la 0.5.0.
- `AGENTS.md`: el ícono se regenera desde `build/icon.svg`, no desde el monograma.

## Riesgos y mitigaciones
- **Un estilo alcanza algo que no se ve en las muestras** (arranque, primer administrador, ajuste): se revisan a la vista en la tarea de estilos y con axe.
- **Una regla general le gana al botón de peligro** y lo pinta de rojo al pasar el ratón: `brand.e2e.ts` lo comprueba con el ratón encima. El análisis encontró que ya pasaba en `c2`.
- **Windows guarda el ícono anterior** en accesos directos ya creados: se mira en la prueba de entrega y se anota en `docs/deployment.md` si ocurre.
- **Un estado que las muestras no enseñan sale mal,** como pasó con el aviso de confirmación: la medición y las capturas recorren todas las vistas, no solo las de `c2`.
- **La web cambia un color después:** `brand-palette.test.ts` lleva la fecha de la copia y la comparación se repite antes de `/release`.
