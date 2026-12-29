-- 0006 · Cancelaciones y devoluciones (spec 009). Solo crea y añade una columna (expand).
CREATE TABLE sale_returns (
  seq INTEGER PRIMARY KEY CHECK (seq > 0),   -- solo orden: el folio que se ve es el de la venta
  id TEXT NOT NULL UNIQUE,                   -- lo genera la pantalla: confirmar dos veces no duplica (CA6)
  sale_id TEXT NOT NULL REFERENCES sales(id),
  kind TEXT NOT NULL CHECK (kind IN ('cancelacion', 'devolucion')),
  total_cents INTEGER NOT NULL CHECK (total_cents BETWEEN 0 AND 99999999),   -- siempre en efectivo (CA5)
  reason TEXT NOT NULL CHECK (length(reason) BETWEEN 3 AND 200),
  line_count INTEGER NOT NULL CHECK (line_count BETWEEN 1 AND 100),          -- cierra la devolución: no admite renglones después
  actor_user_id TEXT NOT NULL REFERENCES users(id),
  actor_name TEXT NOT NULL,                  -- nombre en ese momento
  occurred_at INTEGER NOT NULL
) STRICT;

CREATE INDEX sale_returns_sale ON sale_returns (sale_id);
CREATE INDEX sale_returns_occurred ON sale_returns (occurred_at);

-- El código, el nombre y el precio son los del renglón vendido, que no cambia.
CREATE TABLE sale_return_lines (
  return_id TEXT NOT NULL REFERENCES sale_returns(id),
  sale_id TEXT NOT NULL,
  position INTEGER NOT NULL,                 -- el renglón de la venta
  quantity_milli INTEGER NOT NULL CHECK (quantity_milli BETWEEN 1 AND 99999000),
  amount_cents INTEGER NOT NULL CHECK (amount_cents BETWEEN 0 AND 99999999),
  condition TEXT NOT NULL CHECK (condition IN ('buena', 'danada')),
  PRIMARY KEY (return_id, position),
  FOREIGN KEY (sale_id, position) REFERENCES sale_lines (sale_id, position)
) STRICT;

CREATE INDEX sale_return_lines_sale ON sale_return_lines (sale_id, position);

ALTER TABLE stock_movements ADD COLUMN return_id TEXT REFERENCES sale_returns(id);
CREATE INDEX stock_movements_return ON stock_movements (return_id) WHERE return_id IS NOT NULL;

-- P15: solo anexado. El control antes de insertar cierra `INSERT OR REPLACE` (TM3).
CREATE TRIGGER sale_returns_check BEFORE INSERT ON sale_returns
  BEGIN
    SELECT RAISE(ABORT, 'las devoluciones son de solo anexado')
      WHERE EXISTS (SELECT 1 FROM sale_returns WHERE id = NEW.id OR seq = NEW.seq);
    SELECT RAISE(ABORT, 'la venta ya está cancelada')
      WHERE EXISTS (SELECT 1 FROM sale_returns WHERE sale_id = NEW.sale_id AND kind = 'cancelacion');
    SELECT RAISE(ABORT, 'solo se cancela completa una venta sin devoluciones')
      WHERE NEW.kind = 'cancelacion'
        AND (EXISTS (SELECT 1 FROM sale_returns WHERE sale_id = NEW.sale_id)
          OR NEW.line_count IS NOT (SELECT line_count FROM sales WHERE id = NEW.sale_id)
          OR NEW.total_cents IS NOT (SELECT total_cents FROM sales WHERE id = NEW.sale_id));
  END;
CREATE TRIGGER sale_returns_no_update BEFORE UPDATE ON sale_returns
  BEGIN SELECT RAISE(ABORT, 'las devoluciones son de solo anexado'); END;
CREATE TRIGGER sale_returns_no_delete BEFORE DELETE ON sale_returns
  BEGIN SELECT RAISE(ABORT, 'las devoluciones son de solo anexado'); END;

