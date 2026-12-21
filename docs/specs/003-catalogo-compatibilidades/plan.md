---
spec: 003-catalogo-compatibilidades
status: approved   # corregido tras /analyze (rondas 1 y 2) y aprobado por el usuario 2026-12-21
constitution_version: 1.0.0
created: 2026-12-21
---

# Plan · 003 Catálogo y compatibilidades

> La constitución sigue en `draft`: este Constitution Check se hizo contra la versión 1.0.0 sin aprobar.

## Enfoque técnico
La migración `0003` crea categorías, modelos, productos y compatibilidades. Un servicio de
**catálogo** en el proceso main, sin Electron y probado con `node:sqlite` real, concentra reglas,
búsqueda y auditoría; cada cambio y su evento van en la misma transacción. La búsqueda compara
contra una **clave normalizada** guardada con el producto (sin acentos, mayúsculas, guiones,
diagonales ni espacios), con parámetros y sin comodines: una prueba de concepto con 5,000 productos
y 22,500 compatibilidades dio p95 de 10.8 ms (2026-12-21), así que no hace falta índice de texto.
El dinero estrena un módulo único en centavos enteros. El renderer añade la sección «Catálogo» para
los dos roles, siguiendo c2 y su "Pendiente del evaluador", sin router (ADR 0008) ni dependencias.

## Constitution Check
| Principio | Resultado | Justificación / ajuste | Cómo se verifica |
|---|---|---|---|
| P1 Ninguna implementación sin spec aprobada | ✅ | Spec 003 y `design.md` aprobados; commits `feat(003): T0xx …` | manual: `python .ai/bin/aidd.py drift` en `/review` |
| P2 Test primero | ✅ | Cada tarea de comportamiento empieza por su test | manual: orden de tareas en `/implement` |
| P3 Dependencias verificadas y registradas | ✅ | Ninguna dependencia nueva | test: `test/repo/dependencies.test.ts` (existente) |
| P4 Secretos fuera del repositorio | ✅ | La spec no maneja secretos | test: `gitleaks detect` en `/implement` y CI |
| P5 Arquitectura con ADR | ✅ | Encaja en `architecture.md` (Producto, Compatibilidad, dominio en `src/shared/domain`); sin ADR nuevo | manual: `/analyze` y `/review` |
| P6 Entrega solo con aprobación humana | ➖ | Lo aplica `/release` | — |
| P7 Respaldo antes de cambiar la base | ✅ | `0003` pasa por el migrador, que respalda antes | test: `migrations.test.ts` (respaldo `esquema-2` antes de `0003`) |
| P8 Migraciones versionadas y compatibles | ✅ | `0003-catalogo.sql` solo crea tablas y añade columnas nulas; `0001` y `0002` no se tocan | test: `migrations.test.ts` (base vacía, `schema-1.sqlite` y `schema-2.sqlite`) |
| P9 Autorización en el proceso main, por rol | ✅ | `catalog.read` (los dos roles) y `catalog.manage` (admin); cada canal declara la suya | test: `access.test.ts` (todos los canales) · e2e: `access.e2e.ts` |
| P10 Entrada validada, consultas parametrizadas | ✅ | Esquemas zod con longitudes; SQL fijo con parámetros, filtros opcionales incluidos | lint: regla de SQL de ESLint · test: `catalog-channels.test.ts` |
| P11 Electron endurecido | ✅ | Solo funciones nuevas en la lista cerrada del preload | e2e: `security.e2e.ts` |
| P12 100 % offline | ✅ | Nada usa red | e2e: `offline.e2e.ts` incluye el catálogo |
| P13 Dinero en centavos enteros | ✅ | `src/shared/domain/money.ts` es el único que lee y escribe importes, sin decimales flotantes; columnas `INTEGER` | test: `money.test.ts` · lint: ESLint rechaza `toFixed` y `parseFloat` en `src/` (regla nueva, con control en `lint-rules.test.ts`) |
| P14 Existencias solo por movimientos | ➖ | La spec no guarda ni muestra existencias (spec 004) | — |
| P15 Auditoría de lo que mueve dinero o inventario | ✅ | Alta, edición, precio, costo y baja con antes → después, en la transacción del cambio | test: `products-service.test.ts` y `lists-service.test.ts` (evento por operación; si falla el evento no hay cambio) |
| P16 Logs locales sin datos sensibles | ✅ | Los logs llevan ids; nunca el texto buscado, precios ni costos | test: `privacy.test.ts` |
| P17 Sin datos de tarjeta | ➖ | La spec no toca cobros | — |
| P18 Costo cero | ✅ | Sin licencias ni servicios | manual: `/review` |
| P19 Vulnerabilidades y modelo de amenazas | ✅ | Modelo de amenazas abajo. La alta previa de `plist` se corrigió aparte (ficha 2026-12-21-chore-plist) | test: SCA en CI |
| P20 Contrato entre renderer y main | ✅ | Canales, tipos y esquemas solo en `src/shared` | test: `pnpm typecheck` · e2e: `security.e2e.ts` |
| P21 Accesibilidad y teclado | ✅ | Buscar, filtrar, consultar y capturar sin ratón, con atajos visibles | e2e: `catalog.e2e.ts` y `product-form.e2e.ts` sin ratón y con axe |
| P22 La interfaz usa solo el sistema de diseño | ✅ | La primera tarea aplica los tokens y componentes de `design.md` | lint: stylelint · test: `design-tokens.test.ts` · test: `evaluate.mjs` con `criterios.json` y `criterios-alta.json` |

