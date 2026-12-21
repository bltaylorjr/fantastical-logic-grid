-- The server's repair key (server/src/puzzle-reports.js, "hand repairs"): an
-- RSA-OAEP key pair made on first use. A puzzle the team fixed by hand can be
-- sealed with the public half and sent through a public GitHub Action; only
-- this database holds the private half that opens it.
CREATE TABLE IF NOT EXISTS repair_keys (
  id INTEGER PRIMARY KEY,
  public_key TEXT NOT NULL,
  private_jwk TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
