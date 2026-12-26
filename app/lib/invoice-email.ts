/** The invoice as it appears inside an email. */

import { FILL, INK, MUTED, RULE, emailPanel } from "./email-layout";
import { escapeAll } from "./escape-html";
import { formatCurrency, formatDate } from "./invoice";
import type {
  AccountDetails,
  CompanyDetails,
  Invoice,
  InvoiceItem,
} from "./types";

const TABLE = `role="presentation" width="100%" cellpadding="0" cellspacing="0"`;
const WRAP = "word-break:break-word;overflow-wrap:anywhere;";

/** Mail apps only show hosted pictures; one saved inside the invoice breaks. */
function picture(url: string | undefined, name: string): string {
  if (!url?.startsWith("https://")) return "";
  return `<img src="${url}" alt="${name}" height="40" style="display:block;border:0;height:40px;width:auto;max-width:160px;margin-bottom:12px;" />`;
}

function party(
  label: string,
  who: {
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  },
): string {
  const region = [who.state, who.zipCode].filter(Boolean).join(" ");
  const lines = [
    who.email,
    who.phone,
    who.address,
    [who.city, region].filter(Boolean).join(", "),
    who.country,
  ].filter(Boolean);
  return `
    <td class="half" width="50%" style="width:50%;vertical-align:top;padding:0 16px 0 0;font-size:14px;line-height:1.55;color:${MUTED};${WRAP}">
      ${label}
      <div style="font-weight:600;color:${INK};">${who.name}</div>
      ${lines.map((line) => `<div>${line}</div>`).join("")}
    </td>`;
}

function itemRow(item: InvoiceItem, currency: string): string {
  const rate = formatCurrency(item.rate, currency);
  const detail =
    item.type === "hours"
      ? `${item.quantity} ${item.quantity === 1 ? "hour" : "hours"} at ${rate} an hour`
      : item.quantity === 1
        ? "Quantity 1"
        : `Quantity ${item.quantity} at ${rate} each`;
  return `
    <tr>
      <td style="padding:14px 16px 14px 0;border-bottom:1px solid ${RULE};vertical-align:top;${WRAP}">
        <div style="font-size:15px;line-height:1.45;font-weight:500;">${item.description}</div>
        <div style="font-size:14px;line-height:1.5;color:${MUTED};">${detail}</div>
      </td>
      <td align="right" style="padding:14px 0;border-bottom:1px solid ${RULE};vertical-align:top;white-space:nowrap;font-size:15px;line-height:1.45;font-variant-numeric:tabular-nums;">${formatCurrency(item.quantity * item.rate, currency)}</td>
    </tr>`;
}

function totalRow(label: string, value: string, strong = false): string {
  const style = strong
    ? `padding:10px 0 0;font-size:17px;font-weight:600;color:${INK};`
    : `padding:4px 0;font-size:14px;color:${MUTED};`;
  return `
    <tr>
      <td style="${style}">${label}</td>
      <td align="right" style="${style}white-space:nowrap;font-variant-numeric:tabular-nums;">${value}</td>
    </tr>`;
}

