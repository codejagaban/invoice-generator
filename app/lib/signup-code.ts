import { createHash } from "node:crypto";

/** The emailed code is stored hashed, tied to the sign-up it was made for. */
export function hashCode(id: string, code: string): string {
  return createHash("sha256").update(`${id}:${code}`).digest("hex");
}
