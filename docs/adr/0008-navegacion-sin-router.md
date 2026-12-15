---
id: 0008
status: proposed
date: 2026-12-14
---

# ADR 0008 · Navegación del renderer con una máquina de estados, sin router

## Contexto
`docs/architecture.md → Frontend → Routing` prevé «router del cliente dentro de la ventana». La
spec 002 introduce las primeras pantallas reales: Crear administrador, Entrada, Contraseña nueva
y el marco con Usuarios, Mi contraseña y Bitácora. Qué pantalla se ve depende del estado que
decide el proceso main (¿hay perfiles?, ¿hay sesión?, ¿contraseña pendiente?, ¿la base migró?),
no de una URL: la ventana carga un solo `index.html` por `file://` y no hay barra de direcciones,
enlaces externos ni historial que conservar. Un router añadiría una dependencia (P3) o
reimplementaría uno.

## Decisión
- Una máquina de estados en `src/renderer/app/app-shell.tsx` elige la pantalla a partir del
  estado que devuelve `auth:get-state` y la sección activa del marco (estado local de React).
- Las secciones del marco se cambian con la Barra de la app y sus atajos (`Alt+U`, `Alt+B`,
  `Alt+C`); no hay URLs por pantalla ni botón «atrás».
- Si una spec futura necesita rutas profundas (p. ej. abrir una nota por folio), se revisa esta
  decisión con un ADR nuevo.

## Alternativas consideradas
- React Router o TanStack Router — rutas tipadas e historial, pero es una dependencia nueva para
  seis pantallas sin URLs y con la guarda real en el main.
- Rutas con `location.hash` propias — imita un router sin aportar nada a una app de una ventana.

## Consecuencias
- Positivas: sin dependencias; la pantalla siempre refleja el estado del main (no se puede
  «navegar» a una pantalla sin permiso); sencilla de probar en e2e.
- Negativas: sin historial ni enlaces profundos; si las secciones crecen mucho, el `app-shell`
  puede necesitar dividirse.
- Actualizar `docs/architecture.md → Frontend → Routing` al implementar (T090 de la spec 002).
