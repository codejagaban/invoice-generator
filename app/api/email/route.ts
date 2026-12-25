/**
 * Email Sending API Route
 * POST: Send an invoice via email using Resend. Signed-in users only.
 *
 * Used by the browser (the invoice detail page builds the HTML + PDF client-side
 * and posts them here). Sending logic lives in app/lib/email.ts, shared with the
 * agent-facing /api/v1/invoices/[id]/send route.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { SENDING_BLOCKED_ERROR, isBlockedSender } from "@/app/lib/blocked-senders";
import { sendInvoiceEmail } from "@/app/lib/email";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Create an account or sign in to email invoices." },
        { status: 401 },
      );
    }

    if (isBlockedSender(session.user.id)) {
      return NextResponse.json({ error: SENDING_BLOCKED_ERROR }, { status: 403 });
    }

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