## Cambios por módulo
| Módulo | Cambio | Riesgo |
|---|---|---|
| `docs/design/system.md`, `docs/design/system.html`, `src/renderer/styles/tokens.css` | `--field-search`, anchos de columna y filtros, «Renglón de pieza», «Franja de búsqueda» | bajo |
| `migrations/0003-catalogo.sql` (nuevo), `test/fixtures/schema-2.sqlite` (nuevo) | Esquema del catálogo; base de v0.2.0 para el test | medio: hay bases con datos |
| `src/main/db/transaction.ts` (nuevo) | `inTransaction` sale de `auth-service.ts` (deuda 002/R20); auth, users, bootstrap y `support-reset.ts` lo importan de ahí | bajo |
| `src/shared/domain/money.ts` (nuevo) | `parseCents(texto)` y `formatCents(centavos)` con enteros | medio (P13) |
| `src/shared/domain/lookup-key.ts` (nuevo) | Clave normalizada para buscar y para unicidad | medio |
| `src/shared/domain/fitment.ts` (nuevo) | Rangos de años: validar, detectar encimados, comprobar un año, texto «2019–2024», resumen de compatibilidad del renglón, y leer «ft150 2020» como modelo y año | medio |
| `src/main/catalog/catalog-queries.ts` (nuevo) | Búsqueda, ficha, opciones y código propuesto | medio |
| `src/main/catalog/products-service.ts` (nuevo) | Alta, edición, activar/desactivar, avisos y auditoría | alto |
| `src/main/catalog/lists-service.ts` (nuevo) | Modelos y categorías | medio |
| `src/main/audit/audit-log.ts` | Tipo e id del objeto (`target_kind`, `target_id`) | medio |
| `src/main/ipc/channels/catalog.ts` (nuevo), `src/main/bootstrap.ts` | 12 canales y su cableado | medio |
| `src/shared/access/policy.ts`, `src/shared/ipc/channels.ts`, `src/shared/schemas/catalog.ts` (nuevo), `src/preload/index.ts` | Permisos, canales, esquemas y API | medio |
| `src/renderer/components/use-shortcuts.ts` | `Shift` en los atajos, sin repetición ni composición (deuda 002/R31): hoy `Ctrl+Shift+G` se leería como `Ctrl+G` | medio: lo usan todas las pantallas |
| `src/renderer/components/app-bar.tsx`, `src/renderer/app/app-shell.tsx` | Sección «Catálogo» `Alt+T`, inicial para los dos roles; pregunta antes de salir de una captura con cambios | medio: cambia lo primero que se ve al entrar |
| `src/renderer/components/field.tsx`, `src/renderer/components/select-field.tsx` (nuevo) | Campo con tecla visible, mono y aviso; desplegable del sistema | bajo |
| `src/renderer/catalog/` (nuevo): `catalog-screen.tsx`, `search-strip.tsx`, `piece-row.tsx`, `product-sheet.tsx`, `product-form.tsx`, `fitments-editor.tsx`, `model-dialog.tsx`, `lists-screen.tsx` | Pantallas de `design.md` | medio |
| `src/renderer/audit/audit-screen.tsx`, `src/renderer/audit/audit-text.ts` (nuevo) | Textos de los eventos nuevos, fuera de la pantalla | bajo |
| `src/renderer/account/my-password-screen.tsx` | Quita «Las secciones del negocio llegan en próximas versiones» | bajo |
| `src/renderer/styles/base.css`, `src/renderer/design-preview/main.tsx` | Estilos con tokens; vistas del catálogo y del alta con datos de ejemplo | bajo |
| `eslint.config.js` | Regla P13 (`toFixed`, `parseFloat`) | bajo |
| `e2e/catalog.e2e.ts`, `e2e/product-form.e2e.ts` (nuevos); `access`, `auth`, `users`, `offline`, `security` y `packaged` | Flujos nuevos; los existentes entran ahora por «Catálogo» | medio |
| `docs/architecture.md`, `docs/security.md`, `docs/observability.md`, `docs/deployment.md`, `.ai/project.yaml`, `docs/roadmap.md` | Ver Impacto en arquitectura | bajo |

