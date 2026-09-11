/**
 * /api/v1/metrics
 *   GET — dashboard-style metrics for the authenticated user.
 *
 * Monetary sums are grouped by currency (amountByCurrency maps) rather than
 * converted to one currency, so figures stay exact without a live FX lookup.
 * Counts are currency-agnostic.
 */

import { NextResponse, type NextRequest } from "next/server";
import { authenticateRequest, jsonOk, jsonError } from "@/app/lib/api-auth";
import { pgGetInvoices, pgGetSettings } from "@/app/lib/pg-storage";
import { calculateInvoiceSummary, isOverdue } from "@/app/lib/invoice";
import type { Invoice } from "@/app/lib/types";

export const runtime = "nodejs";

function invoiceTotal(inv: Invoice): number {
  return calculateInvoiceSummary(
    inv.items,
    inv.taxRate || 0,
    inv.discountType,
    inv.discountValue,
  ).total;
}

type CurrencyMap = Record<string, number>;

function addAmount(map: CurrencyMap, currency: string, amount: number): void {
  map[currency] = Math.round(((map[currency] || 0) + amount) * 100) / 100;
}

function isSameMonth(dateStr: string, ref: Date): boolean {
  const d = new Date(dateStr);
  return d.getMonth() === ref.getMonth() && d.getFullYear() === ref.getFullYear();
}

export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const [invoices, settings] = await Promise.all([
      pgGetInvoices(auth.userId),
      pgGetSettings(auth.userId),
    ]);

    const now = new Date();
    const lastMonthRef = new Date(now.getFullYear(), now.getMonth() - 1, 1);

    const byStatus = { draft: 0, sent: 0, paid: 0, cancelled: 0 };
    const paidByCurrency: CurrencyMap = {};
    const outstandingByCurrency: CurrencyMap = {};
    const overdueByCurrency: CurrencyMap = {};
    const thisMonthByCurrency: CurrencyMap = {};
    const prevMonthByCurrency: CurrencyMap = {};

    let overdueCount = 0;
    let outstandingCount = 0;
    let thisMonthCount = 0;
    let prevMonthCount = 0;
    const customers = new Set<string>();

    for (const inv of invoices) {
      const total = invoiceTotal(inv);
      byStatus[inv.status] = (byStatus[inv.status] || 0) + 1;
      customers.add(inv.customer.email || inv.customer.name);

      const unpaid = inv.status !== "paid" && inv.status !== "cancelled";

      if (inv.status === "paid") addAmount(paidByCurrency, inv.currency, total);
      if (unpaid) {
        outstandingCount++;
        addAmount(outstandingByCurrency, inv.currency, total);
        if (isOverdue(inv.dueDate)) {
          overdueCount++;
          addAmount(overdueByCurrency, inv.currency, total);
        }
      }

      if (isSameMonth(inv.date, now)) {
        thisMonthCount++;
        addAmount(thisMonthByCurrency, inv.currency, total);
      } else if (isSameMonth(inv.date, lastMonthRef)) {
        prevMonthCount++;
        addAmount(prevMonthByCurrency, inv.currency, total);
      }
    }

    return jsonOk({
      defaultCurrency: settings.defaultCurrency,
      totals: {
        invoices: invoices.length,
        customers: customers.size,
      },
      byStatus,
      collected: { count: byStatus.paid, amountByCurrency: paidByCurrency },
      outstanding: {
        count: outstandingCount,
        amountByCurrency: outstandingByCurrency,
      },
      overdue: { count: overdueCount, amountByCurrency: overdueByCurrency },
      thisMonth: {
        count: thisMonthCount,
        revenueByCurrency: thisMonthByCurrency,
      },
      previousMonth: {
        count: prevMonthCount,
        revenueByCurrency: prevMonthByCurrency,
      },
    });
  } catch (err) {
    console.error("[v1/metrics GET]", err);
    return jsonError(500, "Failed to compute metrics.");
  }
}
