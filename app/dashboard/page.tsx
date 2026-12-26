/**
 * Dashboard overview
 * Route: /dashboard
 */

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { addDays, differenceInCalendarDays, format, parse } from "date-fns";
import type { DateRange as PickedRange } from "react-day-picker";
import { buttonVariants } from "@/app/components/ui/button";
import { Calendar } from "@/app/components/ui/calendar";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/app/components/ui/input-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/app/components/ui/popover";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Calendar as CalendarIcon,
  Check,
  Clock,
  Download,
  Pencil,
  Plus,
  Search,
  X,
} from "@/app/components/shared/icons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
} from "@/app/components/ui/select";
import CustomerTile from "@/app/components/shared/CustomerTile";
import { Skeleton } from "@/app/components/ui/skeleton";
import { useDbReady } from "@/app/components/DbScopeProvider";
import type { Invoice } from "@/app/lib/types";
import { getInvoices, getSettings, saveSettings } from "@/app/lib/storage";
import { formatDate } from "@/app/lib/invoice";
import { prefetchRates, convertWithRates } from "@/app/lib/currency";
import { getCurrencySymbol } from "@/app/lib/currency-symbols";
import { cn } from "@/app/lib/utils";
import {
  dueHint,
  invoiceTotal,
  money,
  plural,
  rowStatus,
} from "@/app/lib/invoice-display";
import { StatusChip } from "@/app/components/shared/StatusBadge";
import Segmented from "@/app/components/shared/Segmented";
import InvoiceQuickView from "@/app/components/shared/InvoiceQuickView";

// ─── Types and constants ────────────────────────────────────────────────────

type Period = "1m" | "6m" | "12m" | "all";
/** A custom date range, both ends included, as yyyy-MM-dd. */
type DateRange = { from: string; to: string };
type Metric = "invoiced" | "collected" | "count";
type TableFilter = "all" | "paid" | "sent" | "draft" | "overdue";

const PERIODS: {
  value: Period;
  label: string;
  months: number | null;
  previous: string;
}[] = [
  { value: "1m", label: "This month", months: 1, previous: "previous month" },
  { value: "6m", label: "6 months", months: 6, previous: "previous 6 months" },
  {
    value: "12m",
    label: "12 months",
    months: 12,
    previous: "previous 12 months",
  },
  { value: "all", label: "All time", months: null, previous: "" },
];

const METRICS: { value: Metric; label: string }[] = [
  { value: "invoiced", label: "Billed" },
  { value: "collected", label: "Paid" },
  { value: "count", label: "No. of invoices" },
];

const CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "CAD",
  "AUD",
  "JPY",
  "CHF",
  "CNY",
  "INR",
  "MXN",
  "NGN",
];

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const SOFT_SHADOW = "shadow-[0_1px_2px_rgba(24,24,27,0.07)] dark:shadow-none";
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";
const BUTTON = cn(
  buttonVariants({ variant: "outline" }),
  "h-[38px] gap-1.5",
  SOFT_SHADOW,
);
const CARD =
  "min-w-0 rounded-[22px] border border-(--border) bg-(--background)";

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Months since year 0, read from the date text so time zones cannot shift it. */
function monthIndex(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})/.exec(dateStr);
  if (match) return Number(match[1]) * 12 + Number(match[2]) - 1;
  const d = new Date(dateStr);
  return d.getFullYear() * 12 + d.getMonth();
}

function monthLabel(index: number, withYear = false): string {
  const name = MONTHS[((index % 12) + 12) % 12];
  return withYear ? `${name} ${Math.floor(index / 12)}` : name;
}

