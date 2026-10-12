/**
 * Analytics Dashboard
 * Route: /dashboard
 */

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FilePlus2,
  TrendingUp,
  Clock,
  AlertTriangle,
  ArrowRight,
  CircleCheck,
  CircleDollarSign,
} from "lucide-react";
import Button from "@/app/components/shared/Button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/shared/Select";
import StatusBadge from "@/app/components/shared/StatusBadge";
import type { Invoice } from "@/app/lib/types";
import { getInvoices, getSettings, saveSettings } from "@/app/lib/storage";
import {
  formatDate,
  formatCurrency,
  isOverdue,
  isDueSoon,
} from "@/app/lib/invoice";
import { useDbReady } from "@/app/components/DbScopeProvider";
import { InvoiceListSkeleton } from "@/app/components/shared/Skeleton";

import { prefetchRates, convertWithRates } from "@/app/lib/currency";
import { getCurrencySymbol } from "@/app/lib/currency-symbols";

// ─── Helpers ────────────────────────────────────────────────────────────────

function getMonthLabel(monthsAgo: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - monthsAgo);
  return d.toLocaleString("en-GB", { month: "short" });
}

function getInvoiceAmount(inv: Invoice): number {
  const subtotal = inv.items.reduce((s, i) => s + i.quantity * i.rate, 0);
  let discount = 0;
  if (inv.discountValue && inv.discountValue > 0) {
    discount =
      inv.discountType === "percentage"
        ? Math.round(subtotal * inv.discountValue) / 100
        : Math.min(inv.discountValue, subtotal);
  }
  const afterDiscount = Math.round((subtotal - discount) * 100) / 100;
  const tax = Math.round(afterDiscount * (inv.taxRate || 0)) / 100;
  return Math.round((afterDiscount + tax) * 100) / 100;
}

function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 100 : null;
  return Math.round(((current - previous) / previous) * 100);
}

function isLastMonth(dateStr: string): boolean {
  const d = new Date(dateStr);
  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return (
    d.getMonth() === lastMonth.getMonth() &&
    d.getFullYear() === lastMonth.getFullYear()
  );
}

// ─── Line Chart Component ───────────────────────────────────────────────────

function formatYLabel(v: number): string {
  if (v >= 1000000) return `${(v / 1000000).toFixed(1)}M`;
  if (v >= 1000) return `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k`;
  return String(Math.round(v));
}

function formatCurrencyWithSymbol(amount: number, currency: string): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const totalCents = Math.round(safeAmount * 100);
  const sign = totalCents < 0 ? "-" : "";
  const absCents = Math.abs(totalCents);
  const whole = Math.floor(absCents / 100).toLocaleString("en-US");
  const cents = String(absCents % 100).padStart(2, "0");

  return `${sign}${getCurrencySymbol(currency)}${whole}.${cents}`;
}

