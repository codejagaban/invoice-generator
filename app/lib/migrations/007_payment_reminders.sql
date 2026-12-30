-- Whether the customer is reminded to pay this invoice. Off until asked for.
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS reminders BOOLEAN NOT NULL DEFAULT false;

-- One row per reminder, added before it is emailed so that two runs of the
-- daily job can never send the same one. A new due date starts them again.
CREATE TABLE IF NOT EXISTS invoice_reminders (
  invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  due_date   TEXT NOT NULL,
  stage      TEXT NOT NULL,
  sent_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (invoice_id, due_date, stage)
);
CREATE INDEX IF NOT EXISTS sent_emails_invoice_idx ON sent_emails (invoice_id);
