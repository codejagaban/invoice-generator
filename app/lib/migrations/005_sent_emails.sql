-- One row per invoice email that went out, for the numbers on /admin.
CREATE TABLE IF NOT EXISTS sent_emails (
  id         BIGSERIAL PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invoice_id TEXT NOT NULL,
  sent_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sent_emails_sent_at_idx ON sent_emails (sent_at);
