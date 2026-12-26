/** One person for /admin/users/[id]. Reads only. */

import pool from "@/app/lib/pool";
import { isAdmin } from "@/app/lib/admin";
import {
  ZONE,
  ago,
  dayText,
  exactText,
  sendingFor,
  type SendingStatus,
} from "@/app/lib/admin-stats";
import { isBlockedSender } from "@/app/lib/blocked-senders";
import {
  invoiceTotal,
  rowStatus,
  type RowStatus,
} from "@/app/lib/invoice-display";
import { pgGetInvoices } from "@/app/lib/pg-storage";

export interface AdminInvoice {
  id: string;
  number: string;
  status: RowStatus;
  total: number;
  currency: string;
  /** When it was made, and how often it was emailed. */
  made: string;
  emails: number;
  from: { name: string; email: string; phone: string };
  to: { name: string; email: string };
  items: { description: string; quantity: number; rate: number }[];
  notes: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  joined: string;
  emailConfirmed: boolean;
  hasPassword: boolean;
  customers: number;
  emails: number;
  sending: SendingStatus;
  /** False for admins and for people blocked in the code. */
  canChange: boolean;
  invoices: AdminInvoice[];
  held: {
    invoiceId: string;
    invoiceNumber: string | null;
    recipient: string;
    reason: string;
    when: string;
    exact: string;
  }[];
}

export async function getAdminUser(
  id: string,
): Promise<AdminUser | null> {
  const now = new Date();
  const { rows } = await pool.query(
    `SELECT id, name, email, created_at, sending_status,
            email_verified IS NOT NULL AS confirmed,
            password IS NOT NULL AS has_password,
            (SELECT count(*)::int FROM customers WHERE user_id = users.id) AS customers
     FROM users WHERE id = $1 AND is_anonymous = false`,
    [id],
  );
  const user = rows[0];
  if (!user) return null;

  const [invoices, emails, held] = await Promise.all([
    pgGetInvoices(id),
    pool.query<{ invoice_id: string; n: number }>(
      "SELECT invoice_id, count(*)::int AS n FROM sent_emails WHERE user_id = $1 GROUP BY 1",
      [id],
    ),
    pool.query(
      `SELECT h.invoice_id, h.recipient, h.reason, h.created_at, i.invoice_number
       FROM held_invoices h
       LEFT JOIN invoices i ON i.id = h.invoice_id AND i.user_id = h.user_id
       WHERE h.user_id = $1 ORDER BY h.created_at DESC LIMIT 100`,
      [id],
    ),
  ]);
  const sentFor = new Map(emails.rows.map((row) => [row.invoice_id, row.n]));

  return {
    id: user.id,
    name: user.name?.trim() || user.email || "No name",
    email: user.email ?? "",
    joined: dayText(user.created_at, ZONE),
    emailConfirmed: user.confirmed,
    hasPassword: user.has_password,
    customers: user.customers,
    emails: emails.rows.reduce((sum, row) => sum + row.n, 0),
    sending: sendingFor(id, user.sending_status),
    canChange: !isAdmin(id) && !isBlockedSender(id),
    // Invoices are saved as the browser sent them, so expect gaps
    invoices: invoices.map((invoice) => ({
      id: invoice.id,
      number: invoice.invoiceNumber,
      status: rowStatus(invoice),
      total: invoiceTotal(invoice),
      currency: invoice.currency,
      made: ago(invoice.createdAt, now),
      emails: sentFor.get(invoice.id) ?? 0,
      from: {
        name: invoice.company?.name ?? "",
        email: invoice.company?.email ?? "",
        phone: invoice.company?.phone ?? "",
      },
      to: {
        name: invoice.customer?.name ?? "",
        email: invoice.customer?.email ?? "",
      },
      items: (invoice.items ?? []).map((item) => ({
        description: item.description ?? "",
        quantity: Number(item.quantity) || 0,
        rate: Number(item.rate) || 0,
      })),
      notes: invoice.notes ?? "",
    })),
    held: held.rows.map((row) => ({
      invoiceId: row.invoice_id,
      invoiceNumber: row.invoice_number,
      recipient: row.recipient,
      reason: row.reason,
      when: ago(row.created_at.toISOString(), now),
      exact: exactText(row.created_at.toISOString()),
    })),
  };
}
