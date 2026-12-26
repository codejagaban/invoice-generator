/**
 * /api/v1/templates
 *   GET — the user's saved invoice templates
 */

import { NextResponse, type NextRequest } from "next/server";
import { authenticateRequest, jsonOk, jsonError } from "@/app/lib/api-auth";
import { pgGetTemplates } from "@/app/lib/pg-storage";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  try {
    return jsonOk(await pgGetTemplates(auth.userId));
  } catch (err) {
    console.error("[v1/templates GET]", err);
    return jsonError(500, "Failed to list templates.");
  }
}
