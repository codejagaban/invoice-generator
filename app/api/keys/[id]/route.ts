/**
 * /api/keys/[id]  (session-gated)
 *   DELETE — revoke an API key
 */

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { pgRevokeApiKey } from "@/app/lib/api-keys";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, { params }: Ctx) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  try {
    const revoked = await pgRevokeApiKey(userId, id);
    if (!revoked) {
      return NextResponse.json(
        { error: "Key not found or already revoked" },
        { status: 404 },
      );
    }
    return NextResponse.json({ id, revoked: true });
  } catch (err) {
    console.error("[keys/:id DELETE]", err);
    return NextResponse.json({ error: "Failed to revoke key" }, { status: 500 });
  }
}
