/**
 * How invoices are shown across the app: status, due hint, total and money.
 */

import { differenceInCalendarDays, parse } from "date-fns";
import type { Invoice } from "./types";
import { calculateInvoiceSummary, isOverdue } from "./invoice";
import { getCurrencySymbol } from "./currency-symbols";

/** The saved status, plus "overdue" for sent invoices past their due date. */
export type RowStatus = Invoice["status"] | "overdue";

export function invoiceTotal(inv: Invoice): number {
  return calculateInvoiceSummary(
    inv.items,
    inv.taxRate,
    inv.discountType,
    inv.discountValue,
  ).total;
}

/** Amount with its currency symbol; pence only when asked for and not zero. */
export function money(amount: number, currency: string, cents = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const digits = cents && Math.round(safe * 100) % 100 !== 0 ? 2 : 0;
  const sign = safe < 0 ? "-" : "";
  return `${sign}${getCurrencySymbol(currency)}${Math.abs(safe).toLocaleString(
    "en-GB",
    { minimumFractionDigits: digits, maximumFractionDigits: digits },
  )}`;
}

export function rowStatus(inv: Invoice): RowStatus {
  return inv.status === "sent" && isOverdue(inv.dueDate)
    ? "overdue"
    : inv.status;
}

export function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/** How far away the due date is, for invoices still waiting to be paid. */
export function dueHint(inv: Invoice, status: RowStatus): string | null {
  if (status === "paid" || status === "cancelled") return null;
  if (status === "draft") return "Not sent yet";
  const days = differenceInCalendarDays(
    parse(inv.dueDate.slice(0, 10), "yyyy-MM-dd", new Date()),
    new Date(),
  );
  if (days === 0) return "Due today";
  return days < 0
    ? `${plural(-days, "day")} overdue`
    : `In ${plural(days, "day")}`;
}
