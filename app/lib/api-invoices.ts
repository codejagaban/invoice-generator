/** Checks on an API invoice that need more than its own fields. */

import { NextResponse } from "next/server";
import { jsonError } from "./api-auth";
import { pgGetAccountById, pgGetTemplateById } from "./pg-storage";
import type { Invoice } from "./types";

/** Returns a 400 saying what is wrong with the invoice, or null. */
export async function refuseInvoice(
  userId: string,
  invoice: Partial<Invoice>,
): Promise<NextResponse | null> {
  const details: { field: string; message: string }[] = [];

  // Both are plain days, so they compare as text
  if (
    invoice.date &&
    invoice.dueDate &&
    invoice.dueDate.slice(0, 10) < invoice.date.slice(0, 10)
  ) {
    details.push({
      field: "dueDate",
      message: "The due date cannot be before the invoice date",
    });
  }
  if (
    invoice.discountType === "percentage" &&
    (invoice.discountValue ?? 0) > 100
  ) {
    details.push({
      field: "discountValue",
      message: "A percentage discount must be 100 or less",
    });
  }
  if (invoice.discountValue && !invoice.discountType) {
    details.push({
      field: "discountType",
      message: 'Say if the discount is a "percentage" or "fixed"',
    });
  }
  if (
    invoice.accountId &&
    !(await pgGetAccountById(userId, invoice.accountId))
  ) {
    details.push({
      field: "accountId",
      message: "You have no bank account with this ID",
    });
  }
  if (
    invoice.templateId &&
    !(await pgGetTemplateById(userId, invoice.templateId))
  ) {
    details.push({
      field: "templateId",
      message: "You have no template with this ID",
    });
  }
  return details.length ? jsonError(400, "Validation failed.", details) : null;
}
