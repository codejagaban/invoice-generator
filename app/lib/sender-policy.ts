/** Who may email invoices, and how many. */

import pool from "@/app/lib/pool";
import { SENDING_BLOCKED_ERROR, isBlockedSender } from "@/app/lib/blocked-senders";
import { holdReason, type SendContent } from "@/app/lib/brand-check";
import { allowAttempt } from "@/app/lib/rate-limit";

const NEW_ACCOUNT_DAYS = 14;
const NEW_ACCOUNT_SENDS_PER_DAY = 5;
const SENDS_PER_HOUR = 30;

export type SendRefusal = { ok: false; status: number; error: string };

/** Returns why this email may not go out, or null after counting it. */
export async function refuseSend(
  userId: string,
  recipient: string,
  content: SendContent,
): Promise<SendRefusal | null> {
  const { rows } = await pool.query(
    `SELECT sending_status AS status,
            created_at > now() - make_interval(days => $2) AS is_new
     FROM users WHERE id = $1`,
    [userId, NEW_ACCOUNT_DAYS],
  );
  const user = rows[0] as { status: string | null; is_new: boolean } | undefined;

  if (!user || user.status === "blocked" || isBlockedSender(userId)) {
    return { ok: false, status: 403, error: SENDING_BLOCKED_ERROR };
  }

  const approved = user.status === "approved";
  const limited = user.is_new && !approved;

  const reason = approved ? undefined : holdReason(content, limited);
  if (reason) {
    await pool.query(
      `INSERT INTO held_invoices (user_id, invoice_id, recipient, reason)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, invoice_id)
       DO UPDATE SET recipient = $3, reason = $4, created_at = now()`,
      [userId, content.invoice.id, recipient, reason],
    );
    return {
      ok: false,
      status: 403,
      error:
        "This invoice needs a quick check by us before it can be emailed. You can still download the PDF.",
    };
  }

  if (
    limited &&
    !(await allowAttempt(
      `send:new:${userId}`,
      NEW_ACCOUNT_SENDS_PER_DAY,
      24 * 60 * 60,
    ))
  ) {
    return {
      ok: false,
      status: 429,
      error: `New accounts can email ${NEW_ACCOUNT_SENDS_PER_DAY} invoices a day for the first ${NEW_ACCOUNT_DAYS} days. You can still download the PDF.`,
    };
  }
  if (!(await allowAttempt(`send:user:${userId}`, SENDS_PER_HOUR, 60 * 60))) {
    return {
      ok: false,
      status: 429,
      error: `You can email up to ${SENDS_PER_HOUR} invoices an hour. Try again in a while.`,
    };
  }
  return null;
}
