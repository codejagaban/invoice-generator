/**
 * Server-side PDF generation.
 *
 * Node counterpart to the browser renderer in pdf.ts. Same layout and styles,
 * but renders with @react-pdf/renderer's renderToBuffer (no Blob/canvas/atob),
 * so it runs inside an API route. Fonts are registered from the filesystem, and
 * logos are only used when they are data:/http(s) URLs (no canvas fallback).
 */

import path from "path";
import fs from "fs";
import React from "react";
import {
  Document,
  Page,
  View,
  Text,
  Image,
  StyleSheet,
  Font,
  renderToBuffer,
} from "@react-pdf/renderer";
import type { Invoice, CompanyDetails, AccountDetails } from "./types";
import { formatCurrency, formatDate } from "./invoice";

let fontsRegistered = false;
function ensureFonts() {
  if (fontsRegistered) return;
  const dir = path.join(process.cwd(), "public", "fonts");
  const regular = path.join(dir, "Inter-Regular.ttf");
  const bold = path.join(dir, "Inter-Bold.ttf");
  if (fs.existsSync(regular) && fs.existsSync(bold)) {
    Font.register({
      family: "Inter",
      fonts: [
        { src: regular, fontWeight: 400 },
        { src: bold, fontWeight: 700 },
      ],
    });
    fontsRegistered = true;
  }
}

/**
 * Logos are inline images or files in our own Blob store. The server fetches
 * the URL, so any other address is ignored.
 */
function usableLogo(logo?: string): string | undefined {
  if (!logo) return undefined;
  if (logo.startsWith("data:image/")) return logo;
  try {
    const url = new URL(logo);
    return url.protocol === "https:" &&
      url.hostname.endsWith(".public.blob.vercel-storage.com")
      ? logo
      : undefined;
  } catch {
    return undefined;
  }
}

const styles = StyleSheet.create({
  page: {
    fontFamily: "Inter",
    fontSize: 10,
    color: "#000",
    padding: 40,
    display: "flex",
    flexDirection: "column",
    height: "100%",
  },
  content: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#ddd",
  },
  headerLeft: { flex: 1 },
  headerRight: { flex: 1, alignItems: "flex-end", justifyContent: "flex-end" },
  title: { fontSize: 28, fontWeight: 700, marginBottom: 8 },
  invoiceNumber: { fontSize: 11, color: "#666", marginBottom: 8 },
  label: {
    fontSize: 8,
    fontWeight: 700,
    color: "#666",
    textTransform: "uppercase",
    marginBottom: 2,
  },
  value: { fontSize: 11, marginBottom: 6 },
  companyName: { fontSize: 16, fontWeight: 700, marginBottom: 6 },
  companyDetail: { fontSize: 9, color: "#666", lineHeight: 1.5 },
  companyLogo: { width: 48, height: 48, objectFit: "contain", marginBottom: 6 },
  sectionTitle: {
    fontSize: 9,
    fontWeight: 700,
    color: "#333",
    textTransform: "uppercase",
    marginBottom: 6,
  },
  customerName: {
    fontSize: 11,
    fontWeight: 700,
    color: "#333",
    marginBottom: 4,
  },
  customerDetail: { fontSize: 10, marginBottom: 2 },
  customerLogo: { width: 36, height: 36, objectFit: "contain", marginBottom: 6 },
  billToSection: { marginBottom: 20 },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f7f7f7",
    borderBottomWidth: 1,
    borderBottomColor: "#646464",
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  colDesc: { flex: 3 },
  colQty: { flex: 1, textAlign: "right" },
  colRate: { flex: 1.2, textAlign: "right" },
  colAmt: { flex: 1.2, textAlign: "right" },
  tableHeaderText: { fontSize: 9, fontWeight: 700 },
  tableCellText: { fontSize: 10 },
  hoursTag: { fontSize: 8, color: "#6b7280" },
  totalsSection: { marginTop: 12, alignItems: "flex-end" },
  totalsRow: {
    flexDirection: "row",
    width: 200,
    justifyContent: "space-between",
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  totalsFinalRow: {
    flexDirection: "row",
    width: 200,
    justifyContent: "space-between",
    marginTop: 20,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#646464",
  },
  totalsLabel: { fontSize: 11, fontWeight: 700 },
  totalsValue: { fontSize: 11 },
  totalsFinalLabel: { fontSize: 14, fontWeight: 700 },
  totalsFinalValue: { fontSize: 14, fontWeight: 700 },
  notesSection: {
    marginTop: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#ddd",
  },
  notesTitle: { fontSize: 11, fontWeight: 700, color: "#333", marginBottom: 4 },
  notesText: { fontSize: 10, color: "#666", lineHeight: 1.6 },
  paymentSection: {
    marginTop: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#ddd",
  },
  paymentGrid: { flexDirection: "row", flexWrap: "wrap" },
  paymentItem: { width: "50%", marginBottom: 8 },
  paymentLabel: { fontSize: 9, color: "#666", marginBottom: 1 },
  paymentValue: { fontSize: 9 },
  footer: {
    marginTop: 24,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#ddd",
    alignItems: "center",
  },
  footerText: { fontSize: 10, color: "#999" },
});

