/**
 * /api/v1/invoices/[id]
 *   GET    — fetch one invoice
 *   PATCH  — update fields (only supplied fields change)
 *   DELETE — delete the invoice
 */

import { NextResponse, type NextRequest } from "next/server";
import { authenticateRequest, jsonOk, jsonError } from "@/app/lib/api-auth";
import { invoiceUpdateInput, parseBody } from "@/app/lib/api-schemas";
import {
  buildCustomer,
  buildCompanySnapshot,
  buildItems,
} from "@/app/lib/api-mappers";
import type { Invoice } from "@/app/lib/types";
import {
  pgGetInvoiceById,
  pgUpdateInvoice,
  pgDeleteInvoice,
} from "@/app/lib/pg-storage";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;
  try {
    const invoice = await pgGetInvoiceById(auth.userId, id);
    if (!invoice) return jsonError(404, "Invoice not found.");
    return jsonOk(invoice);
  } catch (err) {
    console.error("[v1/invoices/:id GET]", err);
    return jsonError(500, "Failed to fetch invoice.");
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;

  const parsed = await parseBody(req, invoiceUpdateInput);
  if (parsed instanceof NextResponse) return parsed;

  // Only include fields the caller actually supplied, so absent fields are left
  // untouched by pgUpdateInvoice's merge.
  const updates: Partial<Invoice> = {};
  if (parsed.invoiceNumber !== undefined) updates.invoiceNumber = parsed.invoiceNumber;
  if (parsed.date !== undefined) updates.date = parsed.date;
  if (parsed.dueDate !== undefined) updates.dueDate = parsed.dueDate;
  if (parsed.status !== undefined) updates.status = parsed.status;
  if (parsed.customer !== undefined) updates.customer = buildCustomer(parsed.customer);
  if (parsed.company !== undefined) updates.company = buildCompanySnapshot(parsed.company);
  if (parsed.items !== undefined) updates.items = buildItems(parsed.items);
  if (parsed.notes !== undefined) updates.notes = parsed.notes;
  if (parsed.taxRate !== undefined) updates.taxRate = parsed.taxRate ?? undefined;
  if (parsed.discountType !== undefined) updates.discountType = parsed.discountType;
  if (parsed.discountValue !== undefined)
    updates.discountValue = parsed.discountValue ?? undefined;
  if (parsed.currency !== undefined) updates.currency = parsed.currency;
  if (parsed.templateId !== undefined) updates.templateId = parsed.templateId;
  if (parsed.accountId !== undefined) updates.accountId = parsed.accountId;

  try {
    const updated = await pgUpdateInvoice(auth.userId, id, updates);
    if (!updated) return jsonError(404, "Invoice not found.");
    return jsonOk(updated);
  } catch (err) {
    console.error("[v1/invoices/:id PATCH]", err);
    return jsonError(500, "Failed to update invoice.");
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;
  try {
    const existing = await pgGetInvoiceById(auth.userId, id);
    if (!existing) return jsonError(404, "Invoice not found.");
    await pgDeleteInvoice(auth.userId, id);
    return jsonOk({ id, deleted: true });
  } catch (err) {
    console.error("[v1/invoices/:id DELETE]", err);
    return jsonError(500, "Failed to delete invoice.");
  }
}
