-- Daily case reminders for players (src/reminders.js): an opt-in push to a
-- phone or computer at the hour the player picked, in their own time zone.
-- No account, name or email: only the browser's push address.
--   endpoint   the browser push service address (Google, Apple, Mozilla, Microsoft)
--   p256dh, auth  the browser's keys for the encrypted message
--   hour       0 to 23, the player's local hour to be reminded
--   tz         the player's time zone, like America/New_York
--   last_day   the player's local day (YYYY-MM-DD) of the last reminder sent
--   last_error the last failure, if any
CREATE TABLE IF NOT EXISTS reminder_devices (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  endpoint   TEXT NOT NULL UNIQUE,
  p256dh     TEXT NOT NULL,
  auth       TEXT NOT NULL,
  hour       INTEGER NOT NULL,
  tz         TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_day   TEXT,
  last_error TEXT
);
CREATE INDEX IF NOT EXISTS reminder_devices_last ON reminder_devices (last_day);
