-- 0003 · Catálogo de productos y compatibilidades (spec 003). Solo crea y añade columnas (expand).
CREATE TABLE categories (
  id TEXT PRIMARY KEY,                       -- UUID v7
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE,             -- clave normalizada (src/shared/domain/lookup-key.ts)
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;

INSERT INTO categories (id, name, name_key, created_at, updated_at) VALUES
  ('019b4000-0000-7000-8000-000000000001', 'Llantas', 'llantas', unixepoch() * 1000, unixepoch() * 1000),
  ('019b4000-0000-7000-8000-000000000002', 'Balatas', 'balatas', unixepoch() * 1000, unixepoch() * 1000),
  ('019b4000-0000-7000-8000-000000000003', 'Baleros', 'baleros', unixepoch() * 1000, unixepoch() * 1000),
  ('019b4000-0000-7000-8000-000000000004', 'Aceites', 'aceites', unixepoch() * 1000, unixepoch() * 1000),
  ('019b4000-0000-7000-8000-000000000005', 'Piezas de motor', 'piezasdemotor', unixepoch() * 1000, unixepoch() * 1000),
  ('019b4000-0000-7000-8000-000000000006', 'Tornillería', 'tornilleria', unixepoch() * 1000, unixepoch() * 1000);

CREATE TABLE vehicle_models (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('moto', 'cuatrimoto')),
  make TEXT NOT NULL,
  make_key TEXT NOT NULL,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (make_key, name_key)
) STRICT;

CREATE TABLE products (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  code_key TEXT NOT NULL UNIQUE,             -- también frente a inactivos (CA5)
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id),
  part_number TEXT,
  part_key TEXT,                             -- puede repetirse
  brand TEXT,
  size TEXT,
  location TEXT,
  notes TEXT,
  price_cents INTEGER NOT NULL CHECK (price_cents BETWEEN 1 AND 99999999),
  cost_cents INTEGER CHECK (cost_cents BETWEEN 0 AND 99999999),   -- NULL = «Sin costo»
  universal INTEGER NOT NULL DEFAULT 0 CHECK (universal IN (0, 1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  search_key TEXT NOT NULL,                  -- claves de código, nº de parte, medida, nombre y marca, una por línea
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;

CREATE INDEX products_name ON products (name_key, code_key);
CREATE INDEX products_part ON products (part_key);
CREATE INDEX products_category ON products (category_id);

CREATE TABLE product_fitments (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  model_id TEXT NOT NULL REFERENCES vehicle_models(id),   -- en uso → no se elimina
  year_from INTEGER,                         -- NULL, NULL = todos los años
  year_to INTEGER,                           -- NULL con year_from = en adelante
  CHECK (year_to IS NULL OR (year_from IS NOT NULL AND year_to >= year_from))
) STRICT;

CREATE INDEX product_fitments_model ON product_fitments (model_id, product_id);
CREATE INDEX product_fitments_product ON product_fitments (product_id);

-- CA11: un producto se desactiva, nunca se borra.
CREATE TRIGGER products_no_delete BEFORE DELETE ON products
  BEGIN SELECT RAISE(ABORT, 'los productos no se borran'); END;

-- CA14: sobre qué producto, modelo o categoría fue el evento. Los triggers de solo anexado siguen vigentes.
ALTER TABLE audit_events ADD COLUMN target_kind TEXT;   -- 'producto' | 'modelo' | 'categoria'; NULL = perfil o ninguno
ALTER TABLE audit_events ADD COLUMN target_id TEXT;
