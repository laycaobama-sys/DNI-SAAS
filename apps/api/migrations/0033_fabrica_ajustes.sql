-- 0033 Titles, descriptions and related links of public pages approved in the studio panel (ADR 0032). Additive only.
-- Written by the studio's content engine (Worker studio-os) after a person approves each change; read by lib/ajustes.ts.
CREATE TABLE IF NOT EXISTS fabrica_ajustes (
  path TEXT PRIMARY KEY,
  title TEXT,
  description TEXT,
  enlaces TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);