function LineChart({
  data = [0],
  labels = [""],
  color = "#6366f1",
  formatValue,
}: {
  data?: number[];
  labels?: string[];
  color?: string;
  formatValue?: (v: number) => string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const width = 700;
  const height = 200;
  const padLeft = 10;
  const padRight = 10;
  const padTop = 25;
  const padBottom = 24;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;
  const max = Math.max(...data, 1);

  const points = data.map((v, i) => ({
    x: padLeft + (i / Math.max(data.length - 1, 1)) * chartW,
    y: padTop + chartH - (v / max) * chartH,
  }));

  // Smooth bezier path with clamped control points
  const clampY = (y: number) => Math.max(padTop, Math.min(padTop + chartH, y));
  let linePath = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(i + 2, points.length - 1)];
    const t = 0.3;
    const cp1y = clampY(p1.y + (p2.y - p0.y) * t);
    const cp2y = clampY(p2.y - (p3.y - p1.y) * t);
    linePath += ` C ${p1.x + (p2.x - p0.x) * t} ${cp1y}, ${p2.x - (p3.x - p1.x) * t} ${cp2y}, ${p2.x} ${p2.y}`;
  }

  const fillPath = `${linePath} L ${points[points.length - 1].x} ${padTop + chartH} L ${points[0].x} ${padTop + chartH} Z`;
  const fmtVal = formatValue || ((v: number) => formatYLabel(v));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-64"
      fill="none"
      onMouseLeave={() => setHoveredIdx(null)}
    >
      <defs>
        <linearGradient id="line-chart-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.2" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <clipPath id="chart-clip">
          <rect x={padLeft} y={padTop} width={chartW} height={chartH} />
        </clipPath>
      </defs>
      {/* Grid lines + Y labels */}
      {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
        const y = padTop + chartH * (1 - pct);
        return (
          <g key={pct}>
            <line
              x1={padLeft}
              y1={y}
              x2={width - padRight}
              y2={y}
              stroke="currentColor"
              strokeWidth="0.5"
              className="text-gray-200 dark:text-gray-800"
            />
            <text
              x={padLeft + 4}
              y={y - 4}
              className="text-[8px] fill-gray-400 dark:fill-gray-500"
              style={{ fontFamily: "system-ui" }}
            >
              {formatYLabel(max * pct)}
            </text>
          </g>
        );
      })}
      {/* Fill */}
      <path
        d={fillPath}
        fill="url(#line-chart-grad)"
        clipPath="url(#chart-clip)"
      />
      {/* Line */}
      <path
        d={linePath}
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        clipPath="url(#chart-clip)"
      />
      {/* Hover vertical line */}
      {hoveredIdx !== null && (
        <line
          x1={points[hoveredIdx].x}
          y1={padTop}
          x2={points[hoveredIdx].x}
          y2={padTop + chartH}
          stroke={color}
          strokeWidth="1"
          strokeDasharray="4 3"
          opacity="0.4"
        />
      )}
      {/* Dots, X labels, and hover targets */}
      {points.map((p, i) => (
        <g key={i}>
          {/* Invisible wider hit area */}
          <rect
            x={p.x - chartW / data.length / 2}
            y={padTop}
            width={chartW / data.length}
            height={chartH + padBottom}
            fill="transparent"
            onMouseEnter={() => setHoveredIdx(i)}
            style={{ cursor: "crosshair" }}
          />
          {/* Dot */}
          <circle
            cx={p.x}
            cy={p.y}
            r={hoveredIdx === i ? 5 : 3.5}
            fill={color}
            className="transition-all duration-150"
          />
          <circle
            cx={p.x}
            cy={p.y}
            r={hoveredIdx === i ? 2.5 : 1.5}
            fill="white"
            className="transition-all duration-150"
          />
          {/* Tooltip */}
          {hoveredIdx === i && (
            <g>
              <rect
                x={p.x - 40}
                y={p.y - 28}
                width={80}
                height={20}
                rx={6}
                fill={color}
              />
              <text
                x={p.x}
                y={p.y - 15}
                textAnchor="middle"
                className="text-[9px] font-semibold"
                fill="white"
                style={{ fontFamily: "system-ui" }}
              >
                {fmtVal(data[i])}
              </text>
            </g>
          )}
          {/* X label */}
          <text
            x={p.x}
            y={height - 4}
            textAnchor="middle"
            className={`text-[9px] ${hoveredIdx === i ? "font-semibold fill-black dark:fill-white" : "fill-gray-500 dark:fill-gray-400"}`}
            style={{ fontFamily: "system-ui" }}
          >
            {labels[i]}
          </text>
        </g>
      ))}
    </svg>
  );
}

// ─── Main Dashboard ─────────────────────────────────────────────────────────

type TimePeriod =
  | "this-month"
  | "last-month"
  | "3-months"
  | "6-months"
  | "year"
  | "all";
type StatusFilter = "all" | "draft" | "sent" | "paid" | "cancelled";

