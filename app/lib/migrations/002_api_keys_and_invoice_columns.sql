-- Migration 002: API keys + invoice/template schema-drift fix
-- Idempotent — safe to run against an already-populated database.

-- ── API keys ─────────────────────────────────────────────────────────────────
-- User-scoped keys for the programmatic /api/v1 API. Only the SHA-256 hash of
-- the key is stored; the plaintext is shown to the user once at creation time.
CREATE TABLE IF NOT EXISTS api_keys (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  key_hash     TEXT NOT NULL UNIQUE,
  key_prefix   TEXT NOT NULL,
  last_used_at TIMESTAMPTZ,
  revoked_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS api_keys_user_id_idx ON api_keys(user_id);

-- ── Schema-drift fix ─────────────────────────────────────────────────────────
-- pg-storage.ts has always written these columns; add them if an older DB is
-- missing them so invoice/template writes don't fail with "column does not exist".
ALTER TABLE invoices  ADD COLUMN IF NOT EXISTS discount_type  TEXT;
ALTER TABLE invoices  ADD COLUMN IF NOT EXISTS discount_value DOUBLE PRECISION;
ALTER TABLE invoices  ADD COLUMN IF NOT EXISTS account_id     TEXT;
ALTER TABLE templates ADD COLUMN IF NOT EXISTS company        JSONB;
ALTER TABLE templates ADD COLUMN IF NOT EXISTS account_id     TEXT;