/** Round an axis maximum up to a tidy number. */
function niceMax(value: number): number {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step =
    [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(
      (s) => s * power >= value * 1.08,
    ) ?? 10;
  return step * power;
}

function axisLabel(value: number, currency: string | null): string {
  if (currency === null) return String(value);
  const short =
    value >= 1_000_000
      ? `${value / 1_000_000}M`
      : value >= 1000
        ? `${value / 1000}k`
        : String(value);
  return `${getCurrencySymbol(currency)}${short}`;
}

// ─── Small pieces ───────────────────────────────────────────────────────────

const toDate = (day: string) => parse(day, "yyyy-MM-dd", new Date());
const toDay = (date: Date) => format(date, "yyyy-MM-dd");

function rangeLabel(range: DateRange): string {
  const from = toDate(range.from);
  const to = toDate(range.to);
  if (range.from === range.to) return format(to, "d MMM yyyy");
  return `${format(from, from.getFullYear() === to.getFullYear() ? "d MMM" : "d MMM yyyy")} to ${format(to, "d MMM yyyy")}`;
}

/**
 * Glides a list of numbers to new targets, always starting from what is on
 * screen, so a change made mid-flight carries on from where it was.
 */
function useTween(target: number[], ms = 450, fallback?: number): number[] {
  const [shown, setShown] = useState(target);
  const shownRef = useRef(target);
  const key = target.join(",");
  useEffect(() => {
    const from = shownRef.current;
    const to = key === "" ? [] : key.split(",").map(Number);
    if (from.length === to.length && from.every((v, i) => v === to[i])) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = still ? 1 : Math.min((now - start) / ms, 1);
      const eased = 1 - (1 - t) ** 4;
      const next = to.map((value, i) => {
        const begin = from[i] ?? fallback ?? value;
        return t === 1 ? value : begin + (value - begin) * eased;
      });
      shownRef.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [key, ms, fallback]);
  return shown;
}

/** A figure that rolls to its new value when the period or currency changes. */
function Rolling({
  value,
  format,
}: {
  value: number;
  format: (value: number) => string;
}) {
  const [shown] = useTween([value]);
  return <>{format(shown ?? value)}</>;
}

/** Button that opens a calendar for picking a custom date range. */
function DateRangePicker({
  range,
  onChange,
  onClear,
}: {
  range: DateRange | null;
  onChange: (range: DateRange) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  // Days picked since the calendar opened; the second one completes a range
  const picks = useRef(0);
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        picks.current = 0;
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(BUTTON, "max-sm:w-full", range && "border-primary")}
        >
          <CalendarIcon aria-hidden="true" />
          {range ? rangeLabel(range) : "Custom dates"}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto rounded-2xl p-0">
        <Calendar
          mode="range"
          selected={
            range
              ? { from: toDate(range.from), to: toDate(range.to) }
              : undefined
          }
          defaultMonth={range ? toDate(range.to) : undefined}
          onSelect={(picked: PickedRange | undefined) => {
            if (!picked?.from) return;
            onChange({
              from: toDay(picked.from),
              to: toDay(picked.to ?? picked.from),
            });
            picks.current += 1;
            if (picks.current >= 2) setOpen(false);
          }}
        />
        <div className="flex items-center justify-between gap-2 border-t border-(--border) px-3 py-2.5">
          <button
            type="button"
            disabled={!range}
            onClick={() => {
              onClear();
              setOpen(false);
            }}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className={buttonVariants({ size: "sm" })}
          >
            Done
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function Delta({
  current,
  previous,
  comparedTo,
}: {
  current: number;
  previous: number;
  comparedTo: string;
}) {
  if (!comparedTo) return null;
  if (previous === 0) {
    return (
      <span className="text-[0.8125rem] text-(--muted)">
        Nothing in the {comparedTo}
      </span>
    );
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) {
    return (
      <span className="text-[0.8125rem] text-(--muted)">
        Same as the {comparedTo}
      </span>
    );
  }
  const Icon = pct < 0 ? ArrowDownRight : ArrowUpRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[0.8125rem]",
        pct < 0
          ? "text-red-600 dark:text-red-400"
          : "text-green-700 dark:text-green-400",
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {pct > 0 ? "+" : ""}
        {pct}%<span className="max-sm:hidden"> vs {comparedTo}</span>
      </span>
    </span>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const points = values.map((v, i) => [
    (i / Math.max(values.length - 1, 1)) * 100 + 2,
    32 - (v / max) * 28,
  ]);
  const last = points[points.length - 1];
  return (
    <svg
      viewBox="0 0 104 36"
      aria-hidden="true"
      className="h-7 w-[81px] shrink-0 overflow-visible text-blue-600 max-sm:hidden dark:text-blue-400"
    >
      <polyline
        points={points.map((p) => p.join(",")).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={last[0]} cy={last[1]} r="2.6" fill="currentColor" />
    </svg>
  );
}

/** Donut colours, biggest customer first; the last one is for "Others". */
const SLICE_COLOURS: [string, string][] = [
  ["#7c3aed", "#9d5cf5"],
  ["#4f46e5", "#6366f1"],
  ["#3b82c4", "#4aa3e0"],
  ["#3f9a6b", "#58b585"],
  ["#d97706", "#f0a23b"],
  ["#a1a1aa", "#bdbdc4"],
];

/** An arc between two angles, measured clockwise from the top. */
function arcPath(from: number, to: number, radius: number) {
  const point = (angle: number) =>
    `${(100 + radius * Math.sin(angle)).toFixed(2)} ${(100 - radius * Math.cos(angle)).toFixed(2)}`;
  const large = to - from > Math.PI ? 1 : 0;
  return `M ${point(from)} A ${radius} ${radius} 0 ${large} 1 ${point(to)}`;
}

/**
 * Donut of each customer's share, with the legend underneath. Every slice
 * gets a small minimum size so a tiny customer still shows.
 */
function CustomerDonut({
  rows,
  total,
  totalLabel,
}: {
  rows: { name: string; share: number; other?: boolean }[];
  total: string;
  totalLabel: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const colour = (i: number) =>
    SLICE_COLOURS[rows[i].other ? SLICE_COLOURS.length - 1 : i];
  const percent = (share: number) => (share < 1 ? "<1" : Math.round(share));

  // Round caps reach half a stroke past each end of an arc
  const STROKE = 13;
  const RADIUS = 96 - STROKE / 2;
  const pad = rows.length > 1 ? (STROKE / 2 + 2.5) / RADIUS : 0;
  const least = Math.min(0.24, (2 * Math.PI) / rows.length);
  const shareSum = rows.reduce((sum, row) => sum + row.share, 0) || 1;
  const spare = 2 * Math.PI - least * rows.length;
  const slices: { from: number; to: number }[] = [];
  for (let i = 0, cursor = 0; i < rows.length; i++) {
    const from = cursor;
    cursor += least + (rows[i].share / shareSum) * spare;
    slices.push({
      from: from + pad,
      to: Math.max(cursor - pad, from + pad + 0.01),
    });
  }
  // A slice that is new this period opens up from the end of the ring
  const angles = useTween(
    slices.flatMap((slice) => [slice.from, slice.to]),
    500,
    2 * Math.PI,
  );

  return (
    <div className="my-auto pt-3" onMouseLeave={() => setHovered(null)}>
      <div className="relative mx-auto w-[208px]">
        <svg viewBox="0 0 200 200" className="block w-full" aria-hidden="true">
          <defs>
            {rows.map((row, i) => (
              <linearGradient
                key={row.name}
                id={`slice-${i}`}
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1="0"
                x2="200"
                y2="200"
              >
                <stop offset="0" stopColor={colour(i)[0]} />
                <stop offset="1" stopColor={colour(i)[1]} />
              </linearGradient>
            ))}
          </defs>
          <circle
            cx="100"
            cy="100"
            r="70"
            fill="none"
            stroke="var(--border)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          {rows.length === 1 ? (
            <circle
              cx="100"
              cy="100"
              r={RADIUS}
              fill="none"
              stroke="url(#slice-0)"
              strokeWidth={STROKE}
            />
          ) : (
            slices.map((slice, i) => (
              <path
                key={rows[i].name}
                d={arcPath(
                  angles[i * 2] ?? slice.from,
                  Math.max(
                    angles[i * 2 + 1] ?? slice.to,
                    (angles[i * 2] ?? slice.from) + 0.01,
                  ),
                  RADIUS,
                )}
                fill="none"
                stroke={`url(#slice-${i})`}
                strokeWidth={STROKE}
                strokeLinecap="round"
                onMouseEnter={() => setHovered(i)}
                className="transition-opacity duration-200"
                opacity={hovered === null || hovered === i ? 1 : 0.3}
              />
            ))
          )}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-content-center px-12 text-center">
          <p className="text-[1.375rem] font-semibold leading-tight tracking-[-0.02em] text-black tabular-nums dark:text-white">
            {hovered === null ? total : `${percent(rows[hovered].share)}%`}
          </p>
          <p className="truncate text-xs tracking-normal text-(--muted)">
            {hovered === null ? totalLabel : rows[hovered].name}
          </p>
        </div>
      </div>
      <ul className="mb-3 mt-4">
        {rows.map((row, i) => (
          <li key={row.name}>
            <button
              type="button"
              onMouseEnter={() => setHovered(i)}
              onFocus={() => setHovered(i)}
              onBlur={() => setHovered(null)}
              onClick={() => setHovered(i)}
              className={cn(
                "flex w-full items-center gap-3 rounded-md py-2 text-left text-sm transition-opacity duration-200",
                FOCUS,
                hovered !== null && hovered !== i && "opacity-40",
              )}
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: colour(i)[0] }}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate font-medium text-black dark:text-white">
                {row.name}
              </span>
              <span className="w-10 text-right font-medium tabular-nums text-black dark:text-white">
                {percent(row.share)}%
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BarChart({
  values,
  months,
  pinned,
  onPin,
  formatValue,
  axisCurrency,
}: {
  values: number[];
  months: number[];
  /** The month the table below is narrowed to, if any */
  pinned: number | null;
  /** A click on a bar narrows the table to its month; a second click clears it */
  onPin: (month: number) => void;
  formatValue: (value: number) => string;
  /** Currency for the axis, or null when the bars count invoices. */
  axisCurrency: string | null;
}) {
  const count = values.length;
  /** The last bar pointed at, and whether it still is. */
  const [hovered, setHovered] = useState({ bar: count - 1, on: false });
  const pinnedBar = pinned === null ? -1 : months.indexOf(pinned);
  const last = Math.min(hovered.bar, count - 1);
  /** The bar that stays solid while the rest fade, if any. */
  const active = hovered.on ? last : pinnedBar >= 0 ? pinnedBar : null;
  // The label fades out where it is, so it keeps the last bar's place
  const selected = active ?? last;
  const top = Math.max(...values, 0);
  // Counts get an even whole-number axis so the middle tick is whole too
  const max =
    axisCurrency === null ? Math.max(2, Math.ceil(top / 2) * 2) : niceMax(top);
  const sparse = count > 12;
  const labelEvery = sparse ? Math.ceil(count / 6) : 1;

  // Where the label sits: above its bar, or beside it when the bar is too
  // tall to leave room above
  const ratio = (values[selected] ?? 0) / max;
  const centre = `(${selected} * (100% + var(--gap)) / ${count} + (100% - ${count - 1} * var(--gap)) / ${2 * count})`;
  const onRight = selected > count * 0.6;
  const tip =
    ratio > 0.78
      ? {
          left: `calc(${centre} ${onRight ? "-" : "+"} 30px)`,
          top: `${(1 - ratio) * 100}%`,
          translate: onRight ? "-100% 0" : "0 0",
        }
      : {
          left: `clamp(3.25rem, ${centre}, 100% - 3.25rem)`,
          top: `calc(${(1 - ratio) * 100}% - 10px)`,
          translate: "-50% -100%",
        };

  return (
    <>
      <div className="relative mt-[22px] min-h-[250px] flex-1 pl-[46px] max-lg:h-[220px] max-lg:min-h-0 max-lg:flex-none">
        {[1, 0.5, 0].map((fraction) => (
          <div
            key={fraction}
            className="absolute inset-x-0 border-t border-(--border)"
            style={{ top: `${(1 - fraction) * 100}%` }}
          >
            <span className="absolute -top-2 left-0 bg-(--background) pr-2 text-xs tracking-normal tabular-nums text-(--muted)">
              {axisLabel(max * fraction, axisCurrency)}
            </span>
          </div>
        ))}
        <div
          onMouseLeave={() => setHovered({ bar: last, on: false })}
          className="relative flex h-full items-end gap-(--gap) [--gap:3px] sm:[--gap:6px]"
        >
          {values.map((value, i) => (
            <button
              key={months[i]}
              type="button"
              onMouseEnter={() => setHovered({ bar: i, on: true })}
              onFocus={() => setHovered({ bar: i, on: true })}
              onBlur={() => setHovered({ bar: last, on: false })}
              onClick={() => onPin(months[i])}
              aria-pressed={months[i] === pinned}
              aria-label={`${monthLabel(months[i], true)}: ${formatValue(value)}. Show these invoices in the table`}
              className="group relative flex h-full min-w-0 flex-1 items-end justify-center focus-visible:outline-none"
            >
              <span
                className={cn(
                  "block min-h-[2px] w-full max-w-[44px] origin-bottom bg-[#1f1f1f] dark:bg-white rounded-[11px] [transition:height_.5s_cubic-bezier(.32,.72,0,1),opacity_.3s_ease-out,scale_.1s] group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-blue-600 group-active:scale-x-[0.88] motion-reduce:transition-none starting:h-0! max-sm:rounded-[6px]",
                  active !== null &&
                    i !== active &&
                    i !== pinnedBar &&
                    "opacity-35",
                )}
                style={{ height: `${(value / max) * 100}%` }}
              />
            </button>
          ))}
          {/* One label for the whole chart, so it glides from bar to bar */}
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute z-10 whitespace-nowrap rounded-xl bg-black px-3 py-2 text-left text-white [transition:opacity_.2s_ease-out,left_.25s_cubic-bezier(.32,.72,0,1),top_.25s_cubic-bezier(.32,.72,0,1),translate_.25s_cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none dark:bg-white dark:text-black",
              active === null && "opacity-0",
            )}
            style={tip}
          >
            <span className="block text-xs tracking-normal opacity-65">
              {monthLabel(months[selected], true)}
            </span>
            <span className="block text-sm font-medium tabular-nums">
              {formatValue(values[selected])}
            </span>
          </span>
        </div>
      </div>
      <div
        className="mt-2 flex gap-[3px] pl-[46px] text-xs tracking-normal text-(--muted) sm:gap-1.5"
        aria-hidden="true"
      >
        {months.map((month, i) => {
          const show = sparse ? i % labelEvery === 0 && i < count - 2 : true;
          const name = monthLabel(month);
          return (
            <span
              key={month}
              className={cn(
                "min-w-0 flex-1 whitespace-nowrap text-center",
                sparse && "overflow-visible text-left",
                i === active && "font-medium text-black dark:text-white",
              )}
            >
              {show &&
                (sparse ? (
                  `${name} ${String(Math.floor(month / 12)).slice(2)}`
                ) : (
                  <>
                    <span className="sm:hidden">{name[0]}</span>
                    <span className="max-sm:hidden">{name}</span>
                  </>
                ))}
            </span>
          );
        })}
      </div>
    </>
  );
}

/** The dashboard's own outline, so nothing jumps when the numbers arrive. */
function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your dashboard">
      <div className={cn(CARD, "mt-5 overflow-hidden")}>
        <div className="grid sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={cn(
                "min-w-0 border-(--border) px-4 py-3 sm:px-5 sm:py-3.5",
                i > 0 && "max-sm:border-t sm:border-l",
              )}
            >
              <Skeleton className="h-4 w-20" />
              <Skeleton className="mt-2 h-6 w-28 max-w-full" />
              <Skeleton className="mt-2 h-4 w-36 max-w-full" />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_372px]">
        <div className={cn(CARD, "flex flex-col px-4 py-[22px] sm:px-6")}>
          <Skeleton className="h-4 w-36" />
          <div className="mt-[22px] flex min-h-[250px] flex-1 items-end gap-[3px] pl-[46px] max-lg:h-[220px] max-lg:min-h-0 max-lg:flex-none sm:gap-1.5">
            {[45, 30, 60, 40, 72, 55, 35, 64, 50, 80, 58, 68].map((h, i) => (
              <div
                key={i}
                className="flex h-full flex-1 items-end justify-center"
              >
                <Skeleton
                  className="w-full max-w-[44px] rounded-[11px] max-sm:rounded-[6px]"
                  style={{ height: `${h}%` }}
                />
              </div>
            ))}
          </div>
          <Skeleton className="ml-[46px] mt-3 h-3" />
        </div>
        <div className={cn(CARD, "px-4 py-[22px] sm:px-6")}>
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-2 h-4 w-20" />
          <div className="mx-auto mt-5 size-[208px] animate-pulse rounded-full border-[13px] border-muted" />
          <div className="mt-6 flex flex-col">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex h-9 items-center gap-3">
                <Skeleton className="size-2.5 rounded-full" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-4 w-9" />
              </div>
            ))}
          </div>
          <Skeleton className="mt-4 h-[44px] rounded-[14px]" />
        </div>
      </div>

      <div className={cn(CARD, "mt-5 overflow-hidden")}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-[18px] pt-[22px] sm:px-6">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-[38px] w-80 max-w-full rounded-full" />
        </div>
        <div className="h-[41px]" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div
            key={i}
            className="flex items-center gap-3 border-t border-(--border) px-4 py-[13px] sm:px-6"
          >
            <Skeleton className="size-9 rounded-xl max-sm:hidden" />
            <div className="flex-1">
              <Skeleton className="h-4 w-40 max-w-full" />
              <Skeleton className="mt-2 h-3 w-24" />
            </div>
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        ))}
        <div className="flex h-[86px] items-center border-t border-(--border) px-4 sm:px-6">
          <Skeleton className="h-4 w-28" />
        </div>
      </div>
    </div>
  );
}

