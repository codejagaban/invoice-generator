/**
 * Zod schemas for the /api/v1 API.
 *
 * These validate untrusted agent input. They intentionally accept only the
 * meaningful fields — server-owned fields (id, createdAt, updatedAt, and
 * per-item ids) are filled in by the route handlers, not the client.
 */

import { z } from "zod";
import { NextResponse } from "next/server";
import { jsonError } from "./api-auth";

const optionalString = z.string().optional();

export const customerInput = z.object({
  name: z.string().min(1, "Customer name is required"),
  email: z.email("A valid customer email is required"),
  address: z.string().default(""),
  city: z.string().default(""),
  state: z.string().default(""),
  zipCode: z.string().default(""),
  country: z.string().default(""),
  logo: optionalString,
});

export const companyInput = z.object({
  name: z.string().min(1, "Company name is required"),
  email: z.email("A valid company email is required"),
  phone: optionalString,
  address: z.string().default(""),
  city: z.string().default(""),
  state: z.string().default(""),
  zipCode: z.string().default(""),
  country: z.string().default(""),
  website: optionalString,
  taxId: optionalString,
  logo: optionalString,
  isDefault: z.boolean().default(false),
});

export const companyUpdateInput = companyInput.partial();

export const invoiceItemInput = z.object({
  description: z.string().min(1, "Item description is required"),
  quantity: z.number().nonnegative("Quantity must be >= 0"),
  rate: z.number("Rate is required"),
  type: z.enum(["item", "hours"]).optional(),
  discount: z.number().optional(),
  taxRate: z.number().optional(),
});

const invoiceStatus = z.enum(["draft", "sent", "paid", "cancelled"]);

export const invoiceCreateInput = z.object({
  invoiceNumber: optionalString,
  date: optionalString,
  dueDate: optionalString,
  status: invoiceStatus.optional(),
  customer: customerInput,
  company: companyInput.partial().optional(),
  items: z.array(invoiceItemInput).min(1, "At least one line item is required"),
  notes: optionalString,
  taxRate: z.number().optional(),
  discountType: z.enum(["percentage", "fixed"]).optional(),
  discountValue: z.number().optional(),
  currency: optionalString,
  templateId: optionalString,
  accountId: optionalString,
});

export const invoiceUpdateInput = z.object({
  invoiceNumber: optionalString,
  date: optionalString,
  dueDate: optionalString,
  status: invoiceStatus.optional(),
  customer: customerInput.optional(),
  company: companyInput.partial().optional(),
  items: z.array(invoiceItemInput).min(1).optional(),
  notes: optionalString,
  taxRate: z.number().nullable().optional(),
  discountType: z.enum(["percentage", "fixed"]).optional(),
  discountValue: z.number().nullable().optional(),
  currency: optionalString,
  templateId: optionalString,
  accountId: optionalString,
});

export const customerUpdateInput = customerInput.partial();

export const sendEmailInput = z.object({
  recipientEmail: z.email("A valid recipient email is required").optional(),
  subject: optionalString,
  message: optionalString,
});

/**
 * Parse a request body against a schema. Returns the typed value, or a 400
 * NextResponse whose `details` lists the field-level issues.
 */
export async function parseBody<T extends z.ZodType>(
  req: Request,
  schema: T,
): Promise<z.infer<T> | NextResponse> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError(400, "Request body must be valid JSON.");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({
      field: i.path.join(".") || "(root)",
      message: i.message,
    }));
    return jsonError(400, "Validation failed.", details);
  }
  return result.data;
}
