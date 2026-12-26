/**
 * /api/v1/invoices/[id]/send
 *   POST — email the invoice to its customer (or a supplied recipient).
 *
 * Renders the invoice HTML + PDF server-side, sends via Resend, and flips a
 * draft invoice to "sent" — parity with the app's in-browser send flow.
 */

import { NextResponse, type NextRequest } from "next/server";
import { authenticateRequest, jsonOk, jsonError } from "@/app/lib/api-auth";
import { sendEmailInput, parseBody } from "@/app/lib/api-schemas";
import { pgUpdateInvoice } from "@/app/lib/pg-storage";
import { sendSavedInvoice } from "@/app/lib/send-invoice";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;

  const parsed = await parseBody(req, sendEmailInput, { optional: true });
  if (parsed instanceof NextResponse) return parsed;

  try {
    const result = await sendSavedInvoice(auth.userId, id, parsed);
    if (!result.ok) return jsonError(result.status, result.error);
    const { invoice } = result;

    // Mark draft as sent (mirrors the app).
    let status = invoice.status;
    if (invoice.status === "draft") {
      await pgUpdateInvoice(auth.userId, id, { status: "sent" });
      status = "sent";
    }

    return jsonOk({
      sent: true,
      emailId: result.id,
      recipient: result.recipient,
      attachedPdf: result.attachedPdf,
      invoiceId: id,
      status,
    });
  } catch (err) {
    console.error("[v1/invoices/:id/send POST]", err);
    return jsonError(500, "Failed to send invoice email.");
  }
}
