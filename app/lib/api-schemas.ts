/**
 * Zod schemas for the /api/v1 API.
 *
 * These validate untrusted agent input. They intentionally accept only the
 * meaningful fields: server-owned fields (id, createdAt, updatedAt, and
 * per-item ids) are filled in by the route handlers, not the client.
 *
 * The descriptions are shown to people: the API guide and the OpenAPI file are
 * both written from these schemas, so neither can fall out of step with them.
 */

import { z } from "zod";
import { NextResponse } from "next/server";
import { jsonError } from "./api-auth";

const text = (max: number) =>
  z.string().max(max, `Must be ${max} characters or fewer`);

const CURRENCIES = new Set(Intl.supportedValuesOf("currency"));

const currency = z
  .string()
  .transform((code) => code.trim().toUpperCase())
  .refine(
    (code) => CURRENCIES.has(code),
    "Use a three-letter currency code, such as GBP or USD",
  );

const day = z
  .string()
  // A full timestamp counts as its day
  .transform((value) => value.replace(/T.*$/, ""))
  .pipe(z.iso.date("Use a real date written as YYYY-MM-DD"));

const percent = (what: string) =>
  z
    .number()
    .min(0, `${what} must be 0 or more`)
    .max(100, `${what} must be 100 or less`);

const postalAddress = {
  address: text(300).optional().describe("Street address"),
  city: text(120).optional().describe("City"),
  state: text(120).optional().describe("State, county or region"),
  zipCode: text(40).optional().describe("Postcode or ZIP code"),
  country: text(120).optional().describe("Country"),
};

// Nothing here has a default. An update takes these same fields, and a default
// would fill in, and so wipe, every field the caller left out.
export const customerInput = z.object({
  name: text(200)
    .min(1, "Customer name is required")
    .describe("Who you are billing"),
  email: z
    .email("A valid customer email is required")
    .describe("Where invoices are sent"),
  ...postalAddress,
  logo: z
    .string()
    .optional()
    .describe("Link to a logo, or the image as a data: URL"),
});

export const customerUpdateInput = customerInput.partial();

export const companyInput = z.object({
  name: text(200)
    .min(1, "Company name is required")
    .describe("Your business name"),
  email: z
    .email("A valid company email is required")
    .describe("Replies to your invoices go here"),
  phone: text(60).optional().describe("Phone number"),
  ...postalAddress,
  website: text(300).optional().describe("Website"),
  taxId: text(80).optional().describe("Tax or VAT number"),
  logo: z
    .string()
    .optional()
    .describe("Link to a logo, or the image as a data: URL"),
  isDefault: z
    .boolean()
    .optional()
    .describe("Use this company on invoices that do not name one"),
});

export const companyUpdateInput = companyInput.partial();

export const invoiceItemInput = z.object({
  description: text(1000)
    .min(1, "Item description is required")
    .describe("What the line is for"),
  quantity: z
    .number()
    .nonnegative("Quantity must be 0 or more")
    .describe("How many, or how many hours"),
  rate: z.number("Rate is required").describe("Price for one"),
  type: z
    .enum(["item", "hours"])
    .optional()
    .describe('"hours" shows the line as time. "item" if left out'),
  discount: percent("Discount")
    .optional()
    .describe("Percentage off this line"),
  taxRate: percent("Tax rate")
    .optional()
    .describe("Tax percentage for this line, in place of the invoice's"),
});

const invoiceStatus = z.enum(["draft", "sent", "paid", "cancelled"]);