export function generateInvoiceEmailHTML(
  rawInvoice: Invoice,
  rawCompany?: CompanyDetails,
  rawAccount?: AccountDetails,
): string {
  // Names, notes and the rest are typed by people: escape them all up front
  const invoice = escapeAll(rawInvoice);
  const company = escapeAll(rawCompany);
  const account = escapeAll(rawAccount);
  const { currency } = invoice;

  // The same sums as the attached PDF, so the two always agree
  const subtotal = invoice.items.reduce(
    (sum, item) => sum + item.quantity * item.rate,
    0,
  );
  let discount = 0;
  if (invoice.discountValue && invoice.discountValue > 0) {
    discount =
      invoice.discountType === "percentage"
        ? (subtotal * invoice.discountValue) / 100
        : Math.min(invoice.discountValue, subtotal);
  }
  const tax = ((subtotal - discount) * (invoice.taxRate || 0)) / 100;
  const total = formatCurrency(subtotal - discount + tax, currency);

  const open = invoice.status === "draft" || invoice.status === "sent";
  const heading = open
    ? "Amount due"
    : invoice.status === "paid"
      ? "Paid"
      : "Cancelled";
  const totalSize = total.length > 18 ? 24 : total.length > 13 ? 32 : 44;

  const payment = account
    ? ([
        ["Account holder", account.accountHolderName],
        ["Bank", account.bankName],
        ["Account number", account.accountNumber],
        ["Sort code", account.sortCode],
        ["Routing number", account.routingNumber],
        ["IBAN", account.iban],
        ["SWIFT / BIC", account.swiftBic],
        ["Reference", account.paymentReference || invoice.invoiceNumber],
      ].filter(([, value]) => value) as [string, string][])
    : [];

  return `
    <table ${TABLE} style="margin-bottom:20px;">
      <tr>
        <td style="vertical-align:bottom;padding-right:16px;font-size:18px;line-height:1.35;font-weight:600;${WRAP}">
          ${company ? `${picture(company.logo, company.name)}${company.name}` : "Invoice"}
        </td>
        <td align="right" style="vertical-align:bottom;font-size:14px;line-height:1.55;color:${MUTED};${WRAP}">${invoice.invoiceNumber}<br/>Issued ${formatDate(invoice.date)}</td>
      </tr>
    </table>
    ${emailPanel(`
      <div style="font-size:15px;line-height:1.4;color:#c9c9ce;">${heading}</div>
      <div style="margin-top:6px;font-size:${totalSize}px;line-height:1.15;font-weight:600;letter-spacing:-0.5px;font-variant-numeric:tabular-nums;${WRAP}">${total}</div>
      ${open ? `<div style="margin-top:20px;font-size:15px;line-height:1.5;">Due ${formatDate(invoice.dueDate)}</div>` : ""}`)}
    <table ${TABLE} style="margin-top:28px;">
      <tr>
        ${party("Billed to", invoice.customer)}
        ${company ? party("From", company) : ""}
      </tr>
    </table>
    <table ${TABLE} style="margin-top:16px;">
      ${invoice.items.map((item) => itemRow(item, currency)).join("")}
    </table>
    <table ${TABLE} style="margin-top:12px;">
      ${discount > 0 || tax > 0 ? totalRow("Subtotal", formatCurrency(subtotal, currency)) : ""}
      ${discount > 0 ? totalRow(`Discount${invoice.discountType === "percentage" ? ` (${invoice.discountValue}%)` : ""}`, `-${formatCurrency(discount, currency)}`) : ""}
      ${tax > 0 ? totalRow(`Tax (${invoice.taxRate}%)`, formatCurrency(tax, currency)) : ""}
      ${totalRow("Total", total, true)}
    </table>
    ${
      payment.length && open
        ? `
    <table ${TABLE} style="margin-top:32px;border-collapse:separate;">
      <tr>
        <td class="panel" bgcolor="${FILL}" style="background:${FILL};border-radius:20px;padding:24px 28px;">
          <div style="margin-bottom:10px;font-size:17px;line-height:1.4;font-weight:600;">How to pay</div>
          <table ${TABLE}>
            ${payment
              .map(
                ([label, value]) => `
            <tr>
              <td style="padding:5px 16px 5px 0;width:120px;vertical-align:top;font-size:14px;line-height:1.5;color:${MUTED};">${label}</td>
              <td style="padding:5px 0;vertical-align:top;font-size:14px;line-height:1.5;font-weight:500;${WRAP}">${value}</td>
            </tr>`,
              )
              .join("")}
          </table>
        </td>
      </tr>
    </table>`
        : ""
    }
    ${
      invoice.notes
        ? `<div style="margin-top:28px;font-size:14px;line-height:1.6;color:${MUTED};${WRAP}"><div style="font-weight:600;color:${INK};">Notes</div>${invoice.notes.replace(/\n/g, "<br/>")}</div>`
        : ""
    }`;
}