## Contratos y datos

### Migración `0003-catalogo.sql` (expand)
```sql
CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
) STRICT;                                    -- + INSERT de las seis iniciales, con UUID fijos (CA10)

CREATE TABLE vehicle_models (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('moto','cuatrimoto')),
  make TEXT NOT NULL, make_key TEXT NOT NULL,
  name TEXT NOT NULL, name_key TEXT NOT NULL,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  UNIQUE (make_key, name_key)
) STRICT;

CREATE TABLE products (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL, code_key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL, name_key TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id),
  part_number TEXT, part_key TEXT,           -- puede repetirse
  brand TEXT, size TEXT, location TEXT, notes TEXT,
  price_cents INTEGER NOT NULL CHECK (price_cents BETWEEN 1 AND 99999999),
  cost_cents INTEGER CHECK (cost_cents BETWEEN 0 AND 99999999),   -- NULL = «Sin costo»
  universal INTEGER NOT NULL DEFAULT 0 CHECK (universal IN (0,1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  search_key TEXT NOT NULL,                  -- claves de código, nº de parte, medida, nombre y marca, una por línea
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
) STRICT;                                    -- + índices por nombre, nº de parte y categoría

CREATE TABLE product_fitments (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  model_id TEXT NOT NULL REFERENCES vehicle_models(id),   -- en uso → no se elimina
  year_from INTEGER, year_to INTEGER,        -- NULL,NULL = todos los años; to NULL = en adelante
  CHECK (year_to IS NULL OR (year_from IS NOT NULL AND year_to >= year_from))
) STRICT;                                    -- + índices (model_id, product_id) y (product_id)

ALTER TABLE audit_events ADD COLUMN target_kind TEXT;   -- 'producto' | 'modelo' | 'categoria'; NULL = perfil o ninguno
ALTER TABLE audit_events ADD COLUMN target_id TEXT;
CREATE TRIGGER products_no_delete BEFORE DELETE ON products
  BEGIN SELECT RAISE(ABORT, 'los productos no se borran'); END;
```
Los triggers de `audit_events` siguen vigentes tras el `ALTER` (comprobado en la prueba de concepto).

