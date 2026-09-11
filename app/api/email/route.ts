/**
 * Email Sending API Route
 * POST: Send an invoice via email using Resend.
 *
 * Used by the browser (the invoice detail page builds the HTML + PDF client-side
 * and posts them here). Sending logic lives in app/lib/email.ts, shared with the
 * agent-facing /api/v1/invoices/[id]/send route.
 */

import { NextRequest, NextResponse } from "next/server";
import { sendInvoiceEmail } from "@/app/lib/email";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { recipientEmail, subject, message, invoiceHtml, invoiceNumber, pdfBase64 } =
      body;

    const result = await sendInvoiceEmail({
      recipientEmail,
      subject,
      message,
      invoiceHtml,
      invoiceNumber,
      pdfBase64,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ success: true, id: result.id });
  } catch (err) {
    console.error("[email API]", err);
    return NextResponse.json(
      { error: "Failed to send email. Please try again." },
      { status: 500 },
    );
  }
}
