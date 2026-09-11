-- Invoice Generator PostgreSQL Schema

-- ── Auth ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id             TEXT PRIMARY KEY,
  name           TEXT,
  email          TEXT UNIQUE,
  email_verified TIMESTAMPTZ,
  image          TEXT,
  password       TEXT,
  is_anonymous   BOOLEAN NOT NULL DEFAULT false,
  expires_at     TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Customers ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS customers (
  id        TEXT PRIMARY KEY,
  user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name      TEXT NOT NULL,
  email     TEXT NOT NULL,
  address   TEXT NOT NULL DEFAULT '',
  city      TEXT NOT NULL DEFAULT '',
  state     TEXT NOT NULL DEFAULT '',
  zip_code  TEXT NOT NULL DEFAULT '',
  country   TEXT NOT NULL DEFAULT '',
  logo      TEXT
);

-- ── Templates ───────────────────────────────────────────────────────────────
-- Declared before invoices because invoices.template_id references templates(id).
CREATE TABLE IF NOT EXISTS templates (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  description TEXT,
  customer    JSONB NOT NULL DEFAULT '{}',
  company     JSONB,
  account_id  TEXT,
  items       JSONB NOT NULL DEFAULT '[]',
  notes       TEXT,
  tax_rate    DOUBLE PRECISION,
  currency    TEXT NOT NULL DEFAULT 'GBP',
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL
);

-- ── Invoices ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS invoices (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invoice_number  TEXT NOT NULL,
  date            TEXT NOT NULL,
  due_date        TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','paid','cancelled')),
  customer        JSONB NOT NULL,
  company         JSONB,
  items           JSONB NOT NULL DEFAULT '[]',
  notes           TEXT,
  tax_rate        DOUBLE PRECISION,
  discount_type   TEXT,
  discount_value  DOUBLE PRECISION,
  currency        TEXT NOT NULL DEFAULT 'GBP',
  template_id     TEXT REFERENCES templates(id) ON DELETE SET NULL,
  account_id      TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);

-- ── Company Details ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS company_details (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  phone       TEXT,
  address     TEXT NOT NULL DEFAULT '',
  city        TEXT NOT NULL DEFAULT '',
  state       TEXT NOT NULL DEFAULT '',
  zip_code    TEXT NOT NULL DEFAULT '',
  country     TEXT NOT NULL DEFAULT '',
  website     TEXT,
  tax_id      TEXT,
  logo        TEXT,
  is_default  BOOLEAN NOT NULL DEFAULT false,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

-- ── Account / Bank Details ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS account_details (
  id                  TEXT PRIMARY KEY,
  user_id             TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_holder_name TEXT NOT NULL,
  bank_name           TEXT NOT NULL,
  account_number      TEXT NOT NULL,
  sort_code           TEXT,
  routing_number      TEXT,
  iban                TEXT,
  swift_bic           TEXT,
  currency            TEXT,
  payment_reference   TEXT,
  notes               TEXT,
  is_default          BOOLEAN NOT NULL DEFAULT false,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL
);

-- ── Settings ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS settings (
  id               TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  default_currency TEXT NOT NULL DEFAULT 'GBP',
  updated_at       TEXT NOT NULL
);

-- ── API Keys ────────────────────────────────────────────────────────────────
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