### Reglas de datos
- **Clave normalizada:** sin acentos ni mayúsculas, `×` como `x`, y solo letras y números. La búsqueda se parte por espacios y cada palabra debe aparecer en algún campo; un texto sin letras ni números no encuentra nada.
- **Orden:** con moto elegida, los universales al final (CA3); dentro de cada grupo, código exacto → nº de parte exacto → nombre (CA2).
- **Código propuesto:** el mayor código solo numérico de hasta 9 cifras más uno, con al menos cuatro cifras (`0001`); los más largos (códigos de fábrica) no cuentan. Si su clave ya está ocupada, el siguiente libre: la propuesta siempre es válida. Si alguien lo ocupa antes de guardar, se rechaza como repetido.
- **Años:** de 1950 al año siguiente al del reloj del main; sin rangos encimados del mismo modelo. Hasta 200 compatibilidades por producto.
- **Clave vacía:** código, nombre, marca, modelo y categoría necesitan al menos una letra o un número; si no, error en su campo.
- **Marca de moto:** al **agregar** un modelo, si la marca ya existe con otra escritura («italika»), se usa la registrada. Al **editar**, escribir la marca de otra forma, o con un nombre que aún no existe, la corrige en **todos** sus modelos; si el nombre nuevo ya es otra marca registrada, solo ese modelo pasa a ella. Antes de guardar, la pantalla dice cuántos modelos cambian.
- **Importes escritos:** dígitos, `$` y espacios opcionales, punto para los centavos (hasta dos) y comas solo como separador de miles bien colocado («1,234.50»). «12,50» o «1,23» se rechazan en su campo: «Usa punto para los centavos: 12.50».
- **Universal con modelos:** el main lo rechaza en el campo de compatibilidades; la pantalla pide confirmar antes de quitarlos, y al cancelar todo queda como estaba.
- **Compatibilidad en el renglón:** sin moto elegida, el primer modelo por orden alfabético con sus años y «y N más» (N = otros modelos): «Italika FT150 2008–2012, 2015–2020 y 2 más»; sin rango, «todos los años». Varios rangos del mismo modelo cuentan como uno. Con moto elegida, solo los años de ese modelo. «Universal» o «Sin registrar» cuando corresponde.
- **Longitudes:** código 20 · nombre 80 · nº de parte 40 · marca de la pieza 40 · medida 30 · anaquel 20 · notas 300 · marca y modelo de moto 40 · categoría 40 · búsqueda 100.
- **Quién avisa de un texto largo:** la pantalla no recorta lo escrito: comprueba el largo con las mismas constantes que el servicio y muestra el error en su campo sin enviar; el servicio lo repite. En la búsqueda, la pantalla muestra «Escribe 100 caracteres o menos» sin consultar. Los esquemas zod son solo el tope contra abuso (1,000 caracteres por campo, 500 compatibilidades y 100 en la búsqueda): pasarlo responde `INVALID_INPUT`, y desde la pantalla no se llega ahí, ni pegando un texto enorme.
- Los importes cruzan como **texto** al guardar; el main los convierte a centavos y devuelve el error por campo. Al leer, cruzan en centavos.

### Canales IPC
| Canal | Permiso | Entrada | Salida (`data`) |
|---|---|---|---|
| `catalog:search` | `catalog.read` | `{text?, modelId?, year?, categoryId?, offset?}` | `{items (≤ 50), total, universalTotal}`; solo activos |
| `catalog:search-inactive` | `catalog.manage` | igual | igual; solo inactivos |
| `catalog:get` | `catalog.read` | `{productId}` | `{status:'ok', product}` · `{status:'not-found'}` |
| `catalog:options` | `catalog.read` | — | `{categories, models}` con cuántos productos los usan |
| `catalog:next-code` | `catalog.manage` | — | `{code}` |
| `catalog:create-product` | `catalog.manage` | `{product, accepted}` | `ok {id}` · `invalid {fields}` · `duplicate-code {code, name, active}` · `confirm {warnings}` |
| `catalog:update-product` | `catalog.manage` | `{productId, product, accepted}` | igual, sin `id` |
| `catalog:set-active` | `catalog.manage` | `{productId, active}` | `ok` |
| `catalog:save-model` | `catalog.manage` | `{modelId?, kind, make, name}` | `ok {id}` · `invalid {fields}` · `duplicate` |
| `catalog:delete-model` | `catalog.manage` | `{modelId}` | `ok` · `in-use {products}` |
| `catalog:save-category` | `catalog.manage` | `{categoryId?, name}` | `ok {id}` · `invalid {fields}` · `duplicate` |
| `catalog:delete-category` | `catalog.manage` | `{categoryId}` | `ok` · `in-use {products}` |

- Cada elemento de `items` trae `id, code, name, categoryName, partNumber, size, location, priceCents, costCents, notes, universal, active` y `fitments: [{modelId, make, model, yearFrom, yearTo}]`: alcanza para el renglón abierto sin otra consulta.
- `confirm` cubre los dos avisos que dejan guardar: nº de parte repetido (`duplicate-part`, con el producto que lo tiene) y precio menor que el costo (`price-below-cost`). El aviso aparece junto al campo y un segundo «Guardar» sin cambios los acepta (`accepted: true`).
- `catalog:get` de un producto inactivo pedido por un empleado responde `not-found` y deja `access.denied` en la bitácora (CA12).
- Duplicar no tiene canal propio: el alta se abre con lo que devuelven `catalog:get` y `catalog:next-code`, con el nº de parte vacío (CA6).

