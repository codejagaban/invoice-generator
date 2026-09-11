/**
 * API authentication + response helpers for the /api/v1 API.
 *
 * Every /api/v1 route starts by calling authenticateRequest(). It reads a
 * user-scoped API key from the Authorization header (Bearer) or x-api-key,
 * resolves it to a user id, and returns a 401 envelope when the key is
 * missing/invalid/revoked. All downstream data-access is scoped to that user.
 */

import { NextResponse, type NextRequest } from "next/server";
import { pgFindUserIdByKey } from "./api-keys";

export function jsonOk(data: unknown, status = 200): NextResponse {
  return NextResponse.json({ data }, { status });
}

export function jsonError(
  status: number,
  message: string,
  details?: unknown,
): NextResponse {
  return NextResponse.json(
    { error: { message, ...(details !== undefined ? { details } : {}) } },
    { status },
  );
}

function extractKey(req: NextRequest): string | null {
  const auth = req.headers.get("authorization");
  if (auth) {
    const match = auth.match(/^Bearer\s+(.+)$/i);
    if (match) return match[1].trim();
  }
  const headerKey = req.headers.get("x-api-key");
  return headerKey ? headerKey.trim() : null;
}

export interface AuthContext {
  userId: string;
}

/**
 * Authenticate a request by API key. On success returns { userId }; on failure
 * returns a ready-to-send 401 NextResponse. Callers should:
 *   const auth = await authenticateRequest(req);
 *   if (auth instanceof NextResponse) return auth;
 */
export async function authenticateRequest(
  req: NextRequest,
): Promise<AuthContext | NextResponse> {
  const key = extractKey(req);
  if (!key) {
    return jsonError(
      401,
      "Missing API key. Send it as 'Authorization: Bearer <key>' or the 'x-api-key' header.",
    );
  }
  const userId = await pgFindUserIdByKey(key);
  if (!userId) {
    return jsonError(401, "Invalid or revoked API key.");
  }
  return { userId };
}
