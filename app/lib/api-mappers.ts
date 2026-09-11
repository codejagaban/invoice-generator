/**
 * Map validated /api/v1 input into the domain objects the pg-storage layer
 * expects. Fills server-owned fields (ids, timestamps, defaults) that agents
 * do not supply.
 */

import crypto from "crypto";
import type { z } from "zod";
import type {
  Customer,
  CompanyDetails,
  InvoiceItem,
  Invoice,
} from "./types";
import type {
  customerInput,
  companyInput,
  invoiceItemInput,
  invoiceCreateInput,
} from "./api-schemas";

export function todayISODate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysISODate(fromISODate: string, days: number): string {
  const d = new Date(fromISODate);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function buildCustomer(
  input: z.infer<typeof customerInput>,
): Customer {
  return {
    id: crypto.randomUUID(),
    name: input.name,
    email: input.email,
    address: input.address,
    city: input.city,
    state: input.state,
    zipCode: input.zipCode,
    country: input.country,
    logo: input.logo,
  };
}

/** Build an embedded company snapshot from partial input (name/email optional). */
export function buildCompanySnapshot(
  input: Partial<z.infer<typeof companyInput>>,
): CompanyDetails {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    name: input.name ?? "",
    email: input.email ?? "",
    phone: input.phone,
    address: input.address ?? "",
    city: input.city ?? "",
    state: input.state ?? "",
    zipCode: input.zipCode ?? "",
    country: input.country ?? "",
    website: input.website,
    taxId: input.taxId,
    logo: input.logo,
    isDefault: input.isDefault ?? false,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildItems(
  input: z.infer<typeof invoiceItemInput>[],
): InvoiceItem[] {
  return input.map((it) => ({
    id: crypto.randomUUID(),
    description: it.description,
    quantity: it.quantity,
    rate: it.rate,
    type: it.type ?? "item",
    discount: it.discount,
    taxRate: it.taxRate,
  }));
}

/** Build a full Invoice from create input. `currency` is the resolved default. */
export function buildInvoice(
  input: z.infer<typeof invoiceCreateInput>,
  currency: string,
): Invoice {
  const now = new Date().toISOString();
  const date = input.date || todayISODate();
  return {
    id: crypto.randomUUID(),
    invoiceNumber: input.invoiceNumber || generateInvoiceNumberSafe(),
    date,
    dueDate: input.dueDate || addDaysISODate(date, 30),
    status: input.status ?? "draft",
    customer: buildCustomer(input.customer),
    company: input.company ? buildCompanySnapshot(input.company) : undefined,
    items: buildItems(input.items),
    notes: input.notes,
    taxRate: input.taxRate,
    discountType: input.discountType,
    discountValue: input.discountValue,
    currency,
    templateId: input.templateId,
    accountId: input.accountId,
    createdAt: now,
    updatedAt: now,
  };
}

// Local copy to avoid importing the client-oriented invoice.ts helpers here.
function generateInvoiceNumberSafe(): string {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, "0");
  return `INV-${timestamp}${random}`;
}
