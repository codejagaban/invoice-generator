/**
 * Attempt limits kept in the database, so they hold across server instances.
 */

import type { NextRequest } from "next/server";
import pool from "@/app/lib/pool";

/**
 * Counts one attempt under `key`. Returns false, without counting it, when
 * `max` attempts were already made in the last `windowSeconds`.
 */
export async function allowAttempt(
  key: string,
  max: number,
  windowSeconds: number,
): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT count(*)::int AS n FROM rate_limit_events
     WHERE key = $1 AND created_at > now() - make_interval(secs => $2)`,
    [key, windowSeconds],
  );
  if ((rows[0] as { n: number }).n >= max) return false;
  await pool.query("INSERT INTO rate_limit_events (key) VALUES ($1)", [key]);
  // Now and then, clear out rows no limit looks at any more
  if (Math.random() < 0.02) {
    await pool.query(
      "DELETE FROM rate_limit_events WHERE created_at < now() - interval '1 day'",
    );
  }
  return true;
}

/** The caller's address as the hosting platform reports it. */
export function clientIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
  );
}
