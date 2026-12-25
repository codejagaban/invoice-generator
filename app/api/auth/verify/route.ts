import { randomUUID, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import pool from "@/app/lib/pool";
import { allowAttempt, clientIp } from "@/app/lib/rate-limit";
import { hashCode } from "@/app/lib/signup-code";

const MAX_TRIES = 5;
const EXPIRED = "This code has expired. Ask for a new one.";

/**
 * Second step of sign-up: the emailed code, with the id of the sign-up it
 * belongs to. Only the browser that started the sign-up has that id, so a
 * code sent to someone else's inbox is of no use to the person who asked.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const pendingId = typeof body.pendingId === "string" ? body.pendingId : "";
    const code = typeof body.code === "string" ? body.code.trim() : "";

    if (!pendingId || !/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { error: "Enter the 6-digit code from the email." },
        { status: 400 },
      );
    }
    if (!(await allowAttempt(`verify:ip:${clientIp(request)}`, 30, 60 * 60))) {
      return NextResponse.json(
        { error: "Too many attempts. Try again in a while." },
        { status: 429 },
      );
    }

    // Count the try first, so parallel guesses cannot share one attempt
    const { rows } = await pool.query(
      `UPDATE pending_signups SET attempts = attempts + 1
       WHERE id = $1 AND expires_at > now()
       RETURNING email, name, password_hash, code_hash, attempts`,
      [pendingId],
    );
    const pending = rows[0] as
      | {
          email: string;
          name: string;
          password_hash: string;
          code_hash: string;
          attempts: number;
        }
      | undefined;

    if (!pending) {
      return NextResponse.json({ error: EXPIRED }, { status: 400 });
    }
    if (pending.attempts > MAX_TRIES) {
      await pool.query("DELETE FROM pending_signups WHERE id = $1", [
        pendingId,
      ]);
      return NextResponse.json({ error: EXPIRED }, { status: 400 });
    }

    const given = Buffer.from(hashCode(pendingId, code));
    const wanted = Buffer.from(pending.code_hash);
    if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
      return NextResponse.json(
        { error: "That code is not right." },
        { status: 400 },
      );
    }

    const now = new Date().toISOString();
    const { rowCount } = await pool.query(
      `INSERT INTO users (id, name, email, email_verified, password, created_at)
       VALUES ($1, $2, $3, $4, $5, $4)
       ON CONFLICT (email) DO NOTHING`,
      [randomUUID(), pending.name, pending.email, now, pending.password_hash],
    );
    await pool.query("DELETE FROM pending_signups WHERE email = $1", [
      pending.email,
    ]);

    if (!rowCount) {
      return NextResponse.json(
        {
          error: "An account with this email already exists. Sign in instead.",
        },
        { status: 409 },
      );
    }
    return NextResponse.json({ message: "Account created." }, { status: 201 });
  } catch (error) {
    console.error("[verify]", error);
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 },
    );
  }
}
