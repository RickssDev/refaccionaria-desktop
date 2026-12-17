# Evaluación de http://127.0.0.1:4178/?pantalla=marco

Criterios: `docs/specs/002-usuarios-sesion/design/criterios.json` · anchos: 1366, 1920

## Puertas

| Puerta | Resultado | Detalle |
|---|---|---|
| G-desborde · Sin desplazamiento horizontal | ✅ |  |
| G-h1 · Un solo h1 por página | ✅ |  |
| G-contraste · Contraste de texto ≥ 4.5:1 (≥ 3:1 en texto grande) | ✅ |  |
| G-tokens · Solo colores del sistema | ✅ |  |
| G-solapamiento · Ningún texto tapado por otro texto o por un elemento pintado | ✅ |  |
| G-aparece · Todo el contenido aparece al recorrer la página | ✅ |  |
| G-imagenes · Toda imagen declara su origen (data-origen) | ✅ |  |
| G-foco · Foco visible en todo elemento interactivo | ✅ |  |
| G-reducido · Todo visible con movimiento reducido | ✅ |  |

## KPIs

| KPI | Objetivo | Medido | Resultado |
|---|---|---|---|
| K3 · Identidad y navegación del marco | Salir · Mi contraseña · Usuarios · Bitácora · Administrador | 5/5 a la vista | ✅ |
| K4 · Límite de perfiles | 3 perfiles, 2 administradores | 1/1 presentes | ✅ |
| K5 · Titulares | 2 | ≤ 2 líneas | ✅ |
| K6 · Estabilidad visual | 0.1 | 0.001 | ✅ |
| K7 · Fuentes de marca | Atkinson Hyperlegible Next · Atkinson Hyperlegible Mono | cargadas | ✅ |
| K8 · Imágenes de muestra | 0 | 0 | ✅ |

**Imágenes de muestra (sustituir antes de publicar):** ninguna

**Medición:** pasa → evaluar la rúbrica (evaluacion.md §4)

## Capturas

- film-1366-00.png
- 1366-claro.png
- film-1920-00.png
- 1920-claro.png
- 1366-reducido.png
- 1920-reducido.png
