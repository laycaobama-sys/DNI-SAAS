-- Campañas de temporada (Black Friday, Navidad…). Las escribe el panel de Ibraguimov Studio; aquí solo se leen.
-- Empiezan y terminan solas por fecha (milisegundos). El descuento es para el primer pago y tiene un tope del 50 %.
CREATE TABLE IF NOT EXISTS campaigns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  headline TEXT NOT NULL,
  theme TEXT NOT NULL,
  percent INTEGER NOT NULL CHECK (percent BETWEEN 0 AND 60),
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_campaigns_dates ON campaigns(enabled, starts_at, ends_at);
