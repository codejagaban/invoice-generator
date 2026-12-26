"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import type {
  ActivityKind,
  AdminPeriod,
  AdminStats,
  Figure,
  Series,
} from "@/app/lib/admin-stats";
import { money, plural, type RowStatus } from "@/app/lib/invoice-display";
import { cn } from "@/app/lib/utils";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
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
import { Skeleton } from "@/app/components/ui/skeleton";
import { useConfirm } from "@/app/components/shared/ConfirmDialog";
import CustomerTile from "@/app/components/shared/CustomerTile";
import IconTile, { type TileTone } from "@/app/components/shared/IconTile";
import {
  AlertTriangle,
  Clock,
  FileText,
  Phone,
  Search,
  Send,
  User,
  UserPlus,
  type AppIcon,
} from "@/app/components/shared/icons";
import { Page, PageHeader, SURFACE } from "@/app/components/shared/Page";
import Segmented from "@/app/components/shared/Segmented";
import { STATUS } from "@/app/components/shared/StatusBadge";
import { setSendingBlocked } from "./actions";

/** Asks first when blocking, then changes whether the account can email. */
type ChangeSending = (id: string, name: string, block: boolean) => void;

/** Bright chart colours. Some are pale on white, so each always has a label. */
const COLOURS =
  "[--blue:#2f8fff] [--gray:#d6d6de] [--green:#1fc16b] [--orange:#ff8a1f] [--purple:#7a2ff2] [--silver:#6f6f7a] dark:[--blue:#45a6ff] dark:[--gray:#4a4a55] dark:[--green:#2bd079] dark:[--purple:#8a3ffc] dark:[--silver:#d0d0d8]";

/** A colour means the same everywhere here: accounts blue, invoices purple, emails grey. */
const SERIES: {
  value: Series;
  label: string;
  one: string;
  icon: AppIcon;
  tone: TileTone;
  colour: string;
  /** Soft wash behind the number that is showing in the chart. */
  wash: string;
}[] = [
  {
    value: "signups",
    label: "Sign-ups",
    one: "sign-up",
    icon: UserPlus,
    tone: "blue",
    colour: "var(--blue)",
    wash: "bg-(--blue)/10 dark:bg-(--blue)/16",
  },
  {
    value: "invoices",
    label: "Invoices",
    one: "invoice",
    icon: FileText,
    tone: "purple",
    colour: "var(--purple)",
    wash: "bg-(--purple)/10 dark:bg-(--purple)/16",
  },
  {
    value: "emails",
    label: "Emails",
    one: "email",
    icon: Send,
    tone: "gray",
    colour: "var(--silver)",
    wash: "bg-(--silver)/10 dark:bg-(--silver)/16",
  },
];

const KINDS: Record<
  ActivityKind,
  { icon: AppIcon; tone: TileTone; text: (detail: string | null) => string }
> = {
  signup: { icon: UserPlus, tone: "blue", text: () => "Created an account" },
  invoice: {
    icon: FileText,
    tone: "purple",
    text: (n) => `Made invoice ${n ?? ""}`,
  },
  email: {
    icon: Send,
    tone: "gray",
    text: (n) => (n ? `Emailed invoice ${n}` : "Emailed a deleted invoice"),
  },
  held: {
    icon: Clock,
    tone: "orange",
    text: (n) => (n ? `Invoice ${n} was held` : "A deleted invoice was held"),
  },
};

const ROWS = 8;
/** Activity rows are shorter, so one more fills the same height. */
const ACTIVITY_ROWS = 9;
const TITLE = "text-base font-medium text-black dark:text-white";
const CARD = cn(SURFACE, "flex flex-col px-4 py-[22px] sm:px-6");
/** The drawing beside its key, or above it where the card is narrow. */
const FIGURE_ROW =
  "mt-6 flex flex-1 flex-wrap content-start items-center gap-x-8 gap-y-6";
const KEY = "grid min-w-[190px] flex-1 gap-1";

function change({ now, before }: Figure, previous: string): string {
  if (before === null) return "Since the start";
  if (before === now) return `Same as the ${previous}`;
  const by = Math.abs(now - before).toLocaleString("en-GB");
  return `${by} ${now > before ? "more" : "fewer"} than the ${previous}`;
}

