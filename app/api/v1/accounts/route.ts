/**
 * /api/v1/accounts
 *   GET — the user's bank accounts, for the accountId on an invoice
 *
 * Only enough to tell them apart. The full numbers go on the invoice itself,
 * and a script choosing an account has no need to hold them.
 */

import { NextResponse, type NextRequest } from "next/server";
import { authenticateRequest, jsonOk, jsonError } from "@/app/lib/api-auth";
import { pgGetAccountDetails } from "@/app/lib/pg-storage";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const accounts = await pgGetAccountDetails(auth.userId);
    return jsonOk(
      accounts.map((account) => ({
        id: account.id,
        accountHolderName: account.accountHolderName,
        bankName: account.bankName,
        lastFour: (account.accountNumber || account.iban || "")
          .replace(/\s/g, "")
          .slice(-4),
        currency: account.currency ?? null,
        isDefault: account.isDefault,
      })),
    );
  } catch (err) {
    console.error("[v1/accounts GET]", err);
    return jsonError(500, "Failed to list bank accounts.");
  }
}
