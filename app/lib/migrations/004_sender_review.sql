-- Set by hand with scripts/senders.mjs: 'approved' skips the new-account limit
-- and the brand check, 'blocked' stops all sending, NULL means neither.
ALTER TABLE users ADD COLUMN IF NOT EXISTS sending_status TEXT;

-- Invoices that were not emailed because they look like a big brand's.
CREATE TABLE IF NOT EXISTS held_invoices (
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invoice_id TEXT NOT NULL,
  recipient  TEXT NOT NULL,
  reason     TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, invoice_id)
);
CREATE INDEX IF NOT EXISTS held_invoices_created_idx ON held_invoices (created_at);