/** Tidy whole numbers from 0 to just past the value, in five steps at most. */
function axisTicks(value: number): number[] {
  const power = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(value, 1))) - 1);
  const step =
    [1, 2, 5, 10, 20].map((n) => n * power).find((n) => value <= n * 5) ??
    20 * power;
  const steps = Math.max(2, Math.ceil(value / step));
  return Array.from({ length: steps + 1 }, (_, i) => i * step);
}

/**
 * A smooth line through the points that never dips below or rises above
 * them, so a quiet month cannot look like a negative one.
 */
function linePath(points: { x: number; y: number }[]): string {
  const slopes = points
    .slice(1)
    .map((p, i) => (p.y - points[i].y) / (p.x - points[i].x));
  const tangents = points.map((_, i) => {
    const before = slopes[i - 1] ?? 0;
    const after = slopes[i] ?? 0;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  return points
    .map((p, i) => {
      if (i === 0) return `M${p.x} ${p.y}`;
      const last = points[i - 1];
      const third = (p.x - last.x) / 3;
      return `C${last.x + third} ${last.y + tangents[i - 1] * third} ${p.x - third} ${p.y - tangents[i] * third} ${p.x} ${p.y}`;
    })
    .join("");
}

type View = "line" | "bars";
const VIEWS: { value: View; label: string }[] = [
  { value: "line", label: "Line" },
  { value: "bars", label: "Bars" },
];

/** The chosen metrics on one shared scale, as lines or as grouped bars. */
function Growth({
  bars,
  series,
  summary,
  onShowAll,
}: {
  bars: AdminStats["bars"];
  series: typeof SERIES;
  /** Shown until a point is picked. */
  summary: string;
  /** Set while the chart is filtered to one metric. */
  onShowAll?: () => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [view, setView] = useState<View>("line");
  const count = bars.length;
  const selected = picked !== null && picked < count ? picked : null;
  const ticks = axisTicks(
    Math.max(...bars.flatMap((bar) => series.map((item) => bar[item.value]))),
  );
  const max = ticks[ticks.length - 1];
  const every = Math.ceil(count / 6);
  // Lines run edge to edge; bars need half a step of room on each side
  const edgeToEdge = view === "line" && count > 1;
  const step = 100 / (edgeToEdge ? count - 1 : count);
  const centre = (i: number) => (edgeToEdge ? i : i + 0.5) * step;
  const lines = series.map((item) => {
    const points = bars.map((bar, i) => ({
      x: centre(i),
      y: 100 - (bar[item.value] / max) * 100,
    }));
    return { ...item, points, path: linePath(points) };
  });

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 text-sm text-(--muted)">
        {/* Room for two lines on a phone, so picking a point moves nothing */}
        <p aria-live="polite" className="mr-auto max-sm:min-h-10 max-sm:w-full">
          {selected === null ? (
            summary
          ) : (
            <>
              <span className="font-medium text-black tabular-nums dark:text-white">
                {series
                  .map((item) => plural(bars[selected][item.value], item.one))
                  .join(", ")}
              </span>{" "}
              {bars[selected].full}
            </>
          )}
        </p>
        {onShowAll && (
          <button
            type="button"
            onClick={onShowAll}
            className="-m-2 shrink-0 cursor-pointer rounded-full p-2 transition-colors hover:text-black focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:text-white"
          >
            Show all three
          </button>
        )}
        <Segmented
          value={view}
          onChange={setView}
          options={VIEWS}
          label="Chart type"
          className="max-sm:ml-auto"
        />
      </div>
      <div className="relative mt-6 h-[240px] pl-10 sm:h-[280px]">
        {ticks.map((tick) => (
          <div
            key={tick}
            aria-hidden="true"
            className="absolute inset-x-0"
            style={{ top: `${(1 - tick / max) * 100}%` }}
          >
            <span className="absolute -top-2 left-0 text-xs tracking-normal tabular-nums text-(--muted)">
              {tick.toLocaleString("en-GB")}
            </span>
            {/* Dashed above a solid floor */}
            <span
              className={cn(
                "absolute left-10 right-0 h-px",
                tick === 0
                  ? "bg-(--border)"
                  : "bg-[repeating-linear-gradient(to_right,var(--border)_0_3px,transparent_3px_8px)]",
              )}
            />
          </div>
        ))}
        <div
          onMouseLeave={() => setPicked(null)}
          className="absolute inset-y-0 left-10 right-0"
        >
          {view === "line" && (
            <>
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            // The shading fades out sideways, so it never ends in a wall
            className="absolute inset-0 size-full mask-[linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]"
          >
            <defs>
              {lines.map((line) => (
                <linearGradient
                  key={line.value}
                  id={`growth-${line.value}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0" style={{ stopColor: line.colour, stopOpacity: 0.32 }} />
                  <stop offset="1" style={{ stopColor: line.colour, stopOpacity: 0 }} />
                </linearGradient>
              ))}
            </defs>
            {lines.map((line) => (
              <path
                key={line.value}
                d={`${line.path}L${line.points[count - 1].x} 100L${line.points[0].x} 100Z`}
                fill={`url(#growth-${line.value})`}
              />
            ))}
          </svg>
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 size-full overflow-visible"
          >
            {lines.map((line) => (
              <path
                key={line.value}
                d={line.path}
                fill="none"
                stroke={line.colour}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {selected !== null && (
            <span
              aria-hidden="true"
              className="absolute inset-y-0 w-px -translate-x-1/2 bg-(--muted)/50"
              style={{ left: `${lines[0].points[selected].x}%` }}
            />
          )}
          {lines.map((line) => {
            const point = line.points[selected ?? count - 1];
            return (
              <span
                key={line.value}
                aria-hidden="true"
                className="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-(--background)"
                style={{
                  left: `${point.x}%`,
                  top: `${point.y}%`,
                  background: line.colour,
                }}
              />
            );
          })}
            </>
          )}
          <div className="absolute inset-0">
            {bars.map((bar, i) => (
              <button
                key={bar.full}
                type="button"
                onMouseEnter={() => setPicked(i)}
                onFocus={() => setPicked(i)}
                onBlur={() => setPicked(null)}
                onClick={() => setPicked(i)}
                aria-label={`${bar.full}: ${series
                  .map((item) => plural(bar[item.value], item.one))
                  .join(", ")}`}
                style={{
                  left: `${Math.max(0, centre(i) - step / 2)}%`,
                  right: `${Math.max(0, 100 - centre(i) - step / 2)}%`,
                }}
                className="absolute inset-y-0 flex items-end justify-center gap-px rounded-[6px] px-px focus-visible:outline-2 focus-visible:outline-blue-600 sm:gap-0.5 sm:px-1"
              >
                {view === "bars" &&
                  series.map((item) => (
                    <span
                      key={item.value}
                      className={cn(
                        "min-h-0.5 max-w-6 flex-1 transition-[height,opacity] duration-300 ease-out motion-reduce:transition-none",
                        count > 14
                          ? "rounded-t-[2px]"
                          : "rounded-t-[6px] max-sm:rounded-t-[3px]",
                        bar[item.value] === 0 && "opacity-40",
                        selected !== null && selected !== i && "opacity-35",
                      )}
                      style={{
                        height: `${(bar[item.value] / max) * 100}%`,
                        background: item.colour,
                      }}
                    />
                  ))}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="relative ml-10 mt-3 h-4 text-xs tracking-normal text-(--muted)"
      >
        {bars.map(
          (bar, i) =>
            i % every === 0 && (
              <span
                key={bar.full}
                className={cn(
                  "absolute whitespace-nowrap",
                  // The last one ends at the edge instead of running past it
                  edgeToEdge && i === count - 1
                    ? "-translate-x-full"
                    : "-translate-x-1/2",
                )}
                style={{ left: `${centre(i)}%` }}
              >
                {bar.label}
              </span>
            ),
        )}
      </div>
    </>
  );
}

/** One ring for each step after joining, filled by the share who got there. */
function Steps({ steps }: { steps: AdminStats["steps"] }) {
  if (steps.joined === 0) {
    return (
      <p className="mt-1 text-sm text-(--muted)">
        Nobody joined in this period.
      </p>
    );
  }
  const rings = [
    { label: "Made an invoice", count: steps.made, colour: "var(--blue)", radius: 92 },
    { label: "Marked one sent", count: steps.sent, colour: "var(--silver)", radius: 72 },
    { label: "Got one paid", count: steps.paid, colour: "var(--green)", radius: 52 },
  ].map((ring) => ({
    ...ring,
    share: Math.round((ring.count / steps.joined) * 100),
  }));
  return (
    <div className={FIGURE_ROW}>
      <svg
        viewBox="0 0 200 200"
        aria-hidden="true"
        className="mx-auto size-[190px] shrink-0 -rotate-90"
      >
        {rings.map((ring) => (
          <g
            key={ring.label}
            fill="none"
            stroke={ring.colour}
            strokeWidth="12"
            strokeLinecap="round"
          >
            {/* What is left of the ring, dashed like the dashboard's */}
            <circle
              cx="100"
              cy="100"
              r={ring.radius}
              stroke="var(--border)"
              strokeWidth="1"
              strokeDasharray="3 3"
              strokeLinecap="butt"
            />
            <circle
              cx="100"
              cy="100"
              r={ring.radius}
              pathLength="100"
              strokeDasharray={`${ring.share} 100`}
              // A round cap would leave a dot at zero
              visibility={ring.count === 0 ? "hidden" : undefined}
              className="transition-[stroke-dasharray] duration-500 ease-out motion-reduce:transition-none"
            />
          </g>
        ))}
      </svg>
      <dl className={KEY}>
        {rings.map((ring) => (
          <div key={ring.label} className="flex items-center gap-2.5 py-1 text-sm">
            <dt className="flex items-center gap-2.5 text-black dark:text-white">
              <span
                aria-hidden="true"
                className="size-3 rounded-full"
                style={{ background: ring.colour }}
              />
              {ring.label}
              <span className="text-(--muted) tabular-nums">{ring.count}</span>
            </dt>
            <dd className="ml-auto font-medium text-black tabular-nums dark:text-white">
              {ring.share}%
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** One colour per currency whatever its rank; the rest share a gray. */
const CURRENCY_COLOURS: Record<string, string> = {
  GBP: "var(--blue)",
  USD: "var(--silver)",
  EUR: "var(--orange)",
  NGN: "var(--green)",
};

/** One bar split by how many invoices were billed in each currency. */
function Currencies({ billed }: { billed: AdminStats["billed"] }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const total = billed.reduce((sum, row) => sum + row.count, 0);
  if (total === 0) {
    return (
      <p className="mt-1 text-sm text-(--muted)">
        No sent or paid invoices in this period.
      </p>
    );
  }
  const colour = (currency: string) =>
    CURRENCY_COLOURS[currency] ?? "var(--gray)";
  const active = billed.find((row) => row.currency === hovered);
  return (
    <div className={FIGURE_ROW} onMouseLeave={() => setHovered(null)}>
      <div className="flex w-full flex-col justify-center xl:h-[190px]">
        <p className="text-[2.5rem] font-semibold leading-none tracking-[-0.01em] text-black dark:text-white">
          {(active?.count ?? total).toLocaleString("en-GB")}
        </p>
        <p className="mt-1.5 text-sm text-(--muted)">
          {active ? `billed in ${active.currency}` : "sent or paid"}
        </p>
        <div
          aria-hidden="true"
          // Thin, round and dashed like the dashboard ring
          className="mt-5 flex gap-[5px] rounded-full border border-dashed border-(--border) p-1.5"
        >
          {billed.map((row) => (
            <span
              key={row.currency}
              onMouseEnter={() => setHovered(row.currency)}
              className={cn(
                "h-[13px] min-w-[18px] rounded-full transition-opacity duration-150",
                active && active !== row && "opacity-30",
              )}
              style={{ flex: `${row.count} 1 0`, background: colour(row.currency) }}
            />
          ))}
        </div>
      </div>
      <dl className={KEY}>
        {billed.map((row) => (
          <div
            key={row.currency}
            onMouseEnter={() => setHovered(row.currency)}
            className={cn(
              "flex items-center gap-2.5 py-1 text-sm transition-opacity duration-150",
              active && active !== row && "opacity-50",
            )}
          >
            <dt className="flex items-center gap-2.5 text-black dark:text-white">
              <span
                aria-hidden="true"
                className="size-3 rounded-full"
                style={{ background: colour(row.currency) }}
              />
              {row.currency}
              <span className="text-(--muted)">{row.count}</span>
            </dt>
            <dd className="ml-auto truncate font-medium text-black tabular-nums dark:text-white">
              {money(row.total, row.currency)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const STATUS_ROWS: { key: RowStatus; fill: string }[] = [
  { key: "paid", fill: "bg-(--green)" },
  { key: "sent", fill: "bg-(--blue)" },
  { key: "overdue", fill: "bg-(--orange)" },
  { key: "draft", fill: "bg-(--gray)" },
  { key: "cancelled", fill: "bg-(--silver)" },
];

/** A hundred squares shared out by status, each about one invoice in a hundred. */
function Statuses({ statuses }: { statuses: AdminStats["statuses"] }) {
  const [hovered, setHovered] = useState<RowStatus | null>(null);
  const rows = STATUS_ROWS.map((row) => ({
    ...row,
    count: statuses[row.key],
  })).filter((row) => row.count > 0);
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  if (total === 0) {
    return (
      <p className="mt-1 text-sm text-(--muted)">
        No invoices made in this period.
      </p>
    );
  }
  // Every status present gets a square; the largest gives up what that takes
  const squares = rows.map((row) =>
    Math.max(1, Math.round((row.count / total) * 100)),
  );
  squares[squares.indexOf(Math.max(...squares))] +=
    100 - squares.reduce((sum, n) => sum + n, 0);
  const cells = rows.flatMap((row, i) => Array<typeof row>(squares[i]).fill(row));

  return (
    <div
      className={FIGURE_ROW}
      onMouseLeave={() => setHovered(null)}
    >
      <div
        aria-hidden="true"
        className="mx-auto grid size-[190px] shrink-0 grid-flow-col grid-cols-10 grid-rows-10"
      >
        {cells.map((row, i) => (
          <span
            key={i}
            onMouseEnter={() => setHovered(row.key)}
            className="p-[1.5px]"
          >
            <span
              className={cn(
                "block size-full rounded-[4px] transition-opacity duration-150",
                row.fill,
                hovered && hovered !== row.key && "opacity-25",
              )}
            />
          </span>
        ))}
      </div>
      <dl className={KEY}>
        {rows.map((row) => (
          <div
            key={row.key}
            onMouseEnter={() => setHovered(row.key)}
            className={cn(
              "flex items-center gap-2.5 py-1 text-sm transition-opacity duration-150",
              hovered && hovered !== row.key && "opacity-50",
            )}
          >
            <dt className="flex items-center gap-2.5 text-black dark:text-white">
              <span aria-hidden="true" className={cn("size-3 rounded-[4px]", row.fill)} />
              {STATUS[row.key].label}
            </dt>
            <dd className="ml-auto font-medium text-black tabular-nums dark:text-white">
              {row.count.toLocaleString("en-GB")}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The scam check stores names in lower case; these need more than a capital. */
const BRAND_NAMES: Record<string, string> = {
  "bank of america": "Bank of America",
  dhl: "DHL",
  docusign: "DocuSign",
  ebay: "eBay",
  fedex: "FedEx",
  hmrc: "HMRC",
  hsbc: "HSBC",
  lifelock: "LifeLock",
  mcafee: "McAfee",
  natwest: "NatWest",
  paypal: "PayPal",
  quickbooks: "QuickBooks",
  whatsapp: "WhatsApp",
};

/** Picture and wording for why an email was stopped (see brand-check.ts). */
function stopReason(reason: string): { icon: AppIcon; title: string } {
  const brand = reason.match(/^Sender looks like (.+)$/)?.[1];
  if (brand) {
    return {
      icon: User,
      title: `Sender looks like ${
        BRAND_NAMES[brand] ??
        brand.replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
      }`,
    };
  }
  if (reason.startsWith("Asks the reader to call")) {
    return { icon: Phone, title: reason };
  }
  return { icon: AlertTriangle, title: reason };
}

const STOPPED_TONES: TileTone[] = ["blue", "purple", "orange", "pink", "teal"];

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Mounts each time the panel opens, so the icons get new random colours then.
 * Taking them in turn from a shuffled list keeps neighbours different.
 */
function StoppedList({
  held,
  onChangeSending,
  busy,
}: {
  held: AdminStats["held"];
  onChangeSending: ChangeSending;
  busy: boolean;
}) {
  const [tones] = useState(() => shuffle(STOPPED_TONES));
  return (
    <ul className="max-h-[min(420px,60vh)] overflow-y-auto px-5 pb-1">
      {held.map((item, i) => {
        const { icon, title } = stopReason(item.reason);
        return (
          <li
            key={item.userId + item.invoiceId}
            className="flex gap-3.5 border-t border-(--border) py-4"
          >
            <IconTile icon={icon} tone={tones[i % tones.length]} />
            <div className="min-w-0 flex-1">
              <p className="text-[0.9375rem] leading-snug font-medium text-black dark:text-white">
                {title}
              </p>
              <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm [&_dd]:text-black [&_dd]:wrap-anywhere dark:[&_dd]:text-white [&_dt]:text-(--muted)">
                <dt>From</dt>
                <dd>{item.account}</dd>
                <dt>To</dt>
                <dd>{item.recipient}</dd>
                <dt>When</dt>
                <dd>{item.when}</dd>
              </dl>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                disabled={busy}
                onClick={() => onChangeSending(item.userId, item.account, true)}
              >
                Block sender
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Emails the scam check stopped: a header button that opens the list. */
function Stopped(props: React.ComponentProps<typeof StoppedList>) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="rounded-full">
          <AlertTriangle className="text-(--orange)" />
          {plural(props.held.length, "stopped email")}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        collisionPadding={16}
        className="block w-[420px] max-w-[calc(100vw-2rem)] rounded-[20px] p-0"
      >
        <div className="px-5 pt-5 pb-4">
          <h2 className={TITLE}>Stopped emails</h2>
          <p className="text-sm text-(--muted)">
            They look like scams, so they were not sent.
          </p>
        </div>
        <StoppedList {...props} />
      </PopoverContent>
    </Popover>
  );
}

function ShowAll({
  total,
  limit = ROWS,
  open,
  onToggle,
}: {
  total: number;
  limit?: number;
  open: boolean;
  onToggle: () => void;
}) {
  if (total <= limit) return null;
  return (
    <div className="mt-auto border-t border-(--border) px-4 py-3 sm:px-6">
      <Button variant="outline" onClick={onToggle} aria-expanded={open}>
        {open ? "Show fewer" : `Show all ${total}`}
      </Button>
    </div>
  );
}

function Accounts({
  accounts,
  total,
  onChangeSending,
  busy,
}: {
  accounts: AdminStats["accounts"];
  total: number;
  onChangeSending: ChangeSending;
  busy: boolean;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const matches = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return accounts;
    return accounts.filter((account) =>
      `${account.name} ${account.email}`.toLowerCase().includes(text),
    );
  }, [accounts, query]);
  const cell = "whitespace-nowrap px-3 py-3 text-(--muted)";
  const head = "px-3 py-2.5 font-normal";

  return (
    <section className={cn(SURFACE, "flex flex-col overflow-hidden")}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-[22px] sm:px-6">
        <div>
          <h2 className={TITLE}>Accounts</h2>
          <p className="text-sm text-(--muted)">
            {accounts.length < total
              ? `Newest ${accounts.length} of ${total}`
              : `${total} in total, newest first`}
          </p>
        </div>
        <InputGroup className="h-[38px] w-[230px] rounded-full max-sm:w-full">
          <InputGroupAddon>
            <Search aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search accounts"
            aria-label="Search accounts by name or email"
          />
        </InputGroup>
      </div>
      <table className="mt-3 w-full table-fixed border-collapse text-sm">
        <thead>
          <tr className="border-b border-(--border) text-left text-[0.8125rem] text-(--muted)">
            <th className={cn(head, "pl-4 sm:pl-6")}>Account</th>
            <th className={cn(head, "w-[148px] max-md:hidden")}>Last active</th>
            <th className={cn(head, "w-[84px] text-right")}>Invoices</th>
            <th className={cn(head, "w-[104px] pr-4 sm:w-[116px] sm:pr-6")}>
              <span className="sr-only">Email sending</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {matches.length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-10 text-center text-(--muted)">
                No accounts match.
              </td>
            </tr>
          )}
          {(open ? matches : matches.slice(0, ROWS)).map((account) => (
            <tr
              key={account.id}
              className="border-b border-(--border) last:border-b-0"
            >
              <td className="py-3 pl-4 pr-3 sm:pl-6">
                <div className="flex min-w-0 items-center gap-3">
                  <CustomerTile
                    name={account.name}
                    className="max-sm:hidden"
                  />
                  <div className="min-w-0">
                    <p className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-medium text-black dark:text-white">
                        {account.name}
                      </span>
                      {account.sending === "approved" && (
                        <Badge
                          variant="secondary"
                          title="This account skips the sending checks"
                        >
                          Approved
                        </Badge>
                      )}
                    </p>
                    <p className="truncate text-[0.8125rem] text-(--muted)">
                      {account.sending === "blocked" && (
                        <span className="font-medium text-black dark:text-white">
                          Blocked,{" "}
                        </span>
                      )}
                      {account.email}
                    </p>
                    <p className="text-[0.8125rem] text-(--muted) md:hidden">
                      Joined {account.joined}
                    </p>
                  </div>
                </div>
              </td>
              <td className={cn(cell, "max-md:hidden")}>
                <span className="block text-black dark:text-white">
                  {account.lastActive ?? "No invoices"}
                </span>
                <span className="block text-[0.8125rem]">
                  Joined {account.joined}
                </span>
              </td>
              <td className={cn(cell, "text-right tabular-nums")}>
                <span className="block font-medium text-black dark:text-white">
                  {account.invoices.toLocaleString("en-GB")}
                </span>
                {account.sent > 0 && (
                  <span className="block text-[0.8125rem]">
                    {account.sent.toLocaleString("en-GB")} sent
                  </span>
                )}
              </td>
              <td className="py-3 pr-4 text-right sm:pr-6">
                {account.canChange && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    aria-label={`${account.sending === "blocked" ? "Unblock" : "Block"} ${account.name}`}
                    onClick={() =>
                      onChangeSending(
                        account.id,
                        account.name,
                        account.sending !== "blocked",
                      )
                    }
                  >
                    {account.sending === "blocked" ? "Unblock" : "Block"}
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ShowAll
        total={matches.length}
        open={open}
        onToggle={() => setOpen((value) => !value)}
      />
    </section>
  );
}

function Activity({ activity }: { activity: AdminStats["activity"] }) {
  const [open, setOpen] = useState(false);
  return (
    <section className={cn(SURFACE, "flex flex-col overflow-hidden")}>
      <div className="px-4 pt-[22px] sm:px-6">
        <h2 className={TITLE}>Latest activity</h2>
        <p className="text-sm text-(--muted)">Across every account</p>
      </div>
      <ul className="mb-3 mt-2 px-4 sm:px-6">
        {(open ? activity : activity.slice(0, ACTIVITY_ROWS)).map((event) => {
          const kind = KINDS[event.kind];
          return (
            <li key={event.id} className="flex items-center gap-3 py-2.5">
              <IconTile icon={kind.icon} tone={kind.tone} />
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-medium text-black dark:text-white">
                  {event.account}
                </p>
                <p className="truncate text-[0.8125rem] text-(--muted)">
                  {kind.text(event.detail)}
                </p>
              </div>
              <time
                title={event.exact}
                className="shrink-0 text-[0.8125rem] text-(--muted)"
              >
                {event.when}
              </time>
            </li>
          );
        })}
      </ul>
      <ShowAll
        total={activity.length}
        limit={ACTIVITY_ROWS}
        open={open}
        onToggle={() => setOpen((value) => !value)}
      />
    </section>
  );
}

export default function AdminView({
  period,
  periods,
  stats,
}: {
  period: AdminPeriod;
  periods: { value: AdminPeriod; label: string; previous: string }[];
  stats: AdminStats;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [chosen, setChosen] = useOptimistic(period);
  const [isSaving, startSaving] = useTransition();
  const [confirm, ConfirmDialogUI] = useConfirm();
  /** The one metric the chart is filtered to, or null for all three. */
  const [only, setOnly] = useState<Series | null>(null);

  const changeSending: ChangeSending = async (id, name, block) => {
    if (block) {
      const ok = await confirm({
        title: "Block this account?",
        description: `${name} will not be able to email invoices. They can still sign in and download PDFs. You can unblock them at any time.`,
        confirmLabel: "Block",
      });
      if (!ok) return;
    }
    startSaving(async () => {
      const result = await setSendingBlocked(id, block).catch(() => null);
      if (result?.ok) {
        toast.success(`${name} is ${block ? "blocked" : "unblocked"}.`);
      } else {
        toast.error("That did not save. Try again.");
      }
    });
  };

  const { previous, label } = periods.find((p) => p.value === period)!;
  const { figures, held, billed, steps } = stats;
  const during = period === "all" ? "all time" : `last ${label}`;

  const summary =
    only === null
      ? `Sign-ups, invoices and emails, ${during}`
      : only !== "emails"
        ? change(figures[only], previous)
        : stats.emailsSince
        ? `Counted since ${stats.emailsSince}`
        : "Counting starts with the next one";

  return (
    <Page>
      <PageHeader
        title="Platform"
        description={`${plural(stats.totalAccounts, "account")}, ${figures.active.now.toLocaleString("en-GB")} active ${
          period === "all" ? "since the start" : `in the last ${label}`
        }`}
        className={COLOURS}
      >
        {held.length > 0 && (
          <Stopped
            held={held}
            onChangeSending={changeSending}
            busy={isSaving}
          />
        )}
        <Segmented
          value={chosen}
          onChange={(value) =>
            startTransition(() => {
              setChosen(value);
              router.replace(`${pathname}?period=${value}`, { scroll: false });
            })
          }
          options={periods}
          label="Period"
          className="max-sm:w-full"
          stretch
        />
      </PageHeader>

      <div
        aria-busy={isPending}
        className={cn(
          "grid gap-5 transition-opacity duration-150",
          COLOURS,
          isPending && "opacity-60",
        )}
      >
        <section aria-label="Growth" className={cn(SURFACE, "p-2")}>
          {/* Each number filters the chart to itself; again brings all back */}
          <div className="grid grid-cols-3 gap-1 sm:gap-2">
            {SERIES.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={item.value === only}
                onClick={() =>
                  setOnly(item.value === only ? null : item.value)
                }
                className={cn(
                  "min-w-0 cursor-pointer rounded-[14px] p-3 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 active:duration-0 sm:p-4",
                  item.value === only
                    ? item.wash
                    : "hover:bg-black/3 active:bg-black/6 dark:hover:bg-white/4 dark:active:bg-white/8",
                )}
              >
                <span className="flex items-center gap-2.5 text-sm text-black dark:text-white">
                  <IconTile
                    icon={item.icon}
                    tone={item.tone}
                    className={cn(
                      "max-sm:hidden",
                      item.value === only && "bg-(--background)!",
                    )}
                  />
                  {item.label}
                </span>
                <span className="mt-1 block text-[1.75rem] font-semibold leading-none tracking-[-0.01em] text-black sm:mt-3 sm:text-[2.5rem] dark:text-white">
                  {figures[item.value].now.toLocaleString("en-GB")}
                </span>
              </button>
            ))}
          </div>
          <div className="px-2 pt-5 pb-3 sm:px-4">
            <Growth
              bars={stats.bars}
              series={only ? SERIES.filter((s) => s.value === only) : SERIES}
              summary={summary}
              onShowAll={only ? () => setOnly(null) : undefined}
            />
          </div>
        </section>

        <div className="grid gap-5 xl:grid-cols-3">
          <section className={CARD}>
            <h2 className={TITLE}>How far new accounts get</h2>
            <p className="text-sm text-(--muted)">
              Out of {steps.joined.toLocaleString("en-GB")} who joined
            </p>
            <Steps steps={steps} />
          </section>
          <section className={CARD}>
            <h2 className={TITLE}>Invoice status</h2>
            <p className="text-sm text-(--muted)">
              {plural(figures.invoices.now, "invoice")}, {during}
            </p>
            <Statuses statuses={stats.statuses} />
          </section>
          <section className={CARD}>
            <h2 className={TITLE}>Billed by currency</h2>
            <p className="text-sm text-(--muted)">By number of invoices</p>
            <Currencies billed={billed} />
          </section>
        </div>

        {/* Both cards end level until one of the lists is opened */}
        <div className="grid gap-5 has-aria-expanded:items-start xl:grid-cols-[minmax(0,1fr)_372px]">
          <Accounts
            accounts={stats.accounts}
            total={stats.totalAccounts}
            onChangeSending={changeSending}
            busy={isSaving}
          />
          <Activity activity={stats.activity} />
        </div>
      </div>
      <ConfirmDialogUI />
    </Page>
  );
}

/** The page's own outline, so nothing jumps when the numbers arrive. */
export function AdminSkeleton() {
  return (
    <Page>
      <div aria-busy="true" aria-label="Loading the platform numbers">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Skeleton className="h-[33px] w-28" />
            <Skeleton className="mt-1 h-4 w-44" />
          </div>
          <Skeleton className="h-9 w-80 max-w-full rounded-full" />
        </div>
        <Skeleton className="h-[480px] rounded-[22px]" />
        <div className="mt-5 grid gap-5 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[440px] rounded-[22px]" />
          ))}
        </div>
      </div>
    </Page>
  );
}
