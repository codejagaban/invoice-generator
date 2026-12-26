/**
 * /api/v1/invoices/[id]/pdf
 *   GET — the invoice as a PDF, the same one that is attached to emails
 */

import { NextResponse, type NextRequest } from "next/server";
import { authenticateRequest, jsonError } from "@/app/lib/api-auth";
import { generateInvoicePDFServer } from "@/app/lib/pdf-server";
import { pgGetInvoiceById } from "@/app/lib/pg-storage";
import { invoiceSender } from "@/app/lib/send-invoice";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;
  try {
    const invoice = await pgGetInvoiceById(auth.userId, id);
    if (!invoice) return jsonError(404, "Invoice not found.");
    const { company, account } = await invoiceSender(auth.userId, invoice);
    const pdf = await generateInvoicePDFServer(invoice, company, account);
    // A header only takes plain characters, and the number is typed by people
    const name = invoice.invoiceNumber.replace(/[^\w.-]+/g, "-") || "invoice";
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${name}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("[v1/invoices/:id/pdf GET]", err);
    return jsonError(500, "Failed to make the PDF.");
  }
}
