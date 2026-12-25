"use client";

/**
 * Narrows a list to a stretch of time: a rolling period (last 6 months), one
 * calendar month, or any two dates.
 */

import { useState } from "react";
import {
  endOfMonth,
  endOfYear,
  format,
  parse,
  startOfMonth,
  startOfYear,
  subMonths,
  subYears,
} from "date-fns";
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
} from "@/app/components/shared/icons";
import { Button } from "@/app/components/ui/button";
import { Calendar } from "@/app/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/app/components/ui/popover";
import Segmented from "@/app/components/shared/Segmented";
import { cn } from "@/app/lib/utils";

const DAY = "yyyy-MM-dd";

const PERIODS = [
  { id: "this-month", label: "This month" },
  { id: "last-month", label: "Last month" },
  { id: "3-months", label: "Last 3 months" },
  { id: "6-months", label: "Last 6 months" },
  { id: "12-months", label: "Last 12 months" },
  { id: "this-year", label: "This year" },
  { id: "last-year", label: "Last year" },
] as const;

type PeriodId = (typeof PERIODS)[number]["id"];

export type DateFilter =
  | { kind: "all" }
  | { kind: "period"; id: PeriodId }
  /** month is 0 for January. */
  | { kind: "month"; year: number; month: number }
  /** Both ends are days written as yyyy-MM-dd. */
  | { kind: "range"; from: string; to: string };

export const ANY_TIME: DateFilter = { kind: "all" };

/** First and last day the filter lets through, or null for any time. */
export function dateFilterBounds(
  filter: DateFilter,
  today = new Date(),
): { from: string; to: string } | null {
  const days = (from: Date, to: Date) => ({
    from: format(from, DAY),
    to: format(to, DAY),
  });
  switch (filter.kind) {
    case "all":
      return null;
    case "range":
      return { from: filter.from, to: filter.to };
    case "month": {
      const first = new Date(filter.year, filter.month, 1);
      return days(first, endOfMonth(first));
    }
    case "period":
      switch (filter.id) {
        case "this-month":
          return days(startOfMonth(today), endOfMonth(today));
        case "last-month": {
          const last = subMonths(today, 1);
          return days(startOfMonth(last), endOfMonth(last));
        }
        case "3-months":
          return days(subMonths(today, 3), today);
        case "6-months":
          return days(subMonths(today, 6), today);
        case "12-months":
          return days(subMonths(today, 12), today);
        case "this-year":
          return days(startOfYear(today), endOfYear(today));
        case "last-year": {
          const last = subYears(today, 1);
          return days(startOfYear(last), endOfYear(last));
        }
      }
  }
}

/** True when a date (yyyy-MM-dd or a full ISO time) passes the filter. */
export function matchesDateFilter(
  date: string,
  bounds: { from: string; to: string } | null,
): boolean {
  if (!bounds) return true;
  const day = date.slice(0, 10);
  return day >= bounds.from && day <= bounds.to;
}

function label(filter: DateFilter): string {
  switch (filter.kind) {
    case "all":
      return "Any time";
    case "period":
      return PERIODS.find((p) => p.id === filter.id)!.label;
    case "month":
      return format(new Date(filter.year, filter.month, 1), "MMMM yyyy");
    case "range": {
      const from = parse(filter.from, DAY, new Date());
      const to = parse(filter.to, DAY, new Date());
      if (filter.from === filter.to) return format(from, "d MMM yyyy");
      return from.getFullYear() === to.getFullYear()
        ? `${format(from, "d MMM")} to ${format(to, "d MMM yyyy")}`
        : `${format(from, "d MMM yyyy")} to ${format(to, "d MMM yyyy")}`;
    }
  }
}

const MONTHS = Array.from({ length: 12 }, (_, month) =>
  format(new Date(2000, month, 1), "MMM"),
);

type Tab = "period" | "month" | "range";

export default function DateFilterButton({
  value,
  onChange,
  className,
}: {
  value: DateFilter;
  onChange: (value: DateFilter) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>(
    value.kind === "all" ? "period" : value.kind,
  );
  const [year, setYear] = useState(
    value.kind === "month" ? value.year : new Date().getFullYear(),
  );

  const choose = (next: DateFilter) => {
    onChange(next);
    setOpen(false);
  };

  const range =
    value.kind === "range"
      ? {
          from: parse(value.from, DAY, new Date()),
          to: parse(value.to, DAY, new Date()),
        }
      : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={`Filter by issue date: ${label(value)}`}
          className={cn("h-[38px] rounded-full font-normal", className)}
        >
          <CalendarIcon
            data-icon="inline-start"
            className="text-(--muted)"
            aria-hidden="true"
          />
          {label(value)}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[304px] gap-3 p-3">
        <Segmented
          label="How to pick the dates"
          value={tab}
          onChange={setTab}
          options={[
            { value: "period", label: "Period" },
            { value: "month", label: "Month" },
            { value: "range", label: "Dates" },
          ]}
          className="w-full [&>*]:flex-1"
        />

        {tab === "period" && (
          <ul className="flex flex-col">
            {[{ id: "all" as const, label: "Any time" }, ...PERIODS].map(
              (period) => {
                const active =
                  period.id === "all"
                    ? value.kind === "all"
                    : value.kind === "period" && value.id === period.id;
                return (
                  <li key={period.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        choose(
                          period.id === "all"
                            ? ANY_TIME
                            : { kind: "period", id: period.id },
                        )
                      }
                      className={cn(
                        "flex h-9 w-full items-center justify-between rounded-lg px-2.5 text-sm outline-none transition-colors hover:bg-(--fill) focus-visible:bg-(--fill)",
                        active
                          ? "font-medium text-black dark:text-white"
                          : "text-(--muted) hover:text-black dark:hover:text-white",
                      )}
                    >
                      {period.label}
                      {active && (
                        <Check className="size-4" aria-hidden="true" />
                      )}
                    </button>
                  </li>
                );
              },
            )}
          </ul>
        )}

        {tab === "month" && (
          <div>
            <div className="flex items-center justify-between">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setYear((y) => y - 1)}
                aria-label="Previous year"
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <p
                className="text-sm font-medium tabular-nums text-black dark:text-white"
                aria-live="polite"
              >
                {year}
              </p>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setYear((y) => y + 1)}
                aria-label="Next year"
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1">
              {MONTHS.map((name, month) => {
                const active =
                  value.kind === "month" &&
                  value.year === year &&
                  value.month === month;
                return (
                  <Button
                    key={name}
                    type="button"
                    variant={active ? "default" : "ghost"}
                    aria-pressed={active}
                    aria-label={format(new Date(year, month, 1), "MMMM yyyy")}
                    onClick={() => choose({ kind: "month", year, month })}
                    className="h-9 font-normal"
                  >
                    {name}
                  </Button>
                );
              })}
            </div>
          </div>
        )}

        {tab === "range" && (
          <Calendar
            mode="range"
            selected={range}
            defaultMonth={range?.from}
            onSelect={(next) => {
              if (!next?.from) return onChange(ANY_TIME);
              onChange({
                kind: "range",
                from: format(next.from, DAY),
                to: format(next.to ?? next.from, DAY),
              });
            }}
            className="mx-auto p-0"
          />
        )}
      </PopoverContent>
    </Popover>
  );
}
