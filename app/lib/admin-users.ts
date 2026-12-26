/** Everyone who signed up, for /admin/users. Reads only. */

import pool from "@/app/lib/pool";
import { isAdmin } from "@/app/lib/admin";
import {
  ZONE,
  ago,
  dayText,
  sendingFor,
  type SendingStatus,
} from "@/app/lib/admin-stats";
import { isBlockedSender } from "@/app/lib/blocked-senders";

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  joined: string;
  invoices: number;
  /** Emails sent from Invoicer. */
  emails: number;
  lastActive: string | null;
  /** Made an invoice in the last 30 days. */
  active: boolean;
  sending: SendingStatus;
  isAdmin: boolean;
  /** False for admins and for people blocked in the code. */
  canChange: boolean;
}

const LIMIT = 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function getAdminUsers(): Promise<{
  total: number;
  users: AdminUserRow[];
}> {
  const now = new Date();
  // Whole UTC days with today included, the same 30 days as the Platform page
  const activeFrom = new Date(now.getTime() - 29 * DAY_MS)
    .toISOString()
    .slice(0, 10);
  const { rows } = await pool.query(
    `SELECT u.id, u.name, u.email, u.created_at, u.sending_status,
            (count(*) OVER ())::int AS total,
            coalesce(i.made, 0) AS invoices, i.last_active,
            coalesce(i.active, false) AS active, coalesce(e.sent, 0) AS emails
     FROM users u
     LEFT JOIN (
       SELECT user_id, count(*)::int AS made, max(updated_at) AS last_active,
              bool_or(created_at >= $2) AS active
       FROM invoices GROUP BY user_id
     ) i ON i.user_id = u.id
     LEFT JOIN (
       SELECT user_id, count(*)::int AS sent FROM sent_emails GROUP BY user_id
     ) e ON e.user_id = u.id
     WHERE u.is_anonymous = false
     ORDER BY u.created_at DESC LIMIT $1`,
    [LIMIT, activeFrom],
  );
  return {
    total: rows[0]?.total ?? 0,
    users: rows.map((row) => ({
      id: row.id,
      name: row.name?.trim() || row.email || "No name",
      email: row.email ?? "",
      joined: dayText(row.created_at, ZONE),
      invoices: row.invoices,
      emails: row.emails,
      lastActive: row.last_active ? ago(row.last_active, now) : null,
      active: row.active,
      sending: sendingFor(row.id, row.sending_status),
      isAdmin: isAdmin(row.id),
      canChange: !isAdmin(row.id) && !isBlockedSender(row.id),
    })),
  };
}
