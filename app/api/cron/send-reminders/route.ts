/**
 * Cron: payment reminders.
 *
 * Emails customers about unpaid invoices that have reminders turned on.
 * Scheduled in vercel.json. Protected by CRON_SECRET, which Vercel sends as
 * `Authorization: Bearer <CRON_SECRET>` on scheduled invocations.
 */

import { NextRequest, NextResponse } from "next/server";
import { sendDueReminders } from "@/app/lib/send-reminders";

export const maxDuration = 300;

/** Stops taking on new invoices well before the time limit above. */
const WORK_MS = 240_000;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;

  // Require the secret to be configured: this endpoint emails people.
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await sendDueReminders(WORK_MS);
    console.log("[send-reminders]", result);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("[send-reminders]", error);
    return NextResponse.json({ error: "Reminders failed" }, { status: 500 });
  }
}
