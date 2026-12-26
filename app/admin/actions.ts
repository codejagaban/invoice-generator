"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { isAdmin } from "@/app/lib/admin";
import type { SendingStatus } from "@/app/lib/admin-stats";
import pool from "@/app/lib/pool";

/** What each choice is saved as; normal means the usual limits and checks. */
const SAVED = new Map<SendingStatus, string | null>([
  ["normal", null],
  ["approved", "approved"],
  ["blocked", "blocked"],
]);

/** Changes whether an account may email invoices, and how freely. */
export async function setSending(
  userId: string,
  sending: SendingStatus,
): Promise<{ ok: boolean }> {
  // Actions can be called from outside the page, so check here as well
  const session = await auth();
  if (!isAdmin(session?.user?.id)) return { ok: false };
  if (typeof userId !== "string" || !SAVED.has(sending)) return { ok: false };
  if (isAdmin(userId)) return { ok: false };

  try {
    const { rowCount } = await pool.query(
      "UPDATE users SET sending_status = $1 WHERE id = $2",
      [SAVED.get(sending), userId],
    );
    revalidatePath("/admin", "layout");
    return { ok: Boolean(rowCount) };
  } catch (error) {
    console.error("[admin] sending", error);
    return { ok: false };
  }
}