function filterByPeriod(invoices: Invoice[], period: TimePeriod): Invoice[] {
  if (period === "all") return invoices;
  const now = new Date();
  const start = new Date();
  if (period === "this-month") {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
  } else if (period === "last-month") {
    start.setMonth(now.getMonth() - 1);
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
  } else if (period === "3-months") {
    start.setMonth(now.getMonth() - 3);
  } else if (period === "6-months") {
    start.setMonth(now.getMonth() - 6);
  } else if (period === "year") {
    start.setFullYear(now.getFullYear() - 1);
  }

  if (period === "last-month") {
    const end = new Date(now.getFullYear(), now.getMonth(), 1);
    return invoices.filter((inv) => {
      const d = new Date(inv.date);
      return d >= start && d < end;
    });
  }
  return invoices.filter((inv) => new Date(inv.date) >= start);
}

function getPeriodLabel(period: TimePeriod): string {
  const labels: Record<TimePeriod, string> = {
    "this-month": "This month",
    "last-month": "Last month",
    "3-months": "Last 3 months",
    "6-months": "Last 6 months",
    year: "Last year",
    all: "All time",
  };
  return labels[period];
}

export default function DashboardPage() {
  const dbReady = useDbReady();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [defaultCurrency, setDefaultCurrency] = useState("GBP");
  const [period, setPeriod] = useState<TimePeriod>("this-month");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  useEffect(() => {
    if (!dbReady) return;
    (async () => {
      const [data, settings] = await Promise.all([
        getInvoices(),
        getSettings(),
      ]);
      setInvoices(data);
      setDefaultCurrency(settings.defaultCurrency);
      setIsLoading(false);
    })();
  }, [dbReady]);

  type Metrics = {
    thisMonthRevenue: number;
    lastMonthRevenue: number;
    revenueChange: number | null;
    thisMonthCount: number;
    lastMonthCount: number;
    countChange: number | null;
    thisMonthPaidAmount: number;
    lastMonthPaidAmount: number;
    paidChange: number | null;
    overdueInvoices: Invoice[];
    overdueAmount: number;
    overdueCount: number;
    dueSoonInvoices: Invoice[];
    unpaidAmount: number;
    unpaidCount: number;
    monthlyCollected: number[];
    monthLabels: string[];
    statusCounts: {
      draft: number;
      sent: number;
      paid: number;
      cancelled: number;
    };
    recentInvoices: Invoice[];
    totalInvoices: number;
    totalCustomers: number;
  };

  const emptyMetrics: Metrics = {
    thisMonthRevenue: 0,
    lastMonthRevenue: 0,
    revenueChange: null,
    thisMonthCount: 0,
    lastMonthCount: 0,
    countChange: null,
    thisMonthPaidAmount: 0,
    lastMonthPaidAmount: 0,
    paidChange: null,
    overdueInvoices: [],
    overdueAmount: 0,
    overdueCount: 0,
    dueSoonInvoices: [],
    unpaidAmount: 0,
    unpaidCount: 0,
    monthlyCollected: Array(12).fill(0) as number[],
    monthLabels: Array.from({ length: 12 }, (_, i) => getMonthLabel(11 - i)),
    statusCounts: { draft: 0, sent: 0, paid: 0, cancelled: 0 },
    recentInvoices: [],
    totalInvoices: 0,
    totalCustomers: 0,
  };

  const [metrics, setMetrics] = useState<Metrics>(emptyMetrics);

  useEffect(() => {
    if (invoices.length === 0) return;

    (async () => {
      // Apply filters
      let filtered = filterByPeriod(invoices, period);
      if (statusFilter !== "all") {
        filtered = filtered.filter((inv) => inv.status === statusFilter);
      }

      // Prefetch all exchange rates needed
      const currencies = [...new Set(invoices.map((inv) => inv.currency))];
      const rates = await prefetchRates(currencies, defaultCurrency);

      const convert = (inv: Invoice) =>
        convertWithRates(getInvoiceAmount(inv), inv.currency, rates);

      // For metric cards: use filtered data as "current period", compare against previous period
      const currentPeriod = filtered;
      // Calculate previous period for comparison
      const previousPeriod = period === "this-month"
        ? invoices.filter((inv) => isLastMonth(inv.date))
        : period === "last-month"
          ? invoices.filter((inv) => {
              const d = new Date(inv.date);
              const now = new Date();
              const start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
              const end = new Date(now.getFullYear(), now.getMonth() - 1, 1);
              return d >= start && d < end;
            })
          : []; // no comparison for wider ranges

      const thisMonthRevenue = currentPeriod.reduce(
        (s, inv) => s + convert(inv),
        0,
      );
      const lastMonthRevenue = previousPeriod.reduce(
        (s, inv) => s + convert(inv),
        0,
      );

      const thisMonthPaid = currentPeriod.filter((inv) => inv.status === "paid");
      const lastMonthPaid = previousPeriod.filter((inv) => inv.status === "paid");
      const thisMonthPaidAmount = thisMonthPaid.reduce(
        (s, inv) => s + convert(inv),
        0,
      );
      const lastMonthPaidAmount = lastMonthPaid.reduce(
        (s, inv) => s + convert(inv),
        0,
      );

      const overdueInvoices = filtered.filter(
        (inv) =>
          inv.status !== "paid" &&
          inv.status !== "cancelled" &&
          isOverdue(inv.dueDate),
      );
      const overdueAmount = overdueInvoices.reduce(
        (s, inv) => s + convert(inv),
        0,
      );

      const dueSoonInvoices = filtered.filter(
        (inv) =>
          inv.status !== "paid" &&
          inv.status !== "cancelled" &&
          isDueSoon(inv.dueDate) &&
          !isOverdue(inv.dueDate),
      );

      const unpaidInvoices = filtered.filter(
        (inv) => inv.status !== "paid" && inv.status !== "cancelled",
      );
      const unpaidAmount = unpaidInvoices.reduce(
        (s, inv) => s + convert(inv),
        0,
      );

      // Chart data source: use filtered when filters are active, all invoices otherwise
      const isDefaultFilter = period === "all" && statusFilter === "all";
      const chartSource = isDefaultFilter ? invoices : filtered;

      // Determine chart month range
      const now = new Date();
      let monthsBack = 11; // default: last 12 months
      if (chartSource.length > 0 && (period === "all" || period === "year")) {
        const earliest = chartSource.reduce((min, inv) => {
          const d = new Date(inv.date);
          return d < min ? d : min;
        }, new Date());
        const diffMonths =
          (now.getFullYear() - earliest.getFullYear()) * 12 +
          (now.getMonth() - earliest.getMonth());
        monthsBack = Math.max(11, diffMonths);
      }

      // Monthly revenue
      const monthlyCollected: number[] = [];
      const monthLabels: string[] = [];
      for (let i = monthsBack; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const m = d.getMonth();
        const y = d.getFullYear();
        const monthInvoices = chartSource.filter((inv) => {
          const id = new Date(inv.date);
          return id.getMonth() === m && id.getFullYear() === y;
        });
        monthlyCollected.push(
          monthInvoices
            .filter((invoice) => invoice.status === "paid")
            .reduce((sum, invoice) => sum + convert(invoice), 0),
        );
        monthLabels.push(getMonthLabel(i));
      }

      // Status breakdown
      const statusSource = isDefaultFilter ? invoices : filtered;
      const statusCounts = {
        draft: statusSource.filter((inv) => inv.status === "draft").length,
        sent: statusSource.filter((inv) => inv.status === "sent").length,
        paid: statusSource.filter((inv) => inv.status === "paid").length,
        cancelled: statusSource.filter((inv) => inv.status === "cancelled")
          .length,
      };

      // Recent invoices (last 5)
      const recentInvoices = [...filtered]
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )
        .slice(0, 5);

      // Unique customers
      const totalCustomers = new Set(filtered.map((inv) => inv.customer.name))
        .size;

      setMetrics({
        thisMonthRevenue,
        lastMonthRevenue,
        revenueChange: pctChange(thisMonthRevenue, lastMonthRevenue),
        thisMonthCount: currentPeriod.length,
        lastMonthCount: previousPeriod.length,
        countChange: pctChange(currentPeriod.length, previousPeriod.length),
        thisMonthPaidAmount,
        lastMonthPaidAmount,
        paidChange: pctChange(thisMonthPaidAmount, lastMonthPaidAmount),
        overdueInvoices,
        overdueAmount,
        overdueCount: overdueInvoices.length,
        dueSoonInvoices,
        unpaidAmount,
        unpaidCount: unpaidInvoices.length,
        monthlyCollected,
        monthLabels,
        statusCounts,
        recentInvoices,
        totalInvoices: filtered.length,
        totalCustomers,
      });
    })();
  }, [invoices, defaultCurrency, isLoading, period, statusFilter]);

  const collectionRate = metrics.thisMonthRevenue > 0
    ? Math.round((metrics.thisMonthPaidAmount / metrics.thisMonthRevenue) * 100)
    : 0;
  const attentionInvoices = [
    ...metrics.overdueInvoices.map((invoice) => ({ invoice, urgency: "overdue" as const })),
    ...metrics.dueSoonInvoices.map((invoice) => ({ invoice, urgency: "soon" as const })),
  ].slice(0, 5);

  return (
    <div className="min-h-screen bg-[#f6f6f2] text-[#171915] dark:bg-[#11120f] dark:text-[#f5f5ef]">
      <main className="mx-auto max-w-[88rem] px-4 pb-14 pt-8 sm:px-6 lg:px-10 lg:pt-10">
        {isLoading ? (
          <InvoiceListSkeleton />
        ) : (
          <div className="space-y-5 lg:space-y-6">
            <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="mb-2 text-sm font-medium text-[#73766d] dark:text-[#a3a69c]">
                  {new Date().toLocaleDateString("en-GB", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
                </p>
                <h1 className="text-4xl font-semibold tracking-[-0.045em] text-[#171915] dark:text-[#f5f5ef] sm:text-5xl">
                  Dashboard
                </h1>
                <p className="mt-2 max-w-xl text-sm leading-6 text-[#73766d] dark:text-[#a3a69c]">
                  See what has been paid, what is still open, and what needs your attention next.
                </p>
              </div>
              <Link href="/invoices/create" className="self-start lg:self-auto">
                <Button className="h-11 rounded-md bg-[#1f3a2d] px-5 text-white hover:bg-[#294c3b] dark:bg-[#dce8d6] dark:text-[#152119] dark:hover:bg-[#cbdcc3]">
                  <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                  New invoice
                </Button>
              </Link>
            </header>

            <section
              aria-label="Dashboard filters"
              className="flex flex-col gap-3 rounded-xl bg-[#ecece5] p-3 dark:bg-[#1b1c18] sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="px-1 text-sm font-medium text-[#4f524a] dark:text-[#c8cac1]">
                Showing {getPeriodLabel(period).toLowerCase()}
              </p>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <Select
                  value={period}
                  onValueChange={(v) => setPeriod(v as TimePeriod)}
                >
                  <SelectTrigger aria-label="Time period" className="w-full border-0 bg-[#fbfbf8] sm:w-40 dark:bg-[#262722]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="this-month">This month</SelectItem>
                    <SelectItem value="last-month">Last month</SelectItem>
                    <SelectItem value="3-months">Last 3 months</SelectItem>
                    <SelectItem value="6-months">Last 6 months</SelectItem>
                    <SelectItem value="year">Last year</SelectItem>
                    <SelectItem value="all">All time</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={statusFilter}
                  onValueChange={(v) => setStatusFilter(v as StatusFilter)}
                >
                  <SelectTrigger aria-label="Invoice status" className="w-full border-0 bg-[#fbfbf8] sm:w-36 dark:bg-[#262722]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="sent">Sent</SelectItem>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={defaultCurrency}
                  onValueChange={async (v) => {
                    setDefaultCurrency(v);
                    await saveSettings({
                      defaultCurrency: v,
                      updatedAt: new Date().toISOString(),
                    });
                  }}
                >
                  <SelectTrigger aria-label="Display currency" className="w-full border-0 bg-[#fbfbf8] sm:w-28 dark:bg-[#262722]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[
                      { code: "USD", label: "USD" },
                      { code: "EUR", label: "EUR" },
                      { code: "GBP", label: "GBP" },
                      { code: "CAD", label: "CAD" },
                      { code: "AUD", label: "AUD" },
                      { code: "JPY", label: "JPY" },
                      { code: "CHF", label: "CHF" },
                      { code: "CNY", label: "CNY" },
                      { code: "INR", label: "INR" },
                      { code: "MXN", label: "MXN" },
                      { code: "NGN", label: "NGN" },
                    ].map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {(period !== "this-month" || statusFilter !== "all") && (
                  <button
                    onClick={() => {
                      setPeriod("this-month");
                      setStatusFilter("all");
                    }}
                    className="rounded-md px-3 py-2 text-sm font-medium text-[#5e6158] transition-colors hover:bg-[#deded5] hover:text-[#171915] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f3a2d] dark:text-[#b4b7ad] dark:hover:bg-[#30312b] dark:hover:text-white"
                  >
                    Reset
                  </button>
                )}
              </div>
            </section>

            {metrics.totalInvoices === 0 ? (
              <section className="rounded-2xl bg-[#1f3a2d] px-6 py-16 text-center text-white sm:px-10">
                <CircleDollarSign className="mx-auto h-9 w-9 text-[#bfd2b6]" aria-hidden="true" />
                <h2 className="mt-5 text-2xl font-semibold tracking-[-0.025em]">Your first invoice starts here</h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#c9d7c5]">
                  Create an invoice, send it to your customer, and track payment from this dashboard.
                </p>
                <Link href="/invoices/create" className="mt-6 inline-flex">
                  <Button className="bg-white text-[#1f3a2d] hover:bg-[#eff3eb]">Create invoice</Button>
                </Link>
              </section>
            ) : (
              <>
                <section className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(21rem,0.8fr)]">
                  <article className="min-w-0 overflow-hidden rounded-2xl bg-[#1f3a2d] px-5 pb-4 pt-6 text-white sm:px-7 sm:pt-7">
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="text-sm font-medium text-[#bfd2b6]">Collected</p>
                        <p className="mt-2 text-4xl font-semibold tracking-[-0.05em] tabular-nums sm:text-5xl">
                          {formatCurrencyWithSymbol(metrics.thisMonthPaidAmount, defaultCurrency)}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#dce8d6]">
                          <span>{metrics.statusCounts.paid} paid invoices</span>
                          {metrics.paidChange !== null && (
                            <span className="inline-flex items-center gap-1 font-medium text-white">
                              <TrendingUp className={`h-3.5 w-3.5 ${metrics.paidChange < 0 ? "rotate-90" : ""}`} aria-hidden="true" />
                              {metrics.paidChange >= 0 ? "+" : ""}{metrics.paidChange}% vs previous period
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-baseline gap-2 sm:block sm:text-right">
                        <p className="text-2xl font-semibold tabular-nums">{collectionRate}%</p>
                        <p className="text-xs text-[#bfd2b6]">collection rate</p>
                      </div>
                    </div>
                    <div className="mt-5 rounded-xl bg-[#294c3b] px-3 pb-1 pt-3 sm:px-4">
                      <LineChart
                        data={metrics.monthlyCollected}
                        labels={metrics.monthLabels}
                        color="#dce8d6"
                        formatValue={(value) => formatCurrency(value, defaultCurrency)}
                      />
                    </div>
                  </article>

                  <aside className="rounded-2xl bg-[#fffdf8] p-5 dark:bg-[#1d1e1a] sm:p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#171915] dark:text-white">Needs attention</h2>
                        <p className="mt-1 text-sm text-[#73766d] dark:text-[#a3a69c]">
                          {attentionInvoices.length > 0
                            ? `${attentionInvoices.length} invoice${attentionInvoices.length === 1 ? "" : "s"} to follow up`
                            : "Nothing urgent right now"}
                        </p>
                      </div>
                      {metrics.overdueCount > 0 && (
                        <p className="text-right text-sm font-semibold text-[#9e392f] tabular-nums dark:text-[#ef8d82]">
                          {formatCurrencyWithSymbol(metrics.overdueAmount, defaultCurrency)}
                          <span className="block text-xs font-normal">overdue</span>
                        </p>
                      )}
                    </div>

                    <div className="mt-5 space-y-1">
                      {attentionInvoices.length === 0 ? (
                        <div className="flex items-center gap-3 rounded-lg bg-[#eef2ea] px-4 py-5 dark:bg-[#262a23]">
                          <CircleCheck className="h-5 w-5 shrink-0 text-[#365c43] dark:text-[#9fc1a6]" aria-hidden="true" />
                          <div>
                            <p className="text-sm font-medium text-[#26342b] dark:text-[#dce8d6]">All caught up</p>
                            <p className="mt-0.5 text-xs text-[#667268] dark:text-[#aab7aa]">No overdue or near-due invoices.</p>
                          </div>
                        </div>
                      ) : (
                        attentionInvoices.map(({ invoice, urgency }) => (
                          <Link
                            key={invoice.id}
                            href={`/invoices/${invoice.id}`}
                            className="group flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-[#f2f0e9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f3a2d] dark:hover:bg-[#292a25]"
                          >
                            {urgency === "overdue" ? (
                              <AlertTriangle className="h-4 w-4 shrink-0 text-[#9e392f] dark:text-[#ef8d82]" aria-hidden="true" />
                            ) : (
                              <Clock className="h-4 w-4 shrink-0 text-[#8a6826] dark:text-[#d6b66c]" aria-hidden="true" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-[#282a26] dark:text-[#eeeeea]">{invoice.customer.name}</p>
                              <p className="mt-0.5 truncate text-xs text-[#85887f] dark:text-[#999c93]">
                                {invoice.invoiceNumber} · due {formatDate(invoice.dueDate)}
                              </p>
                            </div>
                            <p className="shrink-0 text-sm font-semibold tabular-nums text-[#282a26] dark:text-white">
                              {formatCurrency(getInvoiceAmount(invoice), invoice.currency)}
                            </p>
                          </Link>
                        ))
                      )}
                    </div>
                    <Link href="/invoices" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#365c43] transition-colors hover:text-[#1f3a2d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f3a2d] dark:text-[#a8c5aa] dark:hover:text-[#dce8d6]">
                      Review all invoices <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </aside>
                </section>

                <section aria-label="Invoice health" className="rounded-2xl bg-[#fffdf8] px-5 py-5 dark:bg-[#1d1e1a] sm:px-7">
                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0">
                    {[
                      { label: "Invoiced", value: formatCurrencyWithSymbol(metrics.thisMonthRevenue, defaultCurrency), detail: `${metrics.thisMonthCount} invoices` },
                      { label: "Outstanding", value: formatCurrencyWithSymbol(metrics.unpaidAmount, defaultCurrency), detail: `${metrics.unpaidCount} open` },
                      { label: "Overdue", value: formatCurrencyWithSymbol(metrics.overdueAmount, defaultCurrency), detail: `${metrics.overdueCount} invoices` },
                      { label: "Customers", value: String(metrics.totalCustomers), detail: getPeriodLabel(period) },
                    ].map((item, index) => (
                      <div key={item.label} className={`min-w-0 ${index > 0 ? "lg:border-l lg:border-[#e4e3dc] lg:pl-7 dark:lg:border-[#34352f]" : ""} ${index < 3 ? "lg:pr-7" : ""}`}>
                        <p className="text-sm text-[#777a71] dark:text-[#a3a69c]">{item.label}</p>
                        <p className="mt-1 truncate text-2xl font-semibold tracking-[-0.035em] tabular-nums text-[#1d1f1b] dark:text-white">{item.value}</p>
                        <p className="mt-1 text-xs text-[#96998f] dark:text-[#85887f]">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-6 flex h-2 overflow-hidden rounded-full bg-[#e9e8e1] dark:bg-[#30312c]" aria-label="Invoice status distribution">
                    {metrics.totalInvoices > 0 && [
                      { key: "paid", value: metrics.statusCounts.paid, color: "bg-[#52745c]" },
                      { key: "sent", value: metrics.statusCounts.sent, color: "bg-[#91a68b]" },
                      { key: "draft", value: metrics.statusCounts.draft, color: "bg-[#c4c7bb]" },
                      { key: "cancelled", value: metrics.statusCounts.cancelled, color: "bg-[#a65a52]" },
                    ].map((segment) => segment.value > 0 && (
                      <div key={segment.key} className={segment.color} style={{ width: `${(segment.value / metrics.totalInvoices) * 100}%` }} />
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#73766d] dark:text-[#a3a69c]">
                    <span>{metrics.statusCounts.paid} paid</span>
                    <span>{metrics.statusCounts.sent} sent</span>
                    <span>{metrics.statusCounts.draft} draft</span>
                    <span>{metrics.statusCounts.cancelled} cancelled</span>
                  </div>
                </section>

                <section className="overflow-hidden rounded-2xl bg-[#fffdf8] dark:bg-[#1d1e1a]">
                  <div className="flex items-end justify-between gap-4 px-5 pb-4 pt-6 sm:px-7">
                    <div>
                      <h2 className="text-xl font-semibold tracking-[-0.025em] text-[#171915] dark:text-white">Recent invoices</h2>
                      <p className="mt-1 text-sm text-[#777a71] dark:text-[#a3a69c]">The latest activity across your account.</p>
                    </div>
                    <Link href="/invoices" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-[#365c43] transition-colors hover:text-[#1f3a2d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f3a2d] dark:text-[#a8c5aa] dark:hover:text-[#dce8d6]">
                      View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="hidden grid-cols-[minmax(12rem,1.5fr)_minmax(8rem,0.8fr)_7rem_8rem] px-7 py-2 text-xs font-medium text-[#8a8d84] sm:grid">
                    <span>Customer</span>
                    <span>Invoice</span>
                    <span>Status</span>
                    <span className="text-right">Amount</span>
                  </div>
                  <div className="border-t border-[#e7e5de] dark:border-[#34352f]">
                    {metrics.recentInvoices.map((invoice) => (
                      <Link
                        key={invoice.id}
                        href={`/invoices/${invoice.id}`}
                        className="group grid gap-3 border-b border-[#eceae3] px-5 py-4 transition-colors last:border-b-0 hover:bg-[#f6f4ed] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1f3a2d] dark:border-[#30312c] dark:hover:bg-[#252621] sm:grid-cols-[minmax(12rem,1.5fr)_minmax(8rem,0.8fr)_7rem_8rem] sm:items-center sm:px-7"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#22241f] dark:text-[#f1f1ed]">{invoice.customer.name}</p>
                          <p className="mt-0.5 truncate text-xs text-[#85887f] dark:text-[#979a91] sm:hidden">{invoice.invoiceNumber} · {formatDate(invoice.date)}</p>
                        </div>
                        <div className="hidden min-w-0 sm:block">
                          <p className="truncate text-sm text-[#4f524a] dark:text-[#c4c6bf]">{invoice.invoiceNumber}</p>
                          <p className="mt-0.5 text-xs text-[#96998f] dark:text-[#85887f]">{formatDate(invoice.date)}</p>
                        </div>
                        <div className="flex items-center justify-between sm:block">
                          <StatusBadge status={invoice.status} className="rounded-md px-2 py-1 text-[11px]" />
                          <p className="text-sm font-semibold tabular-nums text-[#22241f] dark:text-white sm:hidden">{formatCurrency(getInvoiceAmount(invoice), invoice.currency)}</p>
                        </div>
                        <p className="hidden text-right text-sm font-semibold tabular-nums text-[#22241f] dark:text-white sm:block">{formatCurrency(getInvoiceAmount(invoice), invoice.currency)}</p>
                      </Link>
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