### Qué ve cada rol
| Pantalla / elemento | admin | empleado | Test |
|---|---|---|---|
| «Catálogo» `Alt+T`, pantalla inicial tras entrar | ✓ | ✓ | e2e `catalog.e2e.ts` |
| Buscar `F2`, moto `F3`, categoría `F4`, quitar moto `Alt+Q`, ficha `Enter` (con precio y costo) | ✓ | ✓ | e2e `catalog.e2e.ts` |
| Agregar, editar, duplicar, desactivar, inactivos, motos y categorías, y sus atajos | ✓ | — (no existen en el DOM; el atajo no hace nada) | e2e `access.e2e.ts` |
| Llamar los canales de `catalog.manage` desde la consola | permitido | `FORBIDDEN` y bitácora | e2e `access.e2e.ts` |

### Pantallas y estados (`design.md`, c2)
| Pantalla | Estados | Accesibilidad medible |
|---|---|---|
| Catálogo | lista · vacío (con acción solo para admin) · sin resultados · filtrado por moto · inactivos · más de 50 («Ver más») · fallo al cargar | `role="search"`; radios en `fieldset` con ↑ ↓; total en `role="status"` montado desde el inicio; foco en el buscador al abrir |
| Ficha | activa · inactiva (admin) · «Sin costo» · «Compatibilidad sin registrar» | `h1` con el nombre; `Esc` vuelve al renglón de origen |
| Alta, edición y duplicado | reposo · errores por campo · avisos por confirmar · guardando · guardado | obligatorios primero; errores con `aria-describedby`; foco al primer error; «Guardar y capturar otro» devuelve el foco a Nombre; `Esc` con cambios pide confirmar |
| Motos y categorías | listas · vacía · en uso · repetido | radios en `fieldset`; diálogos con retorno del foco |

El buscador espera 120 ms sin teclear antes de consultar y descarta respuestas viejas.

**Moto y año en un solo campo (`F3`):** es un `combobox` con su lista. Se escribe «ft150 2020» y se
elige con ↑ ↓ y `Enter`; cada opción se lee completa («Italika FT150 2020»). Si la última palabra es
un año válido (1950 al siguiente) y ningún modelo contiene todas las palabras, se toma como año; sin
año, se filtra por cualquier año. Hasta 8 opciones; sin coincidencias, «No tenemos registrada esa
moto». `Esc` cierra la lista y deja el filtro que había; `Alt+Q` lo quita.

**Salir del alta con cambios:** `Esc`, `Alt+T`, `Alt+U`, `Alt+B`, `Alt+C`, la barra con el ratón y
`Ctrl+Q` (cerrar sesión) abren el mismo diálogo, «¿Descartar lo que escribiste?»; al seguir
capturando, el foco vuelve al campo y no se pierde nada. Sin cambios, se sale sin preguntar.

## Estrategia de pruebas
- **Unitarias:** `money.test.ts` (ida y vuelta, comas bien y mal colocadas, tres decimales, negativos, máximos), `lookup-key.test.ts` (ejemplos de CA2), `fitment.test.ts` (rangos, encimados, límites de año), `use-shortcuts.test.ts`, `audit-text.test.ts`, `policy.test.ts`.
- **Integración con `node:sqlite`:** `migrations.test.ts`, `catalog-queries.test.ts`, `products-service.test.ts`, `lists-service.test.ts`, `audit-log.test.ts`, `catalog-channels.test.ts`, `access.test.ts`, `privacy.test.ts`.
- **Rendimiento:** `catalog-performance.test.ts` carga 5,000 productos, 300 modelos y 20,000 compatibilidades en una transacción y mide 200 consultas variadas; p95 < 100 ms en el main, para dejar margen a la pantalla. Un e2e mide de la tecla al resultado con esa misma base (p95 de 30 búsquedas < 300 ms). Esos umbrales son de la PC de desarrollo; en CI, más lento, ambos tests usan el triple como tope.
- **e2e (Electron):** `catalog.e2e.ts` y `product-form.e2e.ts`, sin ratón y con axe, dos pasadas. En archivos separados y con carpeta de datos propia, para poder correr a la vez.
- **Diseño:** `evaluate.mjs` sobre la vista de diseño, catálogo y alta en paralelo; Ficha y Motos y categorías pasan las puertas con `criterios-gestion.json`.

