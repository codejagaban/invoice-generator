/**
 * Email Sending API Route
 * POST: Email one of the signed-in user's invoices.
 *
 * Used by the invoice page. The email and its PDF are built on the server
 * (app/lib/send-invoice.ts), shared with /api/v1/invoices/[id]/send.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { sendSavedInvoice } from "@/app/lib/send-invoice";

const text = (value: unknown) =>
  typeof value === "string" ? value : undefined;

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Create an account or sign in to email invoices." },
        { status: 401 },
      );
    }

    const body = await request.json();
    const invoiceId = text(body.invoiceId);
    const recipientEmail = text(body.recipientEmail);
    if (!invoiceId || !recipientEmail) {
      return NextResponse.json(
        { error: "An invoice and a recipient are required." },
        { status: 400 },
      );
    }

    const result = await sendSavedInvoice(session.user.id, invoiceId, {
      recipientEmail,
      subject: text(body.subject),
      message: text(body.message),
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status },
      );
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
