-- Search Console: performance inside Google's generative AI features (AI Overviews, AI Mode).
-- Search Analytics API, scope=generativeAi (9 Dec 2026), same read-only permission. History starts on 2026-05-18.
-- Google does not return the average position nor the queries for this scope, so neither is stored.
-- Additive: two new tables and two nullable columns; nothing existing changes.
CREATE TABLE gsc_ai_daily (
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  property_id TEXT NOT NULL,
  date TEXT NOT NULL,
  clicks INTEGER NOT NULL,
  impressions INTEGER NOT NULL,
  ctr REAL NOT NULL,
  observed_at TEXT NOT NULL,
  PRIMARY KEY (organization_id, property_id, date),
  FOREIGN KEY (organization_id, property_id) REFERENCES gsc_properties(organization_id, id) ON DELETE CASCADE
);
CREATE TABLE gsc_ai_pages (
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  property_id TEXT NOT NULL,
  key TEXT NOT NULL,
  clicks INTEGER NOT NULL,
  impressions INTEGER NOT NULL,
  ctr REAL NOT NULL,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  observed_at TEXT NOT NULL,
  PRIMARY KEY (organization_id, property_id, key),
  FOREIGN KEY (organization_id, property_id) REFERENCES gsc_properties(organization_id, id) ON DELETE CASCADE
);
-- When Google last answered for this scope (an empty answer means "no impressions", not "unknown") and its last error.
ALTER TABLE gsc_properties ADD COLUMN ai_checked_at TEXT;
ALTER TABLE gsc_properties ADD COLUMN ai_error TEXT;