-- Nunca más de lo vendido ni de lo cobrado en cada renglón, y exacto al completarlo (CA3, TM5).
CREATE TRIGGER sale_return_lines_check BEFORE INSERT ON sale_return_lines
  BEGIN
    SELECT RAISE(ABORT, 'las devoluciones son de solo anexado')
      WHERE EXISTS (SELECT 1 FROM sale_return_lines WHERE return_id = NEW.return_id AND position = NEW.position);
    SELECT RAISE(ABORT, 'el renglón no es de esa venta')
      WHERE NOT EXISTS (SELECT 1 FROM sale_returns WHERE id = NEW.return_id AND sale_id = NEW.sale_id)
        OR NOT EXISTS (SELECT 1 FROM sale_lines WHERE sale_id = NEW.sale_id AND position = NEW.position);
    SELECT RAISE(ABORT, 'la devolución ya tiene todos sus renglones')
      WHERE (SELECT COUNT(*) FROM sale_return_lines WHERE return_id = NEW.return_id) >= (SELECT line_count FROM sale_returns WHERE id = NEW.return_id);
    SELECT RAISE(ABORT, 'se devuelve por piezas completas')
      WHERE NEW.quantity_milli % 1000 <> 0 AND EXISTS (SELECT 1 FROM sale_lines WHERE sale_id = NEW.sale_id AND position = NEW.position AND unit = 'pieza');
    SELECT RAISE(ABORT, 'se devuelve más de lo vendido o de lo cobrado')
      FROM sale_lines AS sold,
        (SELECT COALESCE(SUM(quantity_milli), 0) + NEW.quantity_milli AS quantity, COALESCE(SUM(amount_cents), 0) + NEW.amount_cents AS amount
         FROM sale_return_lines WHERE sale_id = NEW.sale_id AND position = NEW.position) AS back
      WHERE sold.sale_id = NEW.sale_id AND sold.position = NEW.position
        AND (back.quantity > sold.quantity_milli OR back.amount > sold.amount_cents OR (back.quantity = sold.quantity_milli AND back.amount <> sold.amount_cents));
    SELECT RAISE(ABORT, 'una cancelación regresa todo')
      WHERE EXISTS (SELECT 1 FROM sale_returns WHERE id = NEW.return_id AND kind = 'cancelacion')
        AND NEW.quantity_milli <> (SELECT quantity_milli FROM sale_lines WHERE sale_id = NEW.sale_id AND position = NEW.position);
    SELECT RAISE(ABORT, 'los renglones no cuadran con el total de la devolución')
      FROM sale_returns AS r, (SELECT COUNT(*) + 1 AS lines, COALESCE(SUM(amount_cents), 0) + NEW.amount_cents AS amount FROM sale_return_lines WHERE return_id = NEW.return_id) AS now
      WHERE r.id = NEW.return_id AND (now.amount > r.total_cents OR (now.lines = r.line_count AND now.amount <> r.total_cents));
  END;
CREATE TRIGGER sale_return_lines_no_update BEFORE UPDATE ON sale_return_lines
  BEGIN SELECT RAISE(ABORT, 'las devoluciones son de solo anexado'); END;
CREATE TRIGGER sale_return_lines_no_delete BEFORE DELETE ON sale_return_lines
  BEGIN SELECT RAISE(ABORT, 'las devoluciones son de solo anexado'); END;

-- Cada entrada por cancelación o devolución es de una pieza buena de ese registro, y solo una (P14).
CREATE TRIGGER stock_movements_return_check BEFORE INSERT ON stock_movements
  WHEN NEW.kind IN ('cancelacion', 'devolucion') OR NEW.return_id IS NOT NULL
  BEGIN
    SELECT RAISE(ABORT, 'el movimiento no corresponde a una devolución')
      WHERE NOT EXISTS (
          SELECT 1 FROM sale_returns AS r
          JOIN sale_return_lines AS l ON l.return_id = r.id
          JOIN sale_lines AS s ON s.sale_id = l.sale_id AND s.position = l.position
          WHERE r.id = NEW.return_id AND r.kind = NEW.kind AND s.product_id = NEW.product_id
            AND l.condition = 'buena' AND l.quantity_milli = NEW.change_milli)
        OR EXISTS (SELECT 1 FROM stock_movements WHERE return_id = NEW.return_id AND product_id = NEW.product_id);
  END;
