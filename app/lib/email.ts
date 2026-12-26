/**
 * Shared invoice-email sending via Resend.
 *
 * Single source of truth for how an invoice email is composed and sent, used by
 * both the browser-facing /api/email route and the agent-facing
 * /api/v1/invoices/[id]/send route so the two never diverge.
 */

import { Resend } from "resend";
import { EMAIL_LOGO, INK, MUTED, emailPage, emailPanel } from "./email-layout";
import { escapeHtml } from "./escape-html";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email);
}

export interface SendInvoiceEmailParams {
  recipientEmail: string;
  subject?: string;
  message?: string;
  /** Pre-rendered, email-safe invoice HTML (from invoice-email.ts). */
  invoiceHtml: string;
  invoiceNumber?: string;
  /** Where the customer's reply goes: the person who sent the invoice. */
  replyTo?: string;
  /** Base64-encoded PDF to attach, if any. */
  pdfBase64?: string;
}

export type SendInvoiceEmailResult =
  | { ok: true; id?: string }
  | { ok: false; status: number; error: string };

/**
 * Compose and send an invoice email. Returns a result object rather than
 * throwing, so route handlers can map it straight to an HTTP response.
 */
export async function sendInvoiceEmail(
  params: SendInvoiceEmailParams,
): Promise<SendInvoiceEmailResult> {
  const { recipientEmail, subject, message, invoiceHtml, invoiceNumber, pdfBase64 } =
    params;
  const replyTo = params.replyTo?.trim();

  if (!isEmailConfigured()) {
    return {
      ok: false,
      status: 503,
      error:
        "Email service not configured. Set RESEND_API_KEY in your environment.",
    };
  }
  if (!recipientEmail || !invoiceHtml) {
    return {
      ok: false,
      status: 400,
      error: "Recipient email and invoice content are required.",
    };
  }
  if (!isValidEmail(recipientEmail)) {
    return { ok: false, status: 400, error: "Invalid email address." };
  }

  const resend = new Resend(process.env.RESEND_API_KEY);
  const fromAddress = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";

  const attachments = pdfBase64
    ? [{ filename: `Invoice_${invoiceNumber || "invoice"}.pdf`, content: pdfBase64 }]
    : [];

  const { data, error } = await resend.emails.send({
    from: fromAddress,
    to: recipientEmail,
    // A mistyped address would make the whole send fail, so leave it out
    replyTo: replyTo && isValidEmail(replyTo) ? replyTo : undefined,
    subject: subject || `Invoice ${invoiceNumber || ""}`.trim(),
    html: emailPage({
      preview: escapeHtml(message || `Invoice ${invoiceNumber || ""}`.trim()),
      content: `
        ${message ? `<p style="margin:0 0 32px;font-size:16px;line-height:1.6;color:${INK};word-break:break-word;">${escapeHtml(message).replace(/\n/g, "<br/>")}</p>` : ""}
        ${invoiceHtml}
        <p style="margin:36px 0 0;font-size:13px;line-height:1.5;color:${MUTED};">Sent with <a href="https://www.invoicer.cv/" style="color:${MUTED};text-decoration:underline;">Invoicer</a></p>`,
    }),
    attachments,
  });

  if (error) {
    return { ok: false, status: 500, error: error.message || "Failed to send email." };
  }
  return { ok: true, id: data?.id };
}

/** The email for a 6-digit code: the code in the panel, the rest below it. */
function codeEmailHtml({
  code,
  title,
  lead,
  note,
}: {
  code: string;
  title: string;
  lead: string;
  note: string;
}): string {
  return emailPage({
    preview: note,
    darkMode: true,
    content: `
      ${emailPanel(`
        ${EMAIL_LOGO}
        <div class="code" style="margin-top:56px;font-size:52px;line-height:1;font-weight:600;letter-spacing:8px;white-space:nowrap;font-variant-numeric:tabular-nums;">${code}</div>`)}
      <h1 class="ink" style="margin:28px 0 0;font-size:22px;line-height:1.3;font-weight:600;color:${INK};">${title}</h1>
      <p class="ink" style="margin:6px 0 0;font-size:16px;line-height:1.5;color:${INK};">${lead}</p>
      <p class="muted" style="margin:16px 0 0;font-size:14px;line-height:1.55;color:${MUTED};">${note}</p>`,
  });
}

/** Emails the 6-digit code that confirms a new account's address. */
export async function sendVerificationEmail(
  to: string,
  code: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isEmailConfigured()) {
    return { ok: false, error: "Email service not configured." };
  }
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
    to,
    subject: `${code} is your Invoicer code`,
    text: `Your Invoicer confirmation code is ${code}. It works for 15 minutes.\n\nIf you did not try to create an Invoicer account, you can ignore this email.`,
    html: codeEmailHtml({
      code,
      title: "Confirm your email",
      lead: "Enter this code to finish creating your account.",
      note: "It works for 15 minutes. If you did not try to create an Invoicer account, you can ignore this email.",
    }),
  });
  if (error) return { ok: false, error: error.message || "Failed to send." };
  return { ok: true };
}

/** Emails the 6-digit code that lets someone set a new password. */
export async function sendPasswordResetEmail(
  to: string,
  code: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isEmailConfigured()) {
    return { ok: false, error: "Email service not configured." };
  }
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
    to,
    subject: `${code} is your Invoicer password code`,
    text: `Your code to set a new Invoicer password is ${code}. It works for 15 minutes.\n\nNever share this code. If you did not ask for it, you can ignore this email and your password stays the same.`,
    html: codeEmailHtml({
      code,
      title: "Set a new password",
      lead: "Enter this code to choose a new password.",
      note: "It works for 15 minutes. Never share this code. If you did not ask for it, you can ignore this email and your password stays the same.",
    }),
  });
  if (error) return { ok: false, error: error.message || "Failed to send." };
  return { ok: true };
}
