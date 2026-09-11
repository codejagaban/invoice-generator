/**
 * API Key Management
 * User-scoped keys for the programmatic /api/v1 API.
 *
 * Only the SHA-256 hash of a key is stored. The plaintext is returned once, at
 * creation, and never persisted — the same model GitHub/Stripe use. Because the
 * key is high-entropy (256 bits), a fast hash (SHA-256) is safe here and lets us
 * look keys up by an indexed hash column, unlike a bcrypt password.
 */

import crypto from "crypto";
import pool from "./pool";

const KEY_PREFIX = "inv_live_";
const DISPLAY_PREFIX_LEN = KEY_PREFIX.length + 8; // e.g. "inv_live_a1b2c3d4"

export interface ApiKeyRecord {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

function hashKey(plaintext: string): string {
  return crypto.createHash("sha256").update(plaintext).digest("hex");
}

/**
 * Generate a new key. Returns the plaintext (shown once), its hash (stored),
 * and a display prefix (stored, safe to show in listings).
 */
export function generateApiKey(): {
  plaintext: string;
  hash: string;
  prefix: string;
} {
  // 32 bytes → 43-char url-safe base64 secret, no padding.
  const secret = crypto.randomBytes(32).toString("base64url");
  const plaintext = `${KEY_PREFIX}${secret}`;
  return {
    plaintext,
    hash: hashKey(plaintext),
    prefix: plaintext.slice(0, DISPLAY_PREFIX_LEN),
  };
}

function rowToRecord(row: Record<string, unknown>): ApiKeyRecord {
  const toIso = (v: unknown) =>
    v instanceof Date ? v.toISOString() : (v as string | null);
  return {
    id: row.id as string,
    name: row.name as string,
    keyPrefix: row.key_prefix as string,
    lastUsedAt: toIso(row.last_used_at),
    revokedAt: toIso(row.revoked_at),
    createdAt: toIso(row.created_at) as string,
  };
}

/**
 * Create a key for a user. Returns the record plus the plaintext (show once).
 */
export async function pgCreateApiKey(
  userId: string,
  name: string,
): Promise<{ record: ApiKeyRecord; plaintext: string }> {
  const { plaintext, hash, prefix } = generateApiKey();
  const id = crypto.randomUUID();
  const { rows } = await pool.query(
    `INSERT INTO api_keys (id, user_id, name, key_hash, key_prefix)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, name, key_prefix, last_used_at, revoked_at, created_at`,
    [id, userId, name, hash, prefix],
  );
  return { record: rowToRecord(rows[0]), plaintext };
}

/** List a user's keys (hash never returned). Newest first. */
export async function pgListApiKeys(userId: string): Promise<ApiKeyRecord[]> {
  const { rows } = await pool.query(
    `SELECT id, name, key_prefix, last_used_at, revoked_at, created_at
     FROM api_keys WHERE user_id = $1 ORDER BY created_at DESC`,
    [userId],
  );
  return rows.map(rowToRecord);
}

/** Revoke a key (soft-delete). Returns true if a matching active key was revoked. */
export async function pgRevokeApiKey(
  userId: string,
  id: string,
): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE api_keys SET revoked_at = now()
     WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL`,
    [id, userId],
  );
  return (rowCount ?? 0) > 0;
}

/**
 * Resolve a plaintext key to its owner's user id, or null if the key is
 * unknown or revoked. Touches last_used_at on success.
 */
export async function pgFindUserIdByKey(
  plaintext: string,
): Promise<string | null> {
  if (!plaintext.startsWith(KEY_PREFIX)) return null;
  const hash = hashKey(plaintext);
  const { rows } = await pool.query(
    `UPDATE api_keys SET last_used_at = now()
     WHERE key_hash = $1 AND revoked_at IS NULL
     RETURNING user_id`,
    [hash],
  );
  return rows[0] ? (rows[0].user_id as string) : null;
}