const h = React.createElement;

function cityLine(city?: string, state?: string, zip?: string): string {
  const stateZip = [state, zip].filter(Boolean).join(" ");
  return [city, stateZip].filter(Boolean).join(", ");
}

function buildDocument(
  invoice: Invoice,
  company?: CompanyDetails,
  account?: AccountDetails,
) {
  const subtotal = invoice.items.reduce(
    (sum, item) => sum + item.quantity * item.rate,
    0,
  );
  let discountAmount = 0;
  if (invoice.discountValue && invoice.discountValue > 0) {
    discountAmount =
      invoice.discountType === "percentage"
        ? (subtotal * invoice.discountValue) / 100
        : Math.min(invoice.discountValue, subtotal);
  }
  const afterDiscount = subtotal - discountAmount;
  const tax = (afterDiscount * (invoice.taxRate || 0)) / 100;
  const total = afterDiscount + tax;

  const companyLogo = usableLogo(company?.logo);
  const customerLogo = usableLogo(invoice.customer.logo);

  return h(
    Document,
    null,
    h(
      Page,
      { size: "A4", style: styles.page },
      h(
        View,
        { style: styles.content },
        // Header
        h(
          View,
          { style: styles.header },
          h(
            View,
            { style: styles.headerLeft },
            h(Text, { style: styles.title }, "INVOICE"),
            h(
              Text,
              { style: styles.invoiceNumber },
              `Invoice #${invoice.invoiceNumber}`,
            ),
            h(Text, { style: styles.label }, "INVOICE DATE"),
            h(Text, { style: styles.value }, formatDate(invoice.date)),
            h(Text, { style: styles.label }, "DUE DATE"),
            h(Text, { style: styles.value }, formatDate(invoice.dueDate)),
          ),
          company
            ? h(
                View,
                { style: styles.headerRight },
                companyLogo
                  ? h(Image, {
                      source: companyLogo,
                      style: styles.companyLogo,
                    })
                  : null,
                h(Text, { style: styles.companyName }, company.name),
                ...[
                  company.email,
                  company.phone,
                  company.address,
                  cityLine(company.city, company.state, company.zipCode),
                  company.country,
                  company.taxId ? `Tax ID: ${company.taxId}` : "",
                ]
                  .filter(Boolean)
                  .map((line, i) =>
                    h(Text, { key: i, style: styles.companyDetail }, line),
                  ),
              )
            : null,
        ),
        // Bill To
        h(
          View,
          { style: styles.billToSection },
          h(Text, { style: styles.sectionTitle }, "BILL TO:"),
          customerLogo
            ? h(Image, { source: customerLogo, style: styles.customerLogo })
            : null,
          h(Text, { style: styles.customerName }, invoice.customer.name),
          ...[
            invoice.customer.email,
            invoice.customer.address,
            cityLine(
              invoice.customer.city,
              invoice.customer.state,
              invoice.customer.zipCode,
            ),
            invoice.customer.country,
          ]
            .filter(Boolean)
            .map((line, i) =>
              h(Text, { key: i, style: styles.customerDetail }, line),
            ),
        ),
        // Table header
        h(
          View,
          { style: styles.tableHeader },
          h(
            Text,
            { style: { ...styles.tableHeaderText, ...styles.colDesc } },
            "Description",
          ),
          h(
            Text,
            { style: { ...styles.tableHeaderText, ...styles.colQty } },
            "Quantity",
          ),
          h(
            Text,
            { style: { ...styles.tableHeaderText, ...styles.colRate } },
            "Rate",
          ),
          h(
            Text,
            { style: { ...styles.tableHeaderText, ...styles.colAmt } },
            "Amount",
          ),
        ),
        // Rows
        ...invoice.items.map((item, i) =>
          h(
            View,
            { key: i, style: styles.tableRow },
            h(
              View,
              { style: styles.colDesc },
              h(
                Text,
                { style: styles.tableCellText },
                item.description,
                item.type === "hours"
                  ? h(Text, { style: styles.hoursTag }, " (hours)")
                  : null,
              ),
            ),
            h(
              Text,
              { style: { ...styles.tableCellText, ...styles.colQty } },
              item.type === "hours"
                ? `${item.quantity} hrs`
                : String(item.quantity),
            ),
            h(
              Text,
              { style: { ...styles.tableCellText, ...styles.colRate } },
              `${formatCurrency(item.rate, invoice.currency)}${item.type === "hours" ? "/hr" : ""}`,
            ),
            h(
              Text,
              { style: { ...styles.tableCellText, ...styles.colAmt } },
              formatCurrency(item.quantity * item.rate, invoice.currency),
            ),
          ),
        ),
        // Totals
        h(
          View,
          { style: styles.totalsSection },
          h(
            View,
            { style: styles.totalsRow },
            h(Text, { style: styles.totalsLabel }, "Subtotal:"),
            h(
              Text,
              { style: styles.totalsValue },
              formatCurrency(subtotal, invoice.currency),
            ),
          ),
          discountAmount > 0
            ? h(
                View,
                { style: styles.totalsRow },
                h(
                  Text,
                  { style: styles.totalsLabel },
                  `Discount${invoice.discountType === "percentage" ? ` (${invoice.discountValue}%)` : ""}:`,
                ),
                h(
                  Text,
                  { style: { ...styles.totalsValue, color: "#dc2626" } },
                  `-${formatCurrency(discountAmount, invoice.currency)}`,
                ),
              )
            : null,
          invoice.taxRate
            ? h(
                View,
                { style: styles.totalsRow },
                h(
                  Text,
                  { style: styles.totalsLabel },
                  `Tax (${invoice.taxRate}%):`,
                ),
                h(
                  Text,
                  { style: styles.totalsValue },
                  formatCurrency(tax, invoice.currency),
                ),
              )
            : null,
          h(
            View,
            { style: styles.totalsFinalRow },
            h(Text, { style: styles.totalsFinalLabel }, "Total:"),
            h(
              Text,
              { style: styles.totalsFinalValue },
              formatCurrency(total, invoice.currency),
            ),
          ),
        ),
        // Notes
        invoice.notes
          ? h(
              View,
              { style: styles.notesSection },
              h(Text, { style: styles.notesTitle }, "Notes"),
              h(Text, { style: styles.notesText }, invoice.notes),
            )
          : null,
        // Payment details
        account
          ? h(
              View,
              { style: styles.paymentSection },
              h(Text, { style: styles.sectionTitle }, "PAYMENT DETAILS"),
              h(
                View,
                { style: styles.paymentGrid },
                ...(
                  [
                    ["Account Holder", account.accountHolderName],
                    ["Bank Name", account.bankName],
                    ["Account Number", account.accountNumber],
                    account.sortCode ? ["Sort Code", account.sortCode] : null,
                    account.routingNumber
                      ? ["Routing Number", account.routingNumber]
                      : null,
                    account.iban ? ["IBAN", account.iban] : null,
                    account.swiftBic ? ["SWIFT / BIC", account.swiftBic] : null,
                  ] as (readonly [string, string] | null)[]
                )
                  .filter(
                    (pair): pair is readonly [string, string] => pair !== null,
                  )
                  .map(([label, value], i) =>
                    h(
                      View,
                      { key: i, style: styles.paymentItem },
                      h(Text, { style: styles.paymentLabel }, label),
                      h(Text, { style: styles.paymentValue }, value),
                    ),
                  ),
              ),
            )
          : null,
      ),
      // Footer
      h(
        View,
        { style: styles.footer },
        h(Text, { style: styles.footerText }, "Thank you for patronizing us!"),
      ),
    ),
  );
}

/** Render an invoice PDF to a base64 string (for email attachments). */
export async function generateInvoicePDFBase64Server(
  invoice: Invoice,
  company?: CompanyDetails,
  account?: AccountDetails,
): Promise<string> {
  ensureFonts();
  const buffer = await renderToBuffer(buildDocument(invoice, company, account));
  return buffer.toString("base64");
}