## Modelo de amenazas
Flujo: usuario → renderer → preload → registro IPC (emisor, permiso, zod) → servicio de catálogo →
SQLite. Límite de confianza: renderer → main. Actores: empleado que quiere cambiar precios o culpar
a otro; renderer comprometido.

| ID | Amenaza (STRIDE) | Categoría OWASP | Componente | Control | Test |
|---|---|---|---|---|---|
| TM1 | Elevación: un empleado o alguien sin sesión modifica el catálogo o ve inactivos | A01:2025 | registro IPC, `policy.ts`, `catalog:get` | Permiso por canal, denegar por defecto; inactivos en canal propio; `not-found` con registro | `access.test.ts` · e2e `access.e2e.ts` |
| TM2 | Manipulación: instrucciones de base de datos o comodines en la búsqueda o los campos | A05:2025 | `catalog-queries`, servicios | SQL fijo con parámetros; comparación literal, sin `LIKE`; clave con solo letras y números | `catalog-queries.test.ts` · `catalog-channels.test.ts` |
| TM3 | Manipulación: marcado en nombres o notas que se ejecuta al mostrarse | A05:2025 | pantallas | React escapa el texto; sin HTML crudo; CSP estricta | e2e `product-form.e2e.ts` (marcado literal en lista, ficha y bitácora) |
| TM4 | Repudio: negar o atribuir a otro un cambio de precio | A09:2025 | servicios, `audit_events` | Actor tomado de la sesión del main; antes → después en la misma transacción; bitácora solo anexada | `products-service.test.ts` · `audit-log.test.ts` |
| TM5 | Manipulación: importes o años fuera de rango, o combinaciones incoherentes, sin pasar por la pantalla | A06:2025 | esquemas, servicios, `CHECK` | El main repite todas las reglas; la base rechaza lo que se escape | `products-service.test.ts` · `catalog-channels.test.ts` |
| TM6 | DoS: textos enormes o páginas sin límite | A06:2025 | esquemas, consultas | Longitudes máximas, 50 por página, 200 compatibilidades por producto | `catalog-channels.test.ts` · `catalog-performance.test.ts` |
| TM7 | Divulgación: precios, costos o búsquedas en el log | A09:2025 | servicios, logger | Los logs solo llevan ids, acción y nombres de campo | `privacy.test.ts` |

Casos de abuso de la spec → TM1 (CA12), TM2 y TM3 (CA13), TM4 (CA14). Los riesgos RS3.a y RS3.b
siguen mitigados: los canales nuevos entran en la matriz y en `access.test.ts`.

