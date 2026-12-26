import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import pool from "@/app/lib/pool";
import { allowAttempt, clientIp } from "@/app/lib/rate-limit";
import { hashCode } from "@/app/lib/signup-code";

const MAX_TRIES = 5;
// The same words for a wrong, old or made-up code, so this does not reveal
// whether the address has an account
const WRONG = "That code is wrong or has expired.";

/** Second step of a password reset: the emailed code and the new password. */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const resetId = typeof body.resetId === "string" ? body.resetId : "";
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!resetId || !/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { error: "Enter the 6-digit code from the email." },
        { status: 400 },
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 },
      );
    }
    const ip = clientIp(request);
    if (!(await allowAttempt(`reset-code:ip:${ip}`, 30, 60 * 60))) {
      return NextResponse.json(
        { error: "Too many attempts. Try again in a while." },
        { status: 429 },
      );
    }

    // Count the try first, so parallel guesses cannot share one attempt
    const { rows } = await pool.query(
      `UPDATE password_resets SET attempts = attempts + 1
       WHERE id = $1 AND expires_at > now()
       RETURNING user_id, code_hash, attempts`,
      [resetId],
    );
    const reset = rows[0] as
      | { user_id: string; code_hash: string; attempts: number }
      | undefined;

    const given = Buffer.from(hashCode(resetId, code));
    const wanted = Buffer.from(reset?.code_hash ?? "");
    if (
      !reset ||
      reset.attempts > MAX_TRIES ||
      given.length !== wanted.length ||
      !timingSafeEqual(given, wanted)
    ) {
      return NextResponse.json({ error: WRONG }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // Removing the code is what claims it, so it can only be used once. Any
    // other codes for the account go with it.
    const { rows: updated } = await pool.query(
      `WITH used AS (DELETE FROM password_resets WHERE id = $1 RETURNING user_id),
            others AS (DELETE FROM password_resets
                       WHERE user_id = $2 AND id <> $1)
       UPDATE users SET
         password = $3,
         password_changed_at = $4,
         email_verified = COALESCE(email_verified, now())
       WHERE id IN (SELECT user_id FROM used)
       RETURNING lower(email) AS email`,
      // The app's clock, which also stamps sign-ins
      [resetId, reset.user_id, passwordHash, new Date().toISOString()],
    );
    const user = updated[0] as { email: string } | undefined;
    if (!user) return NextResponse.json({ error: WRONG }, { status: 400 });

    // Wrong guesses before the reset should not stop the sign-in after it
    await pool.query("DELETE FROM rate_limit_events WHERE key = $1", [
      `login:${user.email}:${ip}`,
    ]);
    return NextResponse.json({ message: "Password changed." });
  } catch (error) {
    console.error("[reset-password]", error);
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 },
    );
  }
}
