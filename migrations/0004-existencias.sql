-- 0004 · Existencias por movimientos (spec 004). Solo crea y añade columnas (expand).
-- Cantidades en milésimas enteras: 12 piezas = 12000, 3.5 litros = 3500.
ALTER TABLE products ADD COLUMN unit TEXT NOT NULL DEFAULT 'pieza' CHECK (unit IN ('pieza', 'litro', 'metro'));
ALTER TABLE products ADD COLUMN min_milli INTEGER CHECK (min_milli BETWEEN 1 AND 99999000);      -- NULL = sin mínimo
ALTER TABLE products ADD COLUMN stock_milli INTEGER CHECK (stock_milli BETWEEN 0 AND 99999000);  -- NULL = «Sin contar»

CREATE TABLE stock_movements (
  seq INTEGER PRIMARY KEY AUTOINCREMENT CHECK (seq > 0),   -- orden real, aunque cambie el reloj de la PC
  id TEXT NOT NULL UNIQUE,                   -- lo genera la captura: confirmar dos veces no duplica (CA7)
  product_id TEXT NOT NULL REFERENCES products(id),
  kind TEXT NOT NULL,                        -- entrada | conteo | merma | uso | otro; sin CHECK para poder añadir más
  change_milli INTEGER NOT NULL,
  before_milli INTEGER NOT NULL,             -- 0 si estaba «Sin contar»
  after_milli INTEGER NOT NULL CHECK (after_milli BETWEEN 0 AND 99999000),
  cost_cents INTEGER CHECK (cost_cents BETWEEN 0 AND 99999999),
  note TEXT,
  actor_user_id TEXT NOT NULL REFERENCES users(id),
  actor_name TEXT NOT NULL,                  -- nombre en ese momento
  occurred_at INTEGER NOT NULL,
  CHECK (after_milli = before_milli + change_milli)
) STRICT;

CREATE INDEX stock_movements_product ON stock_movements (product_id, seq DESC);

-- P14: la existencia solo cambia por movimientos, y un movimiento nunca se cambia ni se borra (CA7, TM3).
-- El control de id y seq cierra `INSERT OR REPLACE`, que no dispara el trigger de borrado.
CREATE TRIGGER stock_movements_check BEFORE INSERT ON stock_movements
  BEGIN
    SELECT RAISE(ABORT, 'los movimientos son de solo anexado') WHERE EXISTS (SELECT 1 FROM stock_movements WHERE id = NEW.id OR seq = NEW.seq);
    SELECT RAISE(ABORT, 'el movimiento no parte de la existencia anterior')
      WHERE NEW.before_milli IS NOT (SELECT COALESCE(stock_milli, 0) FROM products WHERE id = NEW.product_id);
    SELECT RAISE(ABORT, 'por pieza solo se mueven piezas completas')
      WHERE NEW.change_milli % 1000 <> 0 AND (SELECT unit FROM products WHERE id = NEW.product_id) = 'pieza';
  END;

CREATE TRIGGER stock_movements_apply AFTER INSERT ON stock_movements
  BEGIN UPDATE products SET stock_milli = NEW.after_milli WHERE id = NEW.product_id; END;

CREATE TRIGGER stock_movements_no_update BEFORE UPDATE ON stock_movements
  BEGIN SELECT RAISE(ABORT, 'los movimientos son de solo anexado'); END;
CREATE TRIGGER stock_movements_no_delete BEFORE DELETE ON stock_movements
  BEGIN SELECT RAISE(ABORT, 'los movimientos son de solo anexado'); END;

CREATE TRIGGER products_stock_by_movement BEFORE UPDATE OF stock_milli ON products
  WHEN NEW.stock_milli IS NOT (SELECT after_milli FROM stock_movements WHERE product_id = OLD.id ORDER BY seq DESC LIMIT 1)
  BEGIN SELECT RAISE(ABORT, 'la existencia solo cambia por movimientos'); END;

CREATE TRIGGER products_insert_check BEFORE INSERT ON products
  BEGIN
    SELECT RAISE(ABORT, 'la existencia solo cambia por movimientos') WHERE NEW.stock_milli IS NOT NULL;
    -- Con `OR REPLACE` borraría un producto y su existencia; un código repetido sin movimientos lo rechaza UNIQUE.
    SELECT RAISE(ABORT, 'ese producto ya tiene movimientos')
      WHERE EXISTS (SELECT 1 FROM products WHERE (id = NEW.id OR code_key = NEW.code_key) AND stock_milli IS NOT NULL);
  END;

CREATE TRIGGER products_id_fixed BEFORE UPDATE OF id ON products WHEN NEW.id IS NOT OLD.id
  BEGIN SELECT RAISE(ABORT, 'el id de un producto no cambia'); END;

-- Con las claves foráneas apagadas, `UPDATE OR REPLACE` del código también borraría al otro producto.
CREATE TRIGGER products_code_free BEFORE UPDATE OF code_key ON products
  WHEN EXISTS (SELECT 1 FROM products WHERE code_key = NEW.code_key AND id <> OLD.id AND stock_milli IS NOT NULL)
  BEGIN SELECT RAISE(ABORT, 'ese producto ya tiene movimientos'); END;

CREATE TRIGGER products_unit_fixed BEFORE UPDATE OF unit ON products WHEN NEW.unit IS NOT OLD.unit AND OLD.stock_milli IS NOT NULL
  BEGIN SELECT RAISE(ABORT, 'la unidad no cambia si ya hay movimientos'); END;
