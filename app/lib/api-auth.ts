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
import { allowAttempt } from "./rate-limit";

/** Shared by all of an account's keys, so more keys do not mean more requests. */
export const REQUESTS_PER_MINUTE = 120;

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
 * Authenticate a request by API key, and count it. On success returns
 * { userId }; on failure returns a ready-to-send 401 or 429 NextResponse. Callers should:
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
  if (!(await allowAttempt(`api:user:${userId}`, REQUESTS_PER_MINUTE, 60))) {
    const refused = jsonError(
      429,
      `You can make up to ${REQUESTS_PER_MINUTE} requests a minute. Try again in a minute.`,
    );
    refused.headers.set("Retry-After", "60");
    return refused;
  }
  return { userId };
}
