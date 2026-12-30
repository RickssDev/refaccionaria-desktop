-- 0007 · Gastos y otros ingresos (spec 010). Solo crea (expand).
-- Anotar, corregir y quitar insertan una versión; la más alta es la que cuenta (CA3, CA10).
CREATE TABLE ledger_entries (
  seq INTEGER PRIMARY KEY CHECK (seq > 0),   -- solo orden
  id TEXT NOT NULL UNIQUE,                   -- de esta versión; lo genera la pantalla: confirmar dos veces no duplica
  entry_id TEXT NOT NULL,                    -- el apunte: el id de su primera versión
  version INTEGER NOT NULL CHECK (version BETWEEN 1 AND 9999),
  action TEXT NOT NULL CHECK (action IN ('alta', 'correccion', 'baja')),
  kind TEXT NOT NULL CHECK (kind IN ('gasto', 'ingreso')),
  category TEXT NOT NULL,
  happened_on TEXT NOT NULL CHECK (happened_on >= '2000-01-01' AND length(happened_on) = 10 AND date(happened_on) IS happened_on),   -- AAAA-MM-DD, sin hora
  concept TEXT NOT NULL CHECK (length(concept) BETWEEN 3 AND 100),
  amount_cents INTEGER NOT NULL CHECK (amount_cents BETWEEN 1 AND 99999999),
  method TEXT NOT NULL CHECK (method IN ('efectivo', 'tarjeta', 'transferencia')),
  reason TEXT CHECK (length(reason) BETWEEN 3 AND 200),
  actor_user_id TEXT NOT NULL REFERENCES users(id),
  actor_name TEXT NOT NULL,                  -- nombre en ese momento
  occurred_at INTEGER NOT NULL,
  UNIQUE (entry_id, version),
  CHECK ((action = 'alta') = (version = 1)),
  CHECK ((action = 'alta') = (id = entry_id)),
  CHECK ((action = 'baja') = (reason IS NOT NULL)),
  CHECK (CASE kind
    WHEN 'gasto' THEN category IN ('renta', 'luz-agua-telefono', 'herramienta', 'transporte', 'terminal', 'reparaciones', 'impuestos', 'otro')
    ELSE category IN ('mano-de-obra', 'servicio', 'otro') END)
) STRICT;

CREATE INDEX ledger_entries_day ON ledger_entries (happened_on, seq);

-- P15: solo anexado. El control antes de insertar cierra `INSERT OR REPLACE` (TM2).
CREATE TRIGGER ledger_entries_check BEFORE INSERT ON ledger_entries
  BEGIN
    SELECT RAISE(ABORT, 'los apuntes son de solo anexado')
      WHERE EXISTS (SELECT 1 FROM ledger_entries WHERE id = NEW.id OR seq = NEW.seq OR (entry_id = NEW.entry_id AND version = NEW.version));
    SELECT RAISE(ABORT, 'la versión no sigue a la anterior')
      WHERE NEW.version > 1 AND NOT EXISTS (
        SELECT 1 FROM ledger_entries AS last
        WHERE last.entry_id = NEW.entry_id AND last.version = NEW.version - 1 AND last.action <> 'baja' AND last.kind = NEW.kind
          AND (NEW.action <> 'baja' OR (last.category = NEW.category AND last.happened_on = NEW.happened_on AND last.concept = NEW.concept
            AND last.amount_cents = NEW.amount_cents AND last.method = NEW.method)));
  END;
CREATE TRIGGER ledger_entries_no_update BEFORE UPDATE ON ledger_entries
  BEGIN SELECT RAISE(ABORT, 'los apuntes son de solo anexado'); END;
CREATE TRIGGER ledger_entries_no_delete BEFORE DELETE ON ledger_entries
  BEGIN SELECT RAISE(ABORT, 'los apuntes son de solo anexado'); END;

-- Piezas perdidas de un periodo sin recorrer todos los movimientos (CA6).
CREATE INDEX stock_movements_loss ON stock_movements (occurred_at) WHERE kind IN ('merma', 'uso');