// ─── Page ───────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const dbReady = useDbReady();
  const { data: session } = useSession();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [currency, setCurrency] = useState("GBP");
  const [rates, setRates] = useState<{
    target: string;
    map: Map<string, number>;
  } | null>(null);
  const [period, setPeriod] = useState<Period>("12m");
  // A custom range takes over from the period tabs while it is set
  const [range, setRange] = useState<DateRange | null>(null);
  const [metric, setMetric] = useState<Metric>("invoiced");
  // The month a clicked bar has narrowed the table to
  const [tableMonth, setTableMonth] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<TableFilter>("all");
  const [showAll, setShowAll] = useState(false);
  // undefined until the page has mounted and looked for the top bar slot
  const [topBarSlot, setTopBarSlot] = useState<HTMLElement | null | undefined>(
    undefined,
  );
  const [nowIndex] = useState(() => {
    const now = new Date();
    return now.getFullYear() * 12 + now.getMonth();
  });

  useEffect(() => {
    if (!dbReady) return;
    let cancelled = false;
    (async () => {
      try {
        const [data, settings] = await Promise.all([
          getInvoices(),
          getSettings(),
        ]);
        if (cancelled) return;
        setInvoices(data);
        setCurrency(settings.defaultCurrency);
      } catch {
        if (!cancelled) setLoadFailed(true);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [dbReady]);

  // Exchange rates for every currency in use, to the display currency
  useEffect(() => {
    if (isLoading) return;
    let cancelled = false;
    prefetchRates(
      invoices.map((inv) => inv.currency),
      currency,
    ).then((map) => {
      if (!cancelled) setRates({ target: currency, map });
    });
    return () => {
      cancelled = true;
    };
  }, [invoices, currency, isLoading]);

  // The app shell's top bar holds the currency picker when it exists
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the element only exists after the shell renders
    setTopBarSlot(document.getElementById("topbar-actions"));
  }, [session]);

  // "Search" in the sidebar lands here with #invoice-search
  useEffect(() => {
    if (isLoading || window.location.hash !== "#invoice-search") return;
    const input = document.getElementById("invoice-search");
    input?.scrollIntoView({ block: "center" });
    input?.focus({ preventScroll: true });
  }, [isLoading]);

  // Totals stay in the last currency that has rates until the new ones arrive
  const shownCurrency = rates?.target ?? currency;
  const periodInfo = useMemo(() => {
    if (!range) return PERIODS.find((p) => p.value === period) ?? PERIODS[2];
    const days =
      differenceInCalendarDays(toDate(range.to), toDate(range.from)) + 1;
    return {
      label: rangeLabel(range),
      months: monthIndex(range.to) - monthIndex(range.from) + 1,
      previous: days === 1 ? "the day before" : `the ${days} days before`,
    };
  }, [period, range]);

  const data = useMemo(() => {
    const map = rates?.map ?? new Map<string, number>();
    const amount = (inv: Invoice) =>
      convertWithRates(invoiceTotal(inv), inv.currency, map);
    const live = invoices.filter((inv) => inv.status !== "cancelled");
    const months = periodInfo.months;

    // With a custom range, the comparison is the same number of days before it
    const span = range
      ? differenceInCalendarDays(toDate(range.to), toDate(range.from)) + 1
      : 0;
    const earlier = range && {
      from: toDay(addDays(toDate(range.from), -span)),
      to: toDay(addDays(toDate(range.from), -1)),
    };
    const inWindow = (inv: Invoice, back: number) => {
      if (range && earlier) {
        const day = inv.date.slice(0, 10);
        const bounds = back === 0 ? range : earlier;
        return day >= bounds.from && day <= bounds.to;
      }
      if (months === null) return back === 0;
      const age = nowIndex - monthIndex(inv.date);
      return age >= back * months && age < (back + 1) * months;
    };
    const measure = (list: Invoice[]) => ({
      invoiced: list.reduce((sum, inv) => sum + amount(inv), 0),
      collected: list
        .filter((inv) => inv.status === "paid")
        .reduce((sum, inv) => sum + amount(inv), 0),
      outstanding: list
        .filter((inv) => inv.status !== "paid")
        .reduce((sum, inv) => sum + amount(inv), 0),
      count: list.length,
    });

    const current = live.filter((inv) => inWindow(inv, 0));
    const now = measure(current);
    const before = measure(live.filter((inv) => inWindow(inv, 1)));

    // One bucket per month, for the sparklines and the chart
    const byMonth = new Map<number, Invoice[]>();
    for (const inv of live) {
      const index = monthIndex(inv.date);
      byMonth.set(index, [...(byMonth.get(index) ?? []), inv]);
    }
    const series = (from: number, length: number) =>
      Array.from({ length }, (_, i) => measure(byMonth.get(from + i) ?? []));

    const earliest = live.length
      ? Math.min(...live.map((inv) => monthIndex(inv.date)))
      : nowIndex;
    const chartLength = range
      ? monthIndex(range.to) - monthIndex(range.from) + 1
      : Math.max(months === null ? nowIndex - earliest + 1 : months, 6);
    const chartFrom = range
      ? monthIndex(range.from)
      : nowIndex - chartLength + 1;
    // A custom range can start or end mid-month, so its bars only count
    // the invoices inside the range
    const chart = range
      ? Array.from({ length: chartLength }, (_, i) =>
          measure(
            current.filter((inv) => monthIndex(inv.date) === chartFrom + i),
          ),
        )
      : series(chartFrom, chartLength);

    // Customers in this period, biggest first
    const customers = new Map<
      string,
      {
        name: string;
        total: number;
        count: number;
        byCurrency: Map<string, number>;
      }
    >();
    for (const inv of current) {
      const name = inv.customer.name.trim() || "No name";
      const key = name.toLowerCase();
      const entry = customers.get(key) ?? {
        name,
        total: 0,
        count: 0,
        byCurrency: new Map<string, number>(),
      };
      entry.total += amount(inv);
      entry.count += 1;
      entry.byCurrency.set(
        inv.currency,
        (entry.byCurrency.get(inv.currency) ?? 0) + invoiceTotal(inv),
      );
      customers.set(key, entry);
    }

    // Money owed is owed whatever period is on screen, so this is all time
    const unpaid = live.filter((inv) => inv.status !== "paid");
    const drafts = invoices.filter((inv) => inv.status === "draft");

    // Who owes the most on invoices that have gone out, all time
    const owing = new Map<
      string,
      { name: string; total: number; count: number }
    >();
    for (const inv of unpaid) {
      if (inv.status === "draft") continue;
      const name = inv.customer.name.trim() || "No name";
      const entry = owing.get(name.toLowerCase()) ?? {
        name,
        total: 0,
        count: 0,
      };
      entry.total += amount(inv);
      entry.count += 1;
      owing.set(name.toLowerCase(), entry);
    }
    const owesMost =
      [...owing.values()].sort((a, b) => b.total - a.total)[0] ?? null;
    const overdue = invoices.filter((inv) => rowStatus(inv) === "overdue");

    return {
      now,
      before,
      chart,
      sparks: series(nowIndex - 11, 12),
      chartMonths: Array.from({ length: chartLength }, (_, i) => chartFrom + i),
      earliest,
      customers: [...customers.values()].sort((a, b) => b.total - a.total),
      owesMost,
      outstanding: unpaid.reduce((sum, inv) => sum + amount(inv), 0),
      unpaidDrafts: unpaid.filter((inv) => inv.status === "draft").length,
      unpaidSent: unpaid.filter((inv) => inv.status === "sent").length,
      drafts,
      draftsTotal: drafts.reduce((sum, inv) => sum + amount(inv), 0),
      overdue,
      overdueTotal: overdue.reduce((sum, inv) => sum + amount(inv), 0),
    };
  }, [invoices, rates, periodInfo, range, nowIndex]);

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return [...invoices]
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          b.createdAt.localeCompare(a.createdAt),
      )
      .filter((inv) => {
        // A month picked on the chart shows the invoices its bar counted
        if (tableMonth !== null) {
          if (inv.status === "cancelled") return false;
          if (monthIndex(inv.date) !== tableMonth) return false;
          const day = inv.date.slice(0, 10);
          if (range && (day < range.from || day > range.to)) return false;
        }
        if (filter === "overdue" && rowStatus(inv) !== "overdue") return false;
        if (filter !== "all" && filter !== "overdue" && inv.status !== filter)
          return false;
        if (!term) return true;
        return `${inv.customer.name} ${inv.invoiceNumber} ${inv.customer.email}`
          .toLowerCase()
          .includes(term);
      });
  }, [invoices, query, filter, tableMonth, range]);

  const visibleRows = showAll ? rows : rows.slice(0, 8);
  const chartValues = data.chart.map((month) => month[metric]);
  const formatMetric = (value: number) =>
    metric === "count" ? plural(value, "invoice") : money(value, shownCurrency);
  const sinceLabel = `Since ${monthLabel(data.earliest, true)}`;
  const periodPhrase = range
    ? periodInfo.label
    : periodInfo.label.toLowerCase();

  const changeCurrency = async (value: string) => {
    setCurrency(value);
    await saveSettings({
      defaultCurrency: value,
      updatedAt: new Date().toISOString(),
    });
  };

  const showInTable = (next: TableFilter) => {
    setFilter(next);
    setQuery("");
    setShowAll(false);
    document
      .getElementById("invoices")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const exportCsv = () => {
    const cell = (value: string | number) =>
      `"${String(value).replace(/"/g, '""')}"`;
    const lines = [
      ["Invoice", "Customer", "Issued", "Due", "Currency", "Amount", "Status"],
      ...rows.map((inv) => [
        inv.invoiceNumber,
        inv.customer.name.trim(),
        inv.date.slice(0, 10),
        inv.dueDate.slice(0, 10),
        inv.currency,
        invoiceTotal(inv),
        rowStatus(inv),
      ]),
    ].map((line) => line.map(cell).join(","));
    const url = URL.createObjectURL(
      new Blob([lines.join("\n")], { type: "text/csv" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "invoices.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const currencyOptions = CURRENCIES.includes(currency)
    ? CURRENCIES
    : [currency, ...CURRENCIES];
  const currencyPicker = (
    <Select value={currency} onValueChange={changeCurrency}>
      <SelectTrigger
        aria-label="Display currency"
        className={cn(
          "w-auto gap-2 rounded-full px-4 font-medium data-[size=default]:h-[38px]",
          SOFT_SHADOW,
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {currencyOptions.map((code) => (
            <SelectItem key={code} value={code}>
              {code}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );

  const tableFilters: { value: TableFilter; label: string }[] = [
    { value: "all", label: "All" },
    { value: "paid", label: "Paid" },
    { value: "sent", label: "Sent" },
    { value: "draft", label: "Draft" },
    ...(data.overdue.length
      ? [{ value: "overdue" as const, label: "Overdue" }]
      : []),
  ];

  // A period with nothing in it gets a plain note, not a "-100%" in red
  const emptyPeriod = data.now.count === 0;
  const emptyText = range
    ? "No invoices in these dates"
    : "No invoices in this period";
  const rollMoney = (value: number) => money(value, shownCurrency);

  // What needs chasing, shown as links under the Outstanding figure
  const notes = [
    data.overdue.length > 0 && {
      key: "overdue",
      text: `${data.overdue.length} overdue`,
      action: "Show overdue invoices",
      filter: "overdue" as const,
      icon: Clock,
      tint: "text-orange-600 dark:text-orange-400",
    },
    data.drafts.length > 0 && {
      key: "drafts",
      text: plural(data.drafts.length, "draft"),
      action: "Show drafts",
      filter: "draft" as const,
      icon: Pencil,
      tint: "text-blue-600 dark:text-blue-400",
    },
  ].filter((note) => note !== false);

  const stats = [
    {
      label: "Billed",
      value: <Rolling value={data.now.invoiced} format={rollMoney} />,
      spark: data.sparks.map((m) => m.invoiced),
      detail: emptyPeriod ? (
        emptyText
      ) : periodInfo.months ? (
        <Delta
          current={data.now.invoiced}
          previous={data.before.invoiced}
          comparedTo={periodInfo.previous}
        />
      ) : (
        sinceLabel
      ),
    },
    {
      label: "Paid",
      value: <Rolling value={data.now.collected} format={rollMoney} />,
      spark: data.sparks.map((m) => m.collected),
      detail: emptyPeriod ? (
        emptyText
      ) : periodInfo.months ? (
        <Delta
          current={data.now.collected}
          previous={data.before.collected}
          comparedTo={periodInfo.previous}
        />
      ) : (
        sinceLabel
      ),
    },
    {
      label: "Outstanding",
      value: <Rolling value={data.outstanding} format={rollMoney} />,
      spark: data.sparks.map((m) => m.outstanding),
      detail:
        notes.length > 0 ? (
          <span className="flex flex-wrap gap-x-3.5 gap-y-0.5">
            {notes.map((note) => (
              <button
                key={note.key}
                type="button"
                onClick={() => showInTable(note.filter)}
                aria-label={`${note.text}. ${note.action}`}
                className={cn(
                  "-mx-1 inline-flex items-center gap-1.5 rounded-md px-1 transition-[color,scale] duration-150 hover:text-black active:scale-[0.97] dark:hover:text-white",
                  FOCUS,
                )}
              >
                <note.icon
                  className={cn("h-3.5 w-3.5 shrink-0", note.tint)}
                  aria-hidden="true"
                />
                <span className="font-medium text-black dark:text-white">
                  {note.text}
                </span>
              </button>
            ))}
          </span>
        ) : data.unpaidDrafts + data.unpaidSent > 0 ? (
          `${data.unpaidDrafts} draft, ${data.unpaidSent} sent`
        ) : (
          "Nothing waiting to be paid"
        ),
    },
  ];

  const invoicedTotal = data.now.invoiced || 1;

  return (
    <div
      className={cn(
        "mx-auto w-full max-w-7xl px-4 pb-8 pt-6 sm:px-7",
        !session && "min-h-screen",
      )}
    >
      {topBarSlot && createPortal(currencyPicker, topBarSlot)}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[1.375rem] font-semibold tracking-[-0.02em] text-black dark:text-white">
            Overview
          </h1>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {topBarSlot === null && currencyPicker}
          <Segmented
            value={range ? null : period}
            onChange={(value) => {
              setPeriod(value);
              setRange(null);
              setTableMonth(null);
            }}
            options={PERIODS}
            label="Period"
            className="max-sm:w-full"
            stretch
          />
          <DateRangePicker
            range={range}
            onChange={(value) => {
              setRange(value);
              setTableMonth(null);
            }}
            onClear={() => {
              setRange(null);
              setTableMonth(null);
            }}
          />
        </div>
      </div>

      {isLoading || !rates ? (
        <DashboardSkeleton />
      ) : loadFailed ? (
        <div className={cn(CARD, "mt-5 px-6 py-12 text-center")}>
          <p className="font-medium text-black dark:text-white">
            Your invoices could not be loaded.
          </p>
          <p className="mt-1 text-sm text-(--muted)">
            Check your connection and reload the page.
          </p>
        </div>
      ) : invoices.length === 0 ? (
        <div className={cn(CARD, "mt-5 px-6 py-14 text-center")}>
          <p className="font-medium text-black dark:text-white">
            No invoices yet
          </p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-(--muted)">
            Create your first invoice and your totals, chart and customers will
            show up here.
          </p>
          <Link href="/invoices/create" className={cn(BUTTON, "mt-5")}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New invoice
          </Link>
        </div>
      ) : (
        <>
          {/* ── Totals ─────────────────────────────────────────── */}
          <section className={cn(CARD, "mt-5 overflow-hidden")}>
            <div className="grid sm:grid-cols-3">
              {stats.map((stat, i) => (
                <div
                  key={stat.label}
                  className={cn(
                    "min-w-0 border-(--border) px-4 py-3 sm:px-5 sm:py-3.5",
                    i > 0 && "max-sm:border-t sm:border-l",
                  )}
                >
                  <p className="text-sm text-(--muted)">{stat.label}</p>
                  <div className="mt-0.5 flex items-center justify-between gap-2.5">
                    <p className="text-[1.375rem] font-semibold leading-tight tracking-[-0.02em] text-black tabular-nums dark:text-white">
                      {stat.value}
                    </p>
                    <Sparkline values={stat.spark} />
                  </div>
                  <div className="mt-0.5 text-[0.8125rem] text-(--muted)">
                    {stat.detail}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ── Chart and customers ────────────────────────────── */}
          <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_372px]">
            <section
              className={cn(CARD, "flex flex-col px-4 py-[22px] sm:px-6")}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-medium text-black dark:text-white">
                    {metric === "count"
                      ? "Number of invoices"
                      : METRICS.find((m) => m.value === metric)?.label}
                    , {periodPhrase}
                  </h2>
                </div>
                <Segmented
                  value={metric}
                  onChange={setMetric}
                  options={METRICS}
                  label="Chart shows"
                />
              </div>
              {emptyPeriod ? (
                <div className="mt-[22px] grid min-h-[250px] flex-1 place-content-center px-6 text-center max-lg:h-[220px] max-lg:min-h-0 max-lg:flex-none">
                  <p className="font-medium text-black dark:text-white">
                    {emptyText}
                  </p>
                  <p className="mt-1 text-sm text-(--muted)">
                    Try a wider range or another period.
                  </p>
                </div>
              ) : (
                <BarChart
                  values={chartValues}
                  months={data.chartMonths}
                  pinned={tableMonth}
                  onPin={(month) => {
                    setTableMonth((current) =>
                      current === month ? null : month,
                    );
                    setShowAll(false);
                  }}
                  formatValue={formatMetric}
                  axisCurrency={metric === "count" ? null : shownCurrency}
                />
              )}
            </section>

            <section
              className={cn(CARD, "flex flex-col px-4 py-[22px] sm:px-6")}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-medium text-black dark:text-white">
                    Customers
                  </h2>
                  <p className="text-sm text-(--muted)">{periodInfo.label}</p>
                </div>
                <Link href="/customers" className={BUTTON}>
                  View all
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              {data.customers.length === 0 ? (
                <p className="py-10 text-center text-sm text-(--muted)">
                  {emptyText}.
                </p>
              ) : (
                <>
                  <CustomerDonut
                    total={String(data.customers.length)}
                    totalLabel={
                      data.customers.length === 1 ? "Customer" : "Customers"
                    }
                    rows={[
                      ...data.customers.slice(0, 5).map((customer) => ({
                        name: customer.name,
                        share: (customer.total / invoicedTotal) * 100,
                      })),
                      ...(data.customers.length > 5
                        ? [
                            {
                              name: `${data.customers.length - 5} others`,
                              other: true,
                              share:
                                (data.customers
                                  .slice(5)
                                  .reduce((sum, c) => sum + c.total, 0) /
                                  invoicedTotal) *
                                100,
                            },
                          ]
                        : []),
                    ]}
                  />
                  <p className="mt-4 flex items-center gap-2.5 rounded-[14px] bg-(--fill) px-3.5 py-3 text-[0.8125rem] text-(--muted)">
                    {data.owesMost ? (
                      <>
                        <Clock
                          className="h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400"
                          aria-hidden="true"
                        />
                        <span className="flex min-w-0 whitespace-nowrap">
                          <span className="truncate font-medium text-black dark:text-white">
                            {data.owesMost.name}
                          </span>
                          <span>
                            &nbsp;owes {rollMoney(data.owesMost.total)} on{" "}
                            {plural(data.owesMost.count, "invoice")}
                          </span>
                        </span>
                      </>
                    ) : (
                      <>
                        <Check
                          className="h-4 w-4 shrink-0 text-green-600 dark:text-green-400"
                          aria-hidden="true"
                        />
                        No customer owes you anything
                      </>
                    )}
                  </p>
                </>
              )}
            </section>
          </div>

          {/* ── Invoices ───────────────────────────────────────── */}
          <section
            id="invoices"
            className={cn(CARD, "mt-5 scroll-mt-20 overflow-hidden")}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-[22px] sm:px-6">
              <div>
                <h2 className="text-base font-medium text-black dark:text-white">
                  Invoices
                </h2>
                {tableMonth === null ? (
                  <p className="text-sm text-(--muted)">
                    {invoices.length} in total
                  </p>
                ) : (
                  <p
                    aria-live="polite"
                    className="flex items-center gap-1 text-sm text-(--muted)"
                  >
                    {rows.length} in {monthLabel(tableMonth, true)}
                    <button
                      type="button"
                      onClick={() => setTableMonth(null)}
                      aria-label={`Stop showing only ${monthLabel(tableMonth, true)}`}
                      className="grid size-6 place-items-center rounded-full text-(--muted) outline-none transition-colors hover:bg-(--fill) hover:text-black focus-visible:ring-[1.5px] focus-visible:ring-ring dark:hover:text-white"
                    >
                      <X className="size-3.5" />
                    </button>
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
                <InputGroup className="h-[38px] w-[210px] rounded-full max-sm:w-full">
                  <InputGroupAddon>
                    <Search aria-hidden="true" />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="invoice-search"
                    type="search"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setShowAll(false);
                    }}
                    placeholder="Search invoices"
                    aria-label="Search invoices"
                  />
                </InputGroup>
                <Segmented
                  value={filter}
                  onChange={(value) => {
                    setFilter(value);
                    setShowAll(false);
                  }}
                  options={tableFilters}
                  label="Status"
                />
                <button type="button" onClick={exportCsv} className={BUTTON}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Export
                </button>
              </div>
            </div>

            <table className="mt-3 w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-(--border) text-left text-[0.8125rem] text-(--muted)">
                  <th className="py-2.5 pl-4 pr-3 font-normal sm:pl-6 md:w-[32%]">
                    Customer
                  </th>
                  <th className="px-3 py-2.5 font-normal max-md:hidden md:w-[17%]">
                    Issued
                  </th>
                  <th className="px-3 py-2.5 font-normal max-md:hidden md:w-[21%]">
                    Due
                  </th>
                  <th className="px-3 py-2.5 font-normal md:w-[14%]">Status</th>
                  <th className="py-2.5 pl-3 pr-4 text-right font-normal sm:pr-6">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="border-b border-(--border) px-4 py-10 text-center text-(--muted)"
                    >
                      No invoices match.
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((inv) => {
                    const status = rowStatus(inv);
                    const hint = dueHint(inv, status);
                    return (
                      <tr
                        key={inv.id}
                        className="relative border-b border-(--border) transition-colors duration-150 hover:bg-(--fill) active:bg-(--fill)"
                      >
                        <td className="py-3 pl-4 pr-3 sm:pl-6">
                          <Link
                            href={`/invoices/${inv.id}`}
                            onClick={(e) => {
                              // Modified clicks keep the link, for a new tab
                              if (
                                e.metaKey ||
                                e.ctrlKey ||
                                e.shiftKey ||
                                e.altKey
                              )
                                return;
                              e.preventDefault();
                              setOpenId(inv.id);
                            }}
                            // Stretched over the row, so anywhere on it opens the quick view
                            className="flex min-w-0 items-center gap-3 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-blue-600"
                          >
                            <CustomerTile
                              name={inv.customer.name}
                              className="max-sm:hidden"
                            />
                            <span className="min-w-0">
                              <span className="block truncate font-medium text-black dark:text-white">
                                {inv.customer.name.trim() || "No name"}
                              </span>
                              <span className="block font-mono text-[0.8125rem] text-(--muted)">
                                {inv.invoiceNumber}
                              </span>
                            </span>
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-(--muted) max-md:hidden">
                          {formatDate(inv.date)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 max-md:hidden">
                          <span className="block text-black dark:text-white">
                            {formatDate(inv.dueDate)}
                          </span>
                          {hint && (
                            <span
                              className={cn(
                                "block text-[0.8125rem]",
                                status === "overdue"
                                  ? "text-orange-700 dark:text-orange-400"
                                  : "text-(--muted)",
                              )}
                            >
                              {hint}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <StatusChip status={status} />
                        </td>
                        <td className="whitespace-nowrap py-3 pl-3 pr-4 text-right text-[0.9375rem] font-medium text-black tabular-nums sm:pr-6 dark:text-white">
                          {money(invoiceTotal(inv), inv.currency, true)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm text-(--muted) sm:px-6">
              <span>
                Showing {visibleRows.length} of {rows.length}
              </span>
              {rows.length > 8 && (
                <button
                  type="button"
                  onClick={() => setShowAll((value) => !value)}
                  className={BUTTON}
                >
                  {showAll ? "Show fewer" : `Show all ${rows.length}`}
                </button>
              )}
            </div>
          </section>
        </>
      )}

      <InvoiceQuickView
        invoice={invoices.find((inv) => inv.id === openId) ?? null}
        onClose={() => setOpenId(null)}
        onChanged={(updated) =>
          setInvoices((prev) =>
            prev.map((inv) => (inv.id === updated.id ? updated : inv)),
          )
        }
        onDeleted={(id) =>
          setInvoices((prev) => prev.filter((inv) => inv.id !== id))
        }
      />
    </div>
  );
}
