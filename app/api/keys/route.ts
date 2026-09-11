/**
 * /api/keys  (session-gated, for the browser Settings UI — NOT key-gated)
 *   GET  — list the signed-in user's API keys (never returns the secret)
 *   POST — create a key; returns the plaintext ONCE
 */

import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { pgListApiKeys, pgCreateApiKey } from "@/app/lib/api-keys";

export const runtime = "nodejs";

async function getUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function GET() {
  const userId = await getUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const keys = await pgListApiKeys(userId);
    return NextResponse.json({ keys });
  } catch (err) {
    console.error("[keys GET]", err);
    return NextResponse.json({ error: "Failed to list keys" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const userId = await getUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await req.json().catch(() => ({}));
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      return NextResponse.json(
        { error: "A key name is required." },
        { status: 400 },
      );
    }
    const { record, plaintext } = await pgCreateApiKey(userId, name);
    // plaintext is returned only here, once.
    return NextResponse.json({ key: record, secret: plaintext }, { status: 201 });
  } catch (err) {
    console.error("[keys POST]", err);
    return NextResponse.json({ error: "Failed to create key" }, { status: 500 });
  }
}
