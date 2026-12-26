"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { isAdmin } from "@/app/lib/admin";
import pool from "@/app/lib/pool";

/** Stops an account emailing invoices, or puts it back on the normal limits. */
export async function setSendingBlocked(
  userId: string,
  blocked: boolean,
): Promise<{ ok: boolean }> {
  // Actions can be called from outside the page, so check here as well
  const session = await auth();
  if (!isAdmin(session?.user?.id)) return { ok: false };
  if (typeof userId !== "string" || typeof blocked !== "boolean") {
    return { ok: false };
  }
  if (isAdmin(userId)) return { ok: false };

  try {
    const { rowCount } = await pool.query(
      "UPDATE users SET sending_status = $1 WHERE id = $2",
      [blocked ? "blocked" : null, userId],
    );
    revalidatePath("/admin");
    return { ok: Boolean(rowCount) };
  } catch (error) {
    console.error("[admin] sending", error);
    return { ok: false };
  }
}
