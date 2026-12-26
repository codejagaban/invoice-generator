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
  buildCompanySnapshot,
  buildItems,
  definedFields,
  presentInvoice,
} from "@/app/lib/api-mappers";
import { refuseInvoice } from "@/app/lib/api-invoices";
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
    return jsonOk(presentInvoice(invoice));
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

  const { customer, company, items, taxRate, discountValue, ...rest } = parsed;

  try {
    const existing = await pgGetInvoiceById(auth.userId, id);
    if (!existing) return jsonError(404, "Invoice not found.");

    // Only what the caller sent, so everything else is left as it was
    const updates: Partial<Invoice> = definedFields(rest);
    if (customer) {
      updates.customer = { ...existing.customer, ...definedFields(customer) };
    }
    if (company) {
      updates.company = existing.company
        ? { ...existing.company, ...definedFields(company) }
        : buildCompanySnapshot(company);
    }
    if (items) updates.items = buildItems(items);
    // null takes the tax or discount off
    if (taxRate !== undefined) updates.taxRate = taxRate ?? undefined;
    if (discountValue !== undefined) {
      updates.discountValue = discountValue ?? undefined;
    }

    // Only checks what is being changed: something older that would not pass
    // today is no reason to refuse marking the invoice as paid
    const merged = { ...existing, ...updates };
    const refused = await refuseInvoice(auth.userId, {
      ...updates,
      ...("date" in updates || "dueDate" in updates
        ? { date: merged.date, dueDate: merged.dueDate }
        : {}),
      ...("discountType" in updates || "discountValue" in updates
        ? {
            discountType: merged.discountType,
            discountValue: merged.discountValue,
          }
        : {}),
    });
    if (refused) return refused;

    const updated = await pgUpdateInvoice(auth.userId, id, updates);
    if (!updated) return jsonError(404, "Invoice not found.");
    return jsonOk(presentInvoice(updated));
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
