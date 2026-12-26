/**
 * /api/v1/invoices
 *   GET  — list the authenticated user's invoices, with filters
 *   POST — create an invoice
 */

import { NextResponse, type NextRequest } from "next/server";
import { authenticateRequest, jsonOk, jsonError } from "@/app/lib/api-auth";
import {
  invoiceCreateInput,
  invoiceListQuery,
  parseBody,
  parseQuery,
} from "@/app/lib/api-schemas";
import { buildInvoice, presentInvoice } from "@/app/lib/api-mappers";
import { refuseInvoice } from "@/app/lib/api-invoices";
import {
  pgCreateInvoice,
  pgFindInvoices,
  pgGetSettings,
} from "@/app/lib/pg-storage";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  const filters = parseQuery(req, invoiceListQuery);
  if (filters instanceof NextResponse) return filters;
  if (filters.page && !filters.limit) {
    return jsonError(400, "Validation failed.", [
      { field: "limit", message: "Say how many to return for each page" },
    ]);
  }
  try {
    const { invoices, total } = await pgFindInvoices(auth.userId, filters);
    const { limit, page = 1 } = filters;
    return NextResponse.json({
      data: invoices.map(presentInvoice),
      pagination: {
        total,
        page,
        pages: limit ? Math.max(1, Math.ceil(total / limit)) : 1,
      },
    });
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
    const refused = await refuseInvoice(auth.userId, invoice);
    if (refused) return refused;
    const created = await pgCreateInvoice(auth.userId, invoice);
    return jsonOk(presentInvoice(created), 201);
  } catch (err) {
    console.error("[v1/invoices POST]", err);
    return jsonError(500, "Failed to create invoice.");
  }
}
