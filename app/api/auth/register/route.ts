import { randomInt, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import pool from "@/app/lib/pool";
import { isEmailConfigured, sendVerificationEmail } from "@/app/lib/email";
import { allowAttempt, clientIp } from "@/app/lib/rate-limit";
import { hashCode } from "@/app/lib/signup-code";

const HOUR = 60 * 60;
const TOO_MANY = "Too many attempts. Try again in a while.";

/**
 * First step of sign-up: holds the details and emails a 6-digit code.
 * The account itself is made by /api/auth/verify once the code is confirmed.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "Name, email and password are required." },
        { status: 400 },
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 },
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Invalid email address." },
        { status: 400 },
      );
    }
    if (!isEmailConfigured()) {
      return NextResponse.json(
        { error: "Sign-up is not available right now." },
        { status: 503 },
      );
    }

    if (!(await allowAttempt(`signup:ip:${clientIp(request)}`, 10, HOUR))) {
      return NextResponse.json({ error: TOO_MANY }, { status: 429 });
    }

    const { rows: existing } = await pool.query(
      "SELECT id FROM users WHERE lower(email) = $1 LIMIT 1",
      [email],
    );
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 },
      );
    }

    // Caps how many codes one inbox can be sent, whoever asks for them
    if (!(await allowAttempt(`signup:email:${email}`, 3, HOUR))) {
      return NextResponse.json({ error: TOO_MANY }, { status: 429 });
    }

    const id = randomUUID();
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const passwordHash = await bcrypt.hash(password, 12);

    await pool.query("DELETE FROM pending_signups WHERE expires_at < now()");
    await pool.query(
      `INSERT INTO pending_signups (id, email, name, password_hash, code_hash, expires_at)
       VALUES ($1, $2, $3, $4, $5, now() + interval '15 minutes')`,
      [id, email, name, passwordHash, hashCode(id, code)],
    );

    const sent = await sendVerificationEmail(email, code);
    if (!sent.ok) {
      console.error("[register] email", sent.error);
      await pool.query("DELETE FROM pending_signups WHERE id = $1", [id]);
      return NextResponse.json(
        {
          error: "We could not send the code. Check the address and try again.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({ pendingId: id }, { status: 201 });
  } catch (error) {
    console.error("[register]", error);
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 },
    );
  }
}