## Trazabilidad
| Criterio de aceptación | Cambio(s) | Test(s) |
|---|---|---|
| CA1: lista de activos para los dos roles | `catalog-queries`, `catalog-screen`, `piece-row`, `app-shell` | `catalog-queries.test.ts` · e2e `catalog.e2e.ts` · evaluate.mjs con `criterios.json` · verificación manual: Catálogo a 1366 y 1920 px contra `candidatos/c2-catalogo.html` |
| CA2: búsqueda normalizada y orden | `lookup-key`, `catalog-queries`, `search-strip` | `lookup-key.test.ts` · `catalog-queries.test.ts` · e2e `catalog.e2e.ts` |
| CA3: filtro por moto y año, universales al final | `fitment`, `catalog-queries`, `search-strip` | `catalog-queries.test.ts` · e2e `catalog.e2e.ts` |
| CA4: ficha | `catalog:get`, `product-sheet` | `catalog-queries.test.ts` · e2e `catalog.e2e.ts` (admin y empleado) |
| CA5: alta, código propuesto y repetidos | `products-service`, `product-form` | `products-service.test.ts` · e2e `product-form.e2e.ts` · evaluate.mjs con `criterios-alta.json` · verificación manual: Alta a 1366 y 1920 px contra `candidatos/c2-alta.html` y las correcciones del acta |
| CA6: duplicar | `product-form` | e2e `product-form.e2e.ts` (nada guardado hasta confirmar) |
| CA7: validación por campo e importes exactos | `money`, `products-service`, `field.tsx` | `money.test.ts` · `products-service.test.ts` · e2e `product-form.e2e.ts` |
| CA8: compatibilidades y universal | `fitment`, `products-service`, `fitments-editor` | `fitment.test.ts` · `products-service.test.ts` · e2e `product-form.e2e.ts` |
| CA9: modelos, también dentro del alta | `lists-service`, `model-dialog`, `lists-screen` | `lists-service.test.ts` · e2e `product-form.e2e.ts` (no se pierde lo escrito) |
| CA10: categorías e iniciales | `0003`, `lists-service`, `lists-screen` | `migrations.test.ts` · `lists-service.test.ts` · e2e `catalog.e2e.ts` |
| CA11: desactivar y reactivar | `products-service`, `catalog-screen`, `product-sheet` | `products-service.test.ts` · `migrations.test.ts` (no se borran) · e2e `catalog.e2e.ts` |
| CA12 (abuso): solo el admin modifica | `policy.ts`, canales, `catalog:get` | `access.test.ts` · `catalog-channels.test.ts` · e2e `access.e2e.ts` |
| CA13 (abuso): texto literal o rechazado | esquemas, consultas, pantallas | `catalog-queries.test.ts` · `catalog-channels.test.ts` · e2e `product-form.e2e.ts` |
| CA14: bitácora de cada cambio | servicios, `audit-log`, `audit-text` | `products-service.test.ts` y `lists-service.test.ts` (evento por operación; sin cambios no hay evento; si falla el evento no hay cambio) · `audit-text.test.ts` · e2e `product-form.e2e.ts` |
| TM1: modificar sin permiso | `policy.ts`, canales | `access.test.ts` · e2e `access.e2e.ts` |
| TM2: instrucciones o comodines | `catalog-queries` | `catalog-queries.test.ts` · `catalog-channels.test.ts` |
| TM3: marcado en los datos | pantallas | e2e `product-form.e2e.ts` |
| TM4: repudio de cambios de precio | servicios, `audit_events` | `products-service.test.ts` · `audit-log.test.ts` |
| TM5: datos incoherentes sin pasar por la pantalla | servicios, `CHECK` | `products-service.test.ts` · `catalog-channels.test.ts` |
| TM6: volumen | esquemas, consultas | `catalog-channels.test.ts` · `catalog-performance.test.ts` |
| TM7: datos en el log | servicios | `privacy.test.ts` |
| RNF: resultados en < 300 ms (p95) con 5,000 productos | `catalog-queries`, `search-strip` | `catalog-performance.test.ts` · e2e `catalog.e2e.ts` |
| RNF: WCAG 2.2 AA y teclado completo | pantallas | e2e con axe y sin ratón |
| RNF: sin red | — | e2e `offline.e2e.ts` |
| RNF: importes exactos | `money` | `money.test.ts` |
| RNF: actualizar desde v0.2.0 conserva perfiles y bitácora | `0003` | `migrations.test.ts` con `schema-2.sqlite` · verificación manual: instalar sobre v0.2.0 (prueba de entrega) |

## Observabilidad
- **Logs nuevos** (`info`; `actorId`, `operationId`, `targetId` y, en ediciones, nombres de campo): `product.created`, `product.updated`, `product.price-changed`, `product.deactivated`, `product.reactivated`, `model.created`, `model.updated`, `model.deleted`, `category.created`, `category.updated`, `category.deleted`; un código o nombre repetido, o un elemento en uso, deja `<acción>.rejected` (`warn`, con motivo).
- **Eventos de auditoría:** los mismos nombres, en la transacción del cambio. Una edición que cambia precio o costo deja `product.price-changed` con antes → después; si cambia además otros campos, también `product.updated` con los campos y las compatibilidades antes → después. Los rechazos por repetido o en uso quedan como `rechazado`; un error de captura no genera evento. Tests en la fila CA14.
- **Forma de los eventos** (tipos en `src/shared/schemas/catalog.ts`, los usan el servicio y `audit-text`). `target_name`: «código · nombre» del producto, «marca modelo» o nombre de la categoría. `detail`, siempre con textos legibles en ese momento y nunca ids:
  - `product.created`: `{priceCents, costCents, universal, fitments: [texto]}`.
  - `product.price-changed`: `{price?: {from, to}, cost?: {from, to}}` en centavos; solo lo que cambió.
  - `product.updated`: `{fields: [campo], fitments?: {from: [texto], to: [texto]}}`; «Universal» es un texto más.
  - `product.deactivated`, `product.reactivated`, `*.deleted`, `model.created` y `category.created`: sin `detail`.
  - `model.updated`: `{from, to, models}` (`models` = cuántos cambiaron con la marca); `category.updated`: `{from, to}`.
  - Rechazos: `{reason: 'duplicate' | 'in-use', products?}`.
