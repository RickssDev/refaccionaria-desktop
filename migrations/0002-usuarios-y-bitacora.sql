-- 0002 · Perfiles y bitácora de auditoría (spec 002, ADR 0007). Solo crea (expand).
CREATE TABLE users (
  id TEXT PRIMARY KEY,                       -- UUID v7
  name TEXT NOT NULL,                        -- 1–40 caracteres, sin espacios a los lados
  name_key TEXT NOT NULL UNIQUE,             -- minúsculas sin acentos: unicidad (CA5)
  role TEXT NOT NULL CHECK (role IN ('admin', 'empleado')),
  password_hash TEXT NOT NULL,               -- scrypt$N$r$p$sal$huella
  must_change_password INTEGER NOT NULL DEFAULT 0 CHECK (must_change_password IN (0, 1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER,                      -- epoch ms; NULL sin espera
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;

CREATE TABLE audit_events (
  id TEXT PRIMARY KEY,                       -- UUID v7 (orden cronológico)
  occurred_at INTEGER NOT NULL,              -- epoch ms
  operation_id TEXT,                         -- de la llamada IPC; NULL en soporte al arrancar
  actor_user_id TEXT,                        -- NULL = sin sesión o soporte
  actor_name TEXT NOT NULL,                  -- nombre en ese momento, «sin sesión» o «soporte»
  action TEXT NOT NULL,
  target_user_id TEXT,
  target_name TEXT,
  result TEXT NOT NULL CHECK (result IN ('ok', 'rechazado')),
  detail TEXT                                -- JSON sin contraseñas
) STRICT;

CREATE INDEX audit_events_occurred ON audit_events (occurred_at DESC, id DESC);

-- P15: la bitácora es solo anexada.
CREATE TRIGGER audit_events_no_update BEFORE UPDATE ON audit_events
  BEGIN SELECT RAISE(ABORT, 'audit_events es solo anexado'); END;
CREATE TRIGGER audit_events_no_delete BEFORE DELETE ON audit_events
  BEGIN SELECT RAISE(ABORT, 'audit_events es solo anexado'); END;
