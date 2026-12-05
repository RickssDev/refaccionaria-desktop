# Refaccionaria Escritorio

App de escritorio **offline** para un taller de motos y cuatrimotos: inventario de refacciones,
ventas de mostrador con nota térmica y Point Smart manual, gastos, ganancias y nómina semanal.
La usan el admin y hasta dos empleados en una PC con Windows. Etapa: MVP. Es una de dos
propuestas; la web está en el repo `refaccionaria-web` y no se sincroniza con esta.

> Antes de cualquier cambio lee [docs/constitution.md](docs/constitution.md). Si algo aquí
> contradice la constitución, prevalece la constitución.

## Stack
TypeScript · Electron · React/Vite · SQLite local · pnpm · Vitest · tipo: `fullstack` (renderer + proceso main)

## Comandos
```bash
# TODO(init): los fija la spec 001-proyecto-base. Propuesta:
pnpm install        # instalar
pnpm dev            # app en modo desarrollo
pnpm test           # tests (Vitest)
pnpm lint && pnpm typecheck
pnpm build:win      # instalador .exe
```

## Flujo de trabajo
1. `/specify` → spec en `docs/specs/NNN-<slug>/spec.md`
   - Con pantallas: `/design-spec NNN` → criterios de diseño, ciclo de candidatos y `design.md` aprobado
2. `/plan` → `plan.md` con Constitution Check
3. `/tasks` → `tasks.md`
4. `/analyze` → verificación independiente de consistencia → `analysis.md`
5. `/implement` → solo tareas aprobadas, una a la vez, con tests
6. `/review` → contra spec, plan y constitución → `review.md`
7. `/release` → versión, changelog, instalador y, con tu aprobación, entrega

Trabajo que no añade comportamiento (carriles ligeros, ficha en `docs/changes/`): `/fix` para un
bug, `/refactor` para deuda sin cambio de comportamiento, `/chore` para dependencias,
configuración y docs. Si el cambio crece o toca contratos, datos o seguridad, pasa al flujo
completo. `/sync` concilia lo que se hizo fuera del flujo.

Usa `/clarify` para cerrar ambigüedades de una spec antes de aprobarla. Sistema de diseño:
`/design-spec system`. Estado de todas las specs: `python .ai/bin/aidd.py status`.

No implementes sin spec aprobada o ficha abierta de un carril. No hagas commit sin que pasen `pnpm test` y `pnpm lint`.
Nunca entregues un instalador sin aprobación explícita; sigue [docs/deployment.md](docs/deployment.md).
Nunca escribas secretos en el código, los logs ni los docs.

## Reglas y estilo
- Sin red en tiempo de ejecución (P12); Electron endurecido (P11).
- Dinero siempre en centavos enteros (P13); existencias solo por movimientos (P14).
- Todo canal IPC con guarda de rol y validación zod en el main (P9, P10).
- Flujos de mostrador completos con teclado y atajos visibles (P21).
- Archivos y carpetas en `kebab-case`; componentes React en `PascalCase`; identificadores en inglés, textos de UI en español (MX).
- Commits: Conventional Commits (`feat(012): T003 …`); SemVer y `CHANGELOG.md` (Keep a Changelog).
- La revisión de diseño la hace cada skill por su cuenta (plugin `design` de Anthropic no habilitado).

## Mapa del repositorio
| Ruta | Contenido |
|---|---|
| `src/main/` | Proceso main: IPC, datos, respaldos, impresión (spec 001) |
| `src/preload/` | API cerrada expuesta al renderer (spec 001) |
| `src/renderer/` | Pantallas React (spec 001) |
| `src/shared/` | Dominio y esquemas zod (spec 001) |
| `migrations/` | Migraciones de SQLite (spec 001) |
| `docs/` | Constitución, arquitectura, specs, ADRs, diseño, seguridad |
| `.ai/` | Configuración del flujo AI-DD y validador `aidd.py` |

## Documentación
- [Constitución](docs/constitution.md) — principios innegociables
- [Arquitectura](docs/architecture.md)
- [Despliegue](docs/deployment.md) — instalador, entrega y rollback
- [Seguridad](docs/security.md) — datos sensibles, auth, herramientas y excepciones
- [Observabilidad](docs/observability.md) — log local y auditoría
- [Sistema de diseño](docs/design/system.md) — tokens y componentes · [vista](docs/design/system.html)
- [Roadmap](docs/roadmap.md) — etapa actual y objetivos
- [Specs](docs/specs/README.md)
- [ADRs](docs/adr/)
- [Plantillas](docs/templates/)
