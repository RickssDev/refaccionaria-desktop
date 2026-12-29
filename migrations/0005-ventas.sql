-- 0005 · Ventas de mostrador (spec 008). Solo crea y añade una columna (expand).
CREATE TABLE sales (
  seq INTEGER PRIMARY KEY CHECK (seq > 0),   -- el folio: 124 es «F-000124»
  id TEXT NOT NULL UNIQUE,                   -- lo genera la nota: confirmar dos veces no duplica (CA6)
  method TEXT NOT NULL CHECK (method IN ('efectivo', 'tarjeta')),
  total_cents INTEGER NOT NULL CHECK (total_cents BETWEEN 0 AND 99999999),
  received_cents INTEGER,                    -- solo en efectivo
  operation_number TEXT UNIQUE,              -- solo con tarjeta: el del comprobante, nunca el de la tarjeta (P17)
  line_count INTEGER NOT NULL CHECK (line_count BETWEEN 1 AND 100),   -- cierra la venta: no admite renglones después
  actor_user_id TEXT NOT NULL REFERENCES users(id),
  actor_name TEXT NOT NULL,                  -- nombre en ese momento
  occurred_at INTEGER NOT NULL,
  CHECK ((method = 'efectivo' AND operation_number IS NULL AND received_cents IS NOT NULL AND received_cents BETWEEN total_cents AND 99999999)
    OR (method = 'tarjeta' AND received_cents IS NULL AND operation_number IS NOT NULL
      AND length(operation_number) BETWEEN 6 AND 12 AND operation_number NOT GLOB '*[^0-9]*'))
) STRICT;

CREATE INDEX sales_occurred ON sales (occurred_at);
CREATE INDEX sales_actor ON sales (actor_user_id, occurred_at);

-- Los datos de la pieza se copian: la venta no cambia aunque cambie el catálogo (CA12).
CREATE TABLE sale_lines (
  sale_id TEXT NOT NULL REFERENCES sales(id),
  position INTEGER NOT NULL CHECK (position BETWEEN 1 AND 100),
  product_id TEXT NOT NULL REFERENCES products(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  unit TEXT NOT NULL CHECK (unit IN ('pieza', 'litro', 'metro')),
  quantity_milli INTEGER NOT NULL CHECK (quantity_milli BETWEEN 1 AND 99999000),
  list_price_cents INTEGER NOT NULL CHECK (list_price_cents BETWEEN 1 AND 99999999),   -- el del catálogo
  price_cents INTEGER NOT NULL CHECK (price_cents BETWEEN 1 AND 99999999),             -- el cobrado
  amount_cents INTEGER NOT NULL CHECK (amount_cents BETWEEN 0 AND 99999999),
  cost_cents INTEGER CHECK (cost_cents BETWEEN 0 AND 99999999),                        -- NULL = «Sin costo»
  PRIMARY KEY (sale_id, position),
  UNIQUE (sale_id, product_id)
) STRICT;

ALTER TABLE stock_movements ADD COLUMN sale_id TEXT REFERENCES sales(id);

-- P15: una venta es de solo anexado. El control antes de insertar cierra `INSERT OR REPLACE` (TM3).
CREATE TRIGGER sales_check BEFORE INSERT ON sales
  BEGIN
    SELECT RAISE(ABORT, 'las ventas son de solo anexado')
      WHERE EXISTS (SELECT 1 FROM sales WHERE id = NEW.id OR seq = NEW.seq)
        OR EXISTS (SELECT 1 FROM sales WHERE operation_number = NEW.operation_number);
  END;
CREATE TRIGGER sales_no_update BEFORE UPDATE ON sales
  BEGIN SELECT RAISE(ABORT, 'las ventas son de solo anexado'); END;
CREATE TRIGGER sales_no_delete BEFORE DELETE ON sales
  BEGIN SELECT RAISE(ABORT, 'las ventas son de solo anexado'); END;

CREATE TRIGGER sale_lines_check BEFORE INSERT ON sale_lines
  BEGIN
    SELECT RAISE(ABORT, 'las ventas son de solo anexado')
      WHERE EXISTS (SELECT 1 FROM sale_lines WHERE sale_id = NEW.sale_id AND (position = NEW.position OR product_id = NEW.product_id));
    SELECT RAISE(ABORT, 'la venta ya tiene todos sus renglones')
      WHERE NEW.position > (SELECT line_count FROM sales WHERE id = NEW.sale_id);
    SELECT RAISE(ABORT, 'los renglones pasan del total de la venta')
      WHERE NEW.amount_cents + (SELECT COALESCE(SUM(amount_cents), 0) FROM sale_lines WHERE sale_id = NEW.sale_id)
        > (SELECT total_cents FROM sales WHERE id = NEW.sale_id);
  END;
CREATE TRIGGER sale_lines_no_update BEFORE UPDATE ON sale_lines
  BEGIN SELECT RAISE(ABORT, 'las ventas son de solo anexado'); END;
CREATE TRIGGER sale_lines_no_delete BEFORE DELETE ON sale_lines
  BEGIN SELECT RAISE(ABORT, 'las ventas son de solo anexado'); END;

CREATE INDEX stock_movements_sale ON stock_movements (sale_id) WHERE sale_id IS NOT NULL;

-- Cada salida por venta es de una venta con esa pieza y esa cantidad, y solo una (P14).
CREATE TRIGGER stock_movements_sale_check BEFORE INSERT ON stock_movements
  WHEN NEW.kind = 'venta' OR NEW.sale_id IS NOT NULL
  BEGIN
    SELECT RAISE(ABORT, 'el movimiento no corresponde a una venta')
      WHERE NEW.kind <> 'venta'
        OR NOT EXISTS (SELECT 1 FROM sale_lines WHERE sale_id = NEW.sale_id AND product_id = NEW.product_id AND quantity_milli = -NEW.change_milli)
        OR EXISTS (SELECT 1 FROM stock_movements WHERE sale_id = NEW.sale_id AND product_id = NEW.product_id);
  END;