- **Métricas y alertas:** no aplica (sin servidor).
- **Verificación tras la entrega:** dar de alta un producto, cambiar su precio y ver los dos eventos en «Bitácora».

## Rollout
- Feature flag: no aplica; un solo equipo y una versión completa.
- Orden de despliegue: un instalador (v0.3.0); al arrancar, respaldo → migración `0003` → app.
- Compatibilidad: no conviven versiones. v0.2.0 no conoce el esquema 3.
- Rollback: reinstalar v0.2.0 y restaurar `backups/refaccionaria-…-esquema-2.sqlite`; se pierde lo capturado en el catálogo. Se añade a `docs/deployment.md`.
- Métricas a vigilar tras el deploy: `db.migration.failed`, `ipc.failed` y `app.fatal` en el log local.

## Decisiones (→ ADR si son arquitectónicas)
- **Búsqueda:** clave normalizada y comparación literal, frente a índice de texto completo (no encuentra fragmentos como «9018») o filtrar en el renderer (rompería el límite de 50 y los permisos). Comprobado con una prueba de concepto el 2026-12-21.
- **Una sola spec y un solo plan**, aunque pase de 10 criterios (decisión del usuario, 2026-12-21).
- **Orden de paginación:** por posición (`offset`): un solo equipo y listas cortas; no hay altas simultáneas que lo descuadren.
- **Avisos que dejan guardar:** los decide el main (`confirm`), para que valgan aunque la pantalla falle.
- **Pantalla inicial:** «Catálogo» para los dos roles; sustituye a «Usuarios» (admin) y «Mi contraseña» (empleado) del plan 002, que eran provisionales. Supuesto de este plan.
- **Bitácora:** columnas `target_kind` y `target_id` en lugar de reutilizar `target_user_id`, que es de perfiles.
- **Deuda 002 que se paga aquí** porque el código la usa: R20 (`inTransaction`) y R31 (atajos). El resto sigue en el roadmap.
- **Moto y año en un solo campo** (decisión del usuario, 2026-12-21; A11).
- **Preguntar antes de salir de una captura con cambios**, también al cambiar de sección o cerrar sesión (decisión del usuario, 2026-12-21; A16). Cerrar la ventana con la X no pregunta: supuesto de este plan.
- **Corregir una marca la cambia en todos sus modelos** (decisión del usuario, 2026-12-21; A9). Pasar un modelo a otra marca ya registrada mueve solo ese modelo: supuesto de este plan, para poder arreglar un modelo capturado en la marca equivocada.
- Sin ADR nuevos.

## Impacto en arquitectura
- `docs/architecture.md`: módulo Main · catálogo, dominio en uso, entidades existentes, canales (13 → 25) y secciones del Marco. Proveedor sigue pendiente.
- `docs/security.md`: el empleado también lee el costo (riesgo aceptado, decisión del usuario, 2026-12-21).
- `docs/observability.md` y `.ai/project.yaml`: eventos de modelos y categorías (`catalog_list_write`).
- `docs/deployment.md`: rollback de 0.3.0 a 0.2.0.

## Riesgos y mitigaciones
- **Migrar bases con datos:** solo crea y añade columnas; respaldo previo y test sobre una base de v0.2.0.
- **Los e2e existentes suponen la pantalla inicial anterior:** se ajustan en la misma tarea que cambia la navegación.
- **Cambiar `use-shortcuts` afecta a todas las pantallas:** test propio antes del cambio y e2e de la 002 completos después.
- **Claves normalizadas demasiado laxas:** «AB-1» y «AB1» cuentan como el mismo código; es lo que pide CA5, y el mensaje dice qué producto lo tiene.
- **Tamaño:** cerca de 45 archivos; las tareas van de datos a pantallas, y cada bloque deja los tests en verde.
