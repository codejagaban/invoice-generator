-- Sign-ups wait here until the emailed code is confirmed. No row is added to
-- users before that, so an address nobody proved they own never has an account.
CREATE TABLE IF NOT EXISTS pending_signups (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  code_hash     TEXT NOT NULL,
  attempts      INTEGER NOT NULL DEFAULT 0,
  expires_at    TIMESTAMPTZ NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pending_signups_email_idx ON pending_signups (email);

-- One row per counted attempt, for limits such as sign-ups per address per hour.
CREATE TABLE IF NOT EXISTS rate_limit_events (
  id         BIGSERIAL PRIMARY KEY,
  key        TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rate_limit_events_key_idx ON rate_limit_events (key, created_at);
