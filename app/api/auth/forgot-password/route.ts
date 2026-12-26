import { randomInt, randomUUID } from "node:crypto";
import { after, NextRequest, NextResponse } from "next/server";
import pool from "@/app/lib/pool";
import {
  isEmailConfigured,
  isValidEmail,
  sendPasswordResetEmail,
} from "@/app/lib/email";
import { allowAttempt, clientIp } from "@/app/lib/rate-limit";
import { hashCode } from "@/app/lib/signup-code";

const HOUR = 60 * 60;
const TOO_MANY = "Too many attempts. Try again in a while.";

/** Saves a code for the account with this email, if there is one, and sends it. */
async function sendCode(resetId: string, email: string) {
  // Picks the same account that signing in with this email would
  const { rows } = await pool.query(
    "SELECT id, email FROM users WHERE lower(email) = lower($1) AND is_anonymous = false ORDER BY (email = $1) DESC LIMIT 1",
    [email],
  );
  const user = rows[0] as { id: string; email: string } | undefined;
  if (!user) return;

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await pool.query("DELETE FROM password_resets WHERE expires_at < now()");
  await pool.query(
    `INSERT INTO password_resets (id, user_id, code_hash, expires_at)
     VALUES ($1, $2, $3, now() + interval '15 minutes')`,
    [resetId, user.id, hashCode(resetId, code)],
  );
  const sent = await sendPasswordResetEmail(user.email, code);
  if (!sent.ok) console.error("[forgot-password] email", sent.error);
}

/**
 * First step of a password reset: emails a 6-digit code. The answer, and how
 * long it takes, is the same whether or not the address has an account.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim() : "";

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: "Invalid email address." },
        { status: 400 },
      );
    }
    if (!isEmailConfigured()) {
      return NextResponse.json(
        { error: "Password reset is not available right now." },
        { status: 503 },
      );
    }
    if (
      !(await allowAttempt(`reset:ip:${clientIp(request)}`, 10, HOUR)) ||
      !(await allowAttempt(`reset:email:${email.toLowerCase()}`, 3, HOUR))
    ) {
      return NextResponse.json({ error: TOO_MANY }, { status: 429 });
    }

    const resetId = randomUUID();
    after(() =>
      sendCode(resetId, email).catch((error) =>
        console.error("[forgot-password]", error),
      ),
    );
    return NextResponse.json({ resetId });
  } catch (error) {
    console.error("[forgot-password]", error);
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 },
    );
  }
}
