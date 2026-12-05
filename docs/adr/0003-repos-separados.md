---
id: 0003
status: accepted
date: 2026-12-03
---

# ADR 0003 · Web y escritorio en repositorios separados

## Contexto
El cliente elegirá entre dos propuestas: la app de escritorio offline y la web. Ambas son
proyectos grandes. Al inicializar se propuso un monorepo con un paquete compartido.

## Decisión
Cada propuesta vive en su propio repositorio (decisión del usuario, 2026-12-03):
`refaccionaria-desktop` (este; carpeta local `refaccionaria-escritorio`) y `refaccionaria-web`. Cada uno tiene su constitución, su
arquitectura, sus specs y su copia del sistema de diseño. No comparten código ni base de datos.

## Alternativas consideradas
- Monorepo con `packages/shared` — escribe una sola vez la lógica de inventario y dinero, pero mezcla dos productos con ciclos de entrega distintos.
- Paquete compartido publicado — añade un tercer repositorio y versionado para dos proyectos que quizá nunca convivan.

## Consecuencias
- Positivas: cada repo es autónomo y se entrega por separado; el cliente recibe solo lo que elige.
- Negativas: la lógica de dominio (cálculos en centavos, movimientos de inventario, nómina) y el sistema de diseño se duplican; un cambio en uno no llega al otro. Si el cliente eligiera ambas, se evaluaría extraer un paquete común con un ADR nuevo.
