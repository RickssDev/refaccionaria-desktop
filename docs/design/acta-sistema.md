---
status: draft
exploration: loop
threshold: 80
floor: 3
budget: 5
accepted: c2
score: 80
---

# Acta del ciclo del sistema de diseño

Pantalla medida: portada de la tienda (modo persuadir) · criterios: [criterios.json](criterios.json)
· brief: [brief.md](brief.md). Medición con `evaluate.mjs` (Playwright 1.65 instalado fuera del
proyecto, en la carpeta temporal de la sesión).

## Candidatos

| Candidato | Puertas | KPIs | Puntuación | Resultado | Informe |
|---|---|---|---|---|---|
| c1 | 11/12 (G-solapamiento a 900 px) | 8/10 (K4 orden, K8 titulares h3 a 900 px) | — | descartado: catálogo a la par del buscador en escritorio rompe el orden y encima renglones | `.ai/inspect/sistema-c1/report.md` |
| c2 | 12/12 | 10/10 | 80 | aceptado | `.ai/inspect/sistema-c2/report.md` |

## Resultado

**c2** — [candidatos/c2-pagina.html](candidatos/c2-pagina.html) · visor [candidatos/c2.html](candidatos/c2.html) → [system.html](system.html).

| KPI | Objetivo | Medido |
|---|---|---|
| K1 | "Buscar refacción" en la primera pantalla | a la vista en 390 y 1440 px ✅ |
| K2 | "Refaccionaria", "Elige tu moto" | 2/2 a la vista ✅ |
| K3 | 3 promesas del negocio | 3/3 ✅ |
| K4 | Buscar → Lo que más se pide → Envío gratis | en orden ✅ |
| K5 | JS ≤ 100 KB | 572 B ✅ |
| K6 | Peso ≤ 450 KB | 80 kB ✅ |
| K7 | CLS ≤ 0.1 | 0 ✅ |
| K8 | Titulares ≤ 3 líneas | ✅ |
| K9 | Atkinson Next y Mono cargadas | ✅ |
| K10 | 0 imágenes de muestra | 0 ✅ |

Rúbrica (evaluador independiente, perfil `critical`):

| Punto | Nota | Evidencia |
|---|---|---|
| jerarquía | 4 | film-390-00 / film-1440-00: titular y "Buscar refacción" dominan; al final, "Cuenta clara" y "¿No sabes cuál le queda?" quedan pegados |
| primera pantalla | 4 | film-390-00: marca, titular, Marca/Modelo/Año y botón en 844 px; 900-claro: el select Año se ve cortado |
| sistema | 4 | 1440-claro: renglones con dibujo, nº de parte mono, sello azul, importe; reglas dobles y borde dentado; "Cuenta clara" sin borde de nota |
| lectura | 4 | film-390-02 buena medida; 1440-claro hueco amplio entre descripción e importe |
| plantilla | 4 | "Nota", "Agregar a la nota", sellos de compatibilidad salen del oficio; hero partido y lista con flechas son patrones comunes |

Problemas señalados (para la spec de la portada, no bloquean el sistema):
1. Mismo intervalo entre secciones; separar "¿No sabes cuál le queda?" de "Cuenta clara".
2. Entre 900 y ~1100 px, "Año" en su propio renglón para que no se corte.
3. Renglones del catálogo a ≥ 1200 px en columnas con encabezado discreto o en un ancho más contenido.

## Imágenes de muestra
Ninguna. Piezas dibujadas para el proyecto (`dibujada`).

## Decisiones
| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-03 | diseño | Aceptación del sistema | c2 aceptado por criterios; pendiente de aprobación del usuario | /design-spec |
