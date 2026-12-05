-- Editions outside Amazon (admin > Editions, server/src/channels.js): one row
-- per edition and store (wide ebooks, game sites, printable packs, wide print,
-- Reddit, Microsoft Store), its status there, and what it earned each month.
-- listing: JSON with the words, price and checklist ticks.
CREATE TABLE IF NOT EXISTS channel_listings (
  id TEXT PRIMARY KEY,
  channel TEXT NOT NULL,
  store TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'planning',
  title TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  isbn TEXT NOT NULL DEFAULT '',
  listing TEXT NOT NULL DEFAULT '{}',
  live_at INTEGER,
  created_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS channel_listings_channel ON channel_listings (channel, updated_at);
-- month: YYYY-MM. units: copies sold, or plays for game sites. earned_cents: USD paid to us.
CREATE TABLE IF NOT EXISTS channel_sales (
  listing_id TEXT NOT NULL,
  month TEXT NOT NULL,
  units INTEGER NOT NULL DEFAULT 0,
  earned_cents INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (listing_id, month)
);
