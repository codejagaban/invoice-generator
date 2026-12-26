/**
 * Emails one of a user's saved invoices. The email is built here from the
 * stored invoice, and so is the PDF. Nothing a caller supplies is attached, so
 * an account can only send its own invoices, and only what was checked goes out.
 */

import {
  pgGetAccountById,
  pgGetDefaultAccountDetails,
  pgGetDefaultCompanyDetails,
  pgGetInvoiceById,
} from "@/app/lib/pg-storage";
import pool from "@/app/lib/pool";
import { sendInvoiceEmail } from "@/app/lib/email";
import { generateInvoiceEmailHTML } from "@/app/lib/invoice-email";
import { generateInvoicePDFBase64Server } from "@/app/lib/pdf-server";
import { refuseSend } from "@/app/lib/sender-policy";
import type { Invoice } from "@/app/lib/types";

export type SendSavedInvoiceResult =
  | {
      ok: true;
      id?: string;
      invoice: Invoice;
      recipient: string;
      attachedPdf: boolean;
    }
  | { ok: false; status: number; error: string };

/** The company and bank account that go on an invoice. */
export async function invoiceSender(userId: string, invoice: Invoice) {
  // Company: the copy saved on the invoice, then the user's default.
  // Bank account: the one picked for the invoice, then the default.
  const company =
    invoice.company ?? (await pgGetDefaultCompanyDetails(userId)) ?? undefined;
  const account =
    (invoice.accountId
      ? await pgGetAccountById(userId, invoice.accountId)
      : null) ??
    (await pgGetDefaultAccountDetails(userId)) ??
    undefined;
  return { company, account };
}

export async function sendSavedInvoice(
  userId: string,
  invoiceId: string,
  options: {
    recipientEmail?: string;
    subject?: string;
    message?: string;
  },
): Promise<SendSavedInvoiceResult> {
  const invoice = await pgGetInvoiceById(userId, invoiceId);
  if (!invoice) return { ok: false, status: 404, error: "Invoice not found." };

  const recipient = options.recipientEmail || invoice.customer.email;
  if (!recipient) {
    return {
      ok: false,
      status: 400,
      error:
        "No recipient. The invoice has no customer email; pass 'recipientEmail'.",
    };
  }

  const { company, account } = await invoiceSender(userId, invoice);

  const subject = options.subject || `Invoice ${invoice.invoiceNumber}`;

  const refusal = await refuseSend(userId, recipient, {
    invoice,
    company,
    account,
    subject,
    message: options.message,
  });
  if (refusal) return refusal;

  let pdfBase64: string | undefined;
  try {
    pdfBase64 = await generateInvoicePDFBase64Server(invoice, company, account);
  } catch (err) {
    // The email still shows the whole invoice, so send it without the PDF
    console.error("[send invoice PDF]", err);
  }

  const result = await sendInvoiceEmail({
    recipientEmail: recipient,
    subject,
    message: options.message,
    invoiceHtml: generateInvoiceEmailHTML(invoice, company, account),
    invoiceNumber: invoice.invoiceNumber,
    replyTo: company?.email,
    pdfBase64,
  });
  if (!result.ok) return result;

  try {
    await pool.query(
      "INSERT INTO sent_emails (user_id, invoice_id) VALUES ($1, $2)",
      [userId, invoiceId],
    );
  } catch (err) {
    // The email is already out; a missing count is no reason to report failure
    console.error("[send invoice log]", err);
  }

  return {
    ok: true,
    id: result.id,
    invoice,
    recipient,
    attachedPdf: Boolean(pdfBase64),
  };
}
