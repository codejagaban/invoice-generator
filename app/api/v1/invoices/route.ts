/**
 * /api/v1/invoices
 *   GET  — list the authenticated user's invoices
 *   POST — create an invoice
 */

import { NextResponse, type NextRequest } from "next/server";
import { authenticateRequest, jsonOk, jsonError } from "@/app/lib/api-auth";
import { invoiceCreateInput, parseBody } from "@/app/lib/api-schemas";
import { buildInvoice } from "@/app/lib/api-mappers";
import { pgGetInvoices, pgCreateInvoice } from "@/app/lib/pg-storage";
import { pgGetSettings } from "@/app/lib/pg-storage";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const invoices = await pgGetInvoices(auth.userId);
    return jsonOk(invoices);
  } catch (err) {
    console.error("[v1/invoices GET]", err);
    return jsonError(500, "Failed to list invoices.");
  }
}

export async function POST(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, invoiceCreateInput);
  if (parsed instanceof NextResponse) return parsed;

  try {
    const currency =
      parsed.currency || (await pgGetSettings(auth.userId)).defaultCurrency;
    const invoice = buildInvoice(parsed, currency);
    const created = await pgCreateInvoice(auth.userId, invoice);
    return jsonOk(created, 201);
  } catch (err) {
    console.error("[v1/invoices POST]", err);
    return jsonError(500, "Failed to create invoice.");
  }
}
