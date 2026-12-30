/** The daily job that reminds customers about invoices they have not paid. */

import { formatCurrency, formatDate, printedTotals } from "@/app/lib/invoice";
import { isValidEmail } from "@/app/lib/email";
import { pgGetInvoiceById } from "@/app/lib/pg-storage";
import pool from "@/app/lib/pool";
import {
  DUE_WINDOW,
  addDays,
  nextReminder,
  utcDay,
} from "@/app/lib/reminders";
import { invoiceSender, sendSavedInvoice } from "@/app/lib/send-invoice";
import type { CompanyDetails, Invoice, ReminderStage } from "@/app/lib/types";

/** What the reminder says. Plain text: the email escapes it. */
function reminderText(
  invoice: Invoice,
  stage: ReminderStage,
  company: CompanyDetails | undefined,
): { subject: string; message: string } {
  const number = invoice.invoiceNumber;
  const due = formatDate(invoice.dueDate);
  const amount = formatCurrency(printedTotals(invoice).total, invoice.currency);
  const canReply = Boolean(company?.email && isValidEmail(company.email));

  const before = stage === "before";
  const opening = {
    before: `This is a reminder that invoice ${number} for ${amount} is due on ${due}.`,
    late: `Invoice ${number} for ${amount} was due on ${due} and is still marked as unpaid.`,
    final: `Invoice ${number} for ${amount} was due on ${due} and is still marked as unpaid. Please pay it as soon as you can.`,
  }[stage];
  const alreadyPaid = canReply
    ? "If you have already paid, or something is wrong, reply to this email."
    : "If you have already paid, you can ignore this email.";
  const name = invoice.customer.name.trim();

  return {
    subject: before
      ? `Reminder: invoice ${number} is due on ${due}`
      : `Reminder: invoice ${number} was due on ${due}`,
    message: [
      name ? `Hi ${name},` : "Hello,",
      opening,
      alreadyPaid,
      ...(company?.name ? [`Thank you,\n${company.name}`] : ["Thank you."]),
    ].join("\n\n"),
  };
}

/** Sends the reminder this invoice is due today, if there is one. */
async function remind(
  userId: string,
  invoiceId: string,
  today: string,
): Promise<"sent" | "skipped" | "failed"> {
  // Read again right before sending: it may have been paid a moment ago
  const invoice = await pgGetInvoiceById(userId, invoiceId);
  if (!invoice?.reminders || invoice.status !== "sent") return "skipped";
  if (!isValidEmail(invoice.customer.email ?? "")) return "skipped";
  if (!(printedTotals(invoice).total > 0)) return "skipped";

  const next = nextReminder(invoice, today);
  if (next?.day !== today) return "skipped";

  const key = [invoiceId, invoice.dueDate.slice(0, 10), next.stage];
  const claimed = await pool.query(
    `INSERT INTO invoice_reminders (invoice_id, due_date, stage)
     VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
    key,
  );
  if (!claimed.rowCount) return "skipped";

  const { company } = await invoiceSender(userId, invoice);
  const result = await sendSavedInvoice(userId, invoiceId, {
    recipientEmail: invoice.customer.email,
    ...reminderText(invoice, next.stage, company),
  });
  if (result.ok) return "sent";

  // Nothing went out, so leave it free for tomorrow's run
  await pool.query(
    `DELETE FROM invoice_reminders
     WHERE invoice_id = $1 AND due_date = $2 AND stage = $3`,
    key,
  );
  console.error("[reminders]", invoiceId, result.status, result.error);
  return "failed";
}

/** Works through today's reminders until done or out of time. */
export async function sendDueReminders(maxMs: number) {
  const stopAt = Date.now() + maxMs;
  const today = utcDay(new Date());
  // Days are stored as text, and compare correctly that way
  const { rows } = await pool.query(
    `SELECT id, user_id FROM invoices
     WHERE reminders AND status = 'sent'
       AND left(due_date, 10) BETWEEN $1 AND $2
     ORDER BY due_date DESC, id`,
    [addDays(today, DUE_WINDOW.from), addDays(today, DUE_WINDOW.to)],
  );

  const counts = { sent: 0, skipped: 0, failed: 0, left: 0 };
  for (const [index, row] of (
    rows as { id: string; user_id: string }[]
  ).entries()) {
    if (Date.now() > stopAt) {
      counts.left = rows.length - index;
      break;
    }
    try {
      counts[await remind(row.user_id, row.id, today)]++;
    } catch (err) {
      // One bad invoice must not stop the others. Its email may have gone
      // out, so its reminder stays marked as sent
      console.error("[reminders]", row.id, err);
      counts.failed++;
    }
  }
  return counts;
}
