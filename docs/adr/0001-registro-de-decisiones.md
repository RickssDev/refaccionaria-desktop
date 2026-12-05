---
id: 0001
status: accepted
date: 2026-12-03
---

# ADR 0001 · Registrar decisiones arquitectónicas mediante ADRs

## Contexto
El proyecto tiene dos aplicaciones, un paquete compartido y varias integraciones externas. Las
decisiones de stack y de servicios cambian el costo y la seguridad, y deben poder explicarse al cliente.

## Decisión
Toda decisión arquitectónica relevante (stack, dependencias nuevas, servicios externos, cambios
que contradigan `docs/architecture.md`) se registra como ADR en `docs/adr/NNNN-<slug>.md` con la
plantilla `docs/templates/adr.md`. Un ADR aceptado no se edita: se reemplaza con otro que lo marca `superseded`.

## Alternativas consideradas
- Decisiones solo en specs — se pierden entre features y no hay un índice.
- Wiki externa — se separa del código y no la leen las skills.

## Consecuencias
- Positivas: historial explicable de por qué el stack es como es.
- Negativas: un archivo más por decisión.
