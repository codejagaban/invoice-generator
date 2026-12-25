/**
 * /api/v1/invoices/[id]/send
 *   POST — email the invoice to its customer (or a supplied recipient).
 *
 * Renders the invoice HTML + PDF server-side, sends via Resend, and flips a
 * draft invoice to "sent" — parity with the app's in-browser send flow.
 */

import { NextResponse, type NextRequest } from "next/server";
import { authenticateRequest, jsonOk, jsonError } from "@/app/lib/api-auth";
import { SENDING_BLOCKED_ERROR, isBlockedSender } from "@/app/lib/blocked-senders";
import { sendEmailInput, parseBody } from "@/app/lib/api-schemas";
import {
  pgGetInvoiceById,
  pgUpdateInvoice,
  pgGetDefaultCompanyDetails,
  pgGetAccountById,
  pgGetDefaultAccountDetails,
} from "@/app/lib/pg-storage";
import { generateInvoiceEmailHTML } from "@/app/lib/pdf";
import { generateInvoicePDFBase64Server } from "@/app/lib/pdf-server";
import { sendInvoiceEmail } from "@/app/lib/email";
import type { CompanyDetails } from "@/app/lib/types";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  if (isBlockedSender(auth.userId)) return jsonError(403, SENDING_BLOCKED_ERROR);
  const { id } = await params;

  const parsed = await parseBody(req, sendEmailInput);
  if (parsed instanceof NextResponse) return parsed;

  try {
    const invoice = await pgGetInvoiceById(auth.userId, id);
    if (!invoice) return jsonError(404, "Invoice not found.");

    const recipientEmail = parsed.recipientEmail || invoice.customer.email;
    if (!recipientEmail) {
      return jsonError(
        400,
        "No recipient. The invoice has no customer email; pass 'recipientEmail'.",
      );
    }

    // Resolve company (embedded snapshot → user default) and bank account
    // (invoice.accountId → user default).
    const company: CompanyDetails | undefined =
      invoice.company ??
      (await pgGetDefaultCompanyDetails(auth.userId)) ??
      undefined;
    const account =
      (invoice.accountId
        ? await pgGetAccountById(auth.userId, invoice.accountId)
        : null) ??
      (await pgGetDefaultAccountDetails(auth.userId)) ??
      undefined;

    const invoiceHtml = generateInvoiceEmailHTML(invoice, company, account);
    let pdfBase64: string | undefined;
    try {
      pdfBase64 = await generateInvoicePDFBase64Server(invoice, company, account);
    } catch (pdfErr) {
      // Don't fail the whole send if PDF rendering hiccups — send HTML-only.
      console.error("[v1/invoices/:id/send PDF]", pdfErr);
    }

    const result = await sendInvoiceEmail({
      recipientEmail,
      subject: parsed.subject || `Invoice ${invoice.invoiceNumber}`,
      message: parsed.message,
      invoiceHtml,
      invoiceNumber: invoice.invoiceNumber,
      pdfBase64,
    });

    if (!result.ok) {
      return jsonError(result.status, result.error);
    }

    // Mark draft as sent (mirrors the app).
    let status = invoice.status;
    if (invoice.status === "draft") {
      await pgUpdateInvoice(auth.userId, id, { status: "sent" });
      status = "sent";
    }

    return jsonOk({
      sent: true,
      emailId: result.id,
      recipient: recipientEmail,
      attachedPdf: Boolean(pdfBase64),
      invoiceId: id,
      status,
    });
  } catch (err) {
    console.error("[v1/invoices/:id/send POST]", err);
    return jsonError(500, "Failed to send invoice email.");
  }
}