const invoiceFields = {
  invoiceNumber: text(80)
    .min(1, "Invoice number cannot be empty")
    .optional()
    .describe("Made for you if left out"),
  date: day.optional().describe("Issue date, as YYYY-MM-DD. Today if left out"),
  dueDate: day
    .optional()
    .describe("Due date, as YYYY-MM-DD. 30 days after the date if left out"),
  status: invoiceStatus
    .optional()
    .describe('"draft" if left out. Sending a draft makes it "sent"'),
  notes: text(5000).optional().describe("Shown at the bottom of the invoice"),
  taxRate: percent("Tax rate")
    .nullable()
    .optional()
    .describe("Tax percentage for the whole invoice"),
  discountType: z
    .enum(["percentage", "fixed"])
    .optional()
    .describe("How to read discountValue"),
  discountValue: z
    .number()
    .min(0, "Discount must be 0 or more")
    .nullable()
    .optional()
    .describe("Percentage or amount off the whole invoice"),
  currency: currency
    .optional()
    .describe("Three-letter code, such as GBP. Your default if left out"),
  templateId: z
    .string()
    .optional()
    .describe("The template this came from. It does not fill anything in"),
  accountId: z
    .string()
    .optional()
    .describe("Bank account to show. Your default if left out"),
};

const items = z
  .array(invoiceItemInput)
  .min(1, "At least one line item is required")
  .max(500, "An invoice can have up to 500 lines");

export const invoiceCreateInput = z.object({
  customer: customerInput.describe("Who you are billing"),
  items: items.describe("The lines on the invoice"),
  company: companyInput
    .partial()
    .optional()
    .describe("Who it is from. Your default company if left out"),
  ...invoiceFields,
});

export const invoiceUpdateInput = z.object({
  customer: customerUpdateInput.optional().describe("Customer details"),
  items: items.optional().describe("Replaces every line on the invoice"),
  company: companyUpdateInput.optional().describe("Company details"),
  ...invoiceFields,
});

export const sendEmailInput = z.object({
  recipientEmail: z
    .email("A valid recipient email is required")
    .optional()
    .describe("The customer's email if left out"),
  subject: text(200).optional().describe('"Invoice" and its number if left out'),
  message: text(5000).optional().describe("A note above the invoice"),
});

/** What an address can ask of the invoice list: everything arrives as text. */
export const invoiceListQuery = z.object({
  status: invoiceStatus.optional().describe("Only invoices with this status"),
  from: day.optional().describe("Issued on or after this date"),
  to: day.optional().describe("Issued on or before this date"),
  customerEmail: z.string().optional().describe("Only this customer's invoices"),
  limit: z.coerce
    .number("Must be a number")
    .int("Must be a whole number")
    .min(1, "Must be 1 or more")
    .max(100, "Must be 100 or less")
    .optional()
    .describe("How many to return, up to 100. All of them if left out"),
  page: z.coerce
    .number("Must be a number")
    .int("Must be a whole number")
    .min(1, "Must be 1 or more")
    .optional()
    .describe("Which batch to return, starting at 1. Needs limit"),
});

function validationError(error: z.ZodError): NextResponse {
  return jsonError(
    400,
    "Validation failed.",
    error.issues.map((issue) => ({
      field: issue.path.join(".") || "(root)",
      message: issue.message,
    })),
  );
}

/** Check the part of an address after the question mark, or answer 400. */
export function parseQuery<T extends z.ZodType>(
  req: Request,
  schema: T,
): z.infer<T> | NextResponse {
  const result = schema.safeParse(
    Object.fromEntries(new URL(req.url).searchParams),
  );
  return result.success ? result.data : validationError(result.error);
}

/**
 * Parse a request body against a schema. Returns the typed value, or a 400
 * NextResponse whose `details` lists the field-level issues. With
 * `optional`, no body at all counts as an empty one.
 */
export async function parseBody<T extends z.ZodType>(
  req: Request,
  schema: T,
  { optional = false } = {},
): Promise<z.infer<T> | NextResponse> {
  let raw: unknown;
  try {
    const body = await req.text();
    raw = optional && !body.trim() ? {} : JSON.parse(body);
  } catch {
    return jsonError(400, "Request body must be valid JSON.");
  }
  const result = schema.safeParse(raw);
  return result.success ? result.data : validationError(result.error);
}
