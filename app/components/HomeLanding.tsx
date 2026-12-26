"use client";

/**
 * Home page. It uses the app's own surfaces and parts, so it reads as the
 * first screen of the product and not as a separate site.
 *
 * The hero is a paper invoice the visitor can type into, on a black ground. Three steps move that one invoice from draft to sent to paid. The
 * page then shows the list that tracks all of them, what makes the next
 * invoice quicker, and a closing invitation in the footer.
 *
 * Nothing here waits on an entrance animation: all content is on screen from
 * the first paint. Motion is kept for things that are already visible (the
 * filter marker, rows changing place, the currency band).
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { Button } from "@/app/components/ui/button";
import CustomerTile from "@/app/components/shared/CustomerTile";
import IconTile, { type TileTone } from "@/app/components/shared/IconTile";
import Segmented from "@/app/components/shared/Segmented";
import { SURFACE } from "@/app/components/shared/Page";
import type { AppIcon } from "@/app/components/shared/icons";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Globe,
  KeyRound,
  Landmark,
  LayoutTemplate,
  Send,
  Users,
} from "@/app/components/shared/icons";
import type { RowStatus } from "@/app/lib/invoice-display";
import { cn } from "@/app/lib/utils";

/** Same column as the top bar, so the page lines up with it. */
const COLUMN = "mx-auto w-full max-w-7xl px-4 sm:px-6";

// ── Hero: a paper invoice you can type into, on the app's black ────────

type Stage = "draft" | "sent" | "paid";

const STAGES: { value: Stage; label: string; body: string }[] = [
  {
    value: "draft",
    label: "Write it",
    body: "Go on, type into the invoice. The totals add up as you go.",
  },
  {
    value: "sent",
    label: "Send it",
    body: "Email it with the PDF attached, or download the PDF and send it yourself.",
  },
  {
    value: "paid",
    label: "Get paid",
    body: "Mark it paid when the money lands. Until then you see what is due and what is late.",
  },
];

const STAGE_NOTE: Record<Stage, { status: string; dot: string; note: string }> =
  {
    draft: {
      status: "Draft",
      dot: "bg-neutral-400",
      note: "Not sent yet",
    },
    sent: {
      status: "Sent",
      dot: "bg-blue-600",
      note: "Emailed with the PDF attached",
    },
    paid: {
      status: "Paid",
      dot: "bg-green-600",
      note: "Paid in full on 2 Jan 2027",
    },
  };

const START_LINES = [
  { id: "a", description: "Brand guidelines", quantity: "12", rate: "95" },
  { id: "b", description: "Website copy", quantity: "1", rate: "860" },
];

const pounds = (value: number) =>
  `£${value.toLocaleString("en-GB", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;

const number = (text: string) => {
  const value = Number.parseFloat(text.replace(/,/g, ""));
  return Number.isFinite(value) && value > 0 ? value : 0;
};

/** A field that reads as print until you point at it. */
const PAPER_FIELD =
  "-mx-1.5 min-w-0 rounded-[5px] bg-transparent px-1.5 py-0.5 outline-none transition-colors hover:bg-black/[0.05] focus:bg-black/[0.07]";

const SHEET_GRID =
  "grid items-baseline gap-x-4 grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_64px_88px_96px]";

/** Fine paper grain, so the black reads as a printed surface and not a flat fill. */
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .5 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/** The black ground: lit from the top left, with paper grain behind everything. */
function Ground() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden rounded-[28px] bg-[#0d0d0d] dark:bg-[#1c1c1c]"
    >
      <div className="absolute inset-0 bg-[linear-gradient(155deg,#262626_0%,#0d0d0d_55%)] dark:bg-[linear-gradient(155deg,#2a2a2a_0%,#1c1c1c_55%)]" />
      <div
        className="absolute inset-0 opacity-[0.16] mix-blend-overlay"
        style={{ backgroundImage: GRAIN }}
      />
    </div>
  );
}

function Hero() {
  const [stage, setStage] = useState<Stage>("draft");
  const [customer, setCustomer] = useState("Fernhill School");
  const [lines, setLines] = useState(START_LINES);

  // The invoice plays through its three steps by itself until someone takes over
  const [playing, setPlaying] = useState(true);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (!playing || reducedMotion) return;
    const timer = setInterval(() => {
      setStage((current) => {
        const at = STAGES.findIndex((item) => item.value === current);
        return STAGES[(at + 1) % STAGES.length].value;
      });
    }, 3200);
    return () => clearInterval(timer);
  }, [playing, reducedMotion]);

  // The invoice starts a touch askew and straightens as the page scrolls
  const { scrollY } = useScroll();
  const sheetTilt = useTransform(scrollY, [0, 520], [-1.6, 0], { clamp: true });
  const sheetLift = useTransform(scrollY, [0, 520], [0, -28], { clamp: true });

  const active = STAGES.find((item) => item.value === stage)!;
  const total = lines.reduce(
    (sum, line) => sum + number(line.quantity) * number(line.rate),
    0,
  );
  const edit = (id: string, field: "description" | "quantity" | "rate") => {
    return (event: React.ChangeEvent<HTMLInputElement>) =>
      setLines((current) =>
        current.map((line) =>
          line.id === id ? { ...line, [field]: event.target.value } : line,
        ),
      );
  };

  return (
    <section className={cn(COLUMN, "pb-32 pt-4 sm:pb-36 sm:pt-6")}>
      <div className="relative flow-root rounded-[28px] px-5 pt-10 text-white sm:px-12 sm:pt-16">
        <Ground />

        <div className="relative grid items-end gap-x-12 gap-y-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
          <h1 className="text-balance text-[1.75rem] sm:max-w-[13ch] font-semibold leading-[1.02] tracking-[-0.025em] sm:text-7xl">
            Invoicing that stays out of your way.
          </h1>
          <div className="lg:pb-2">
            <p className="max-w-sm text-[1.0625rem] leading-relaxed text-white/75">
              Write and send a professional invoice in minutes. No card and no
              account to start.
            </p>
            <Button
              asChild
              size="lg"
              className="mt-6 bg-white text-black hover:bg-white/85 focus-visible:ring-white focus-visible:ring-offset-[#0d0d0d]"
            >
              <Link href="/invoices/create">
                Create an invoice
                <ArrowUpRight data-icon="inline-end" />
              </Link>
            </Button>
          </div>
        </div>

        {/* The three steps. Each one moves the invoice below along. */}
        <MotionConfig reducedMotion="user">
          <div className="relative mt-12 flex flex-wrap items-center gap-x-6 gap-y-3 sm:mt-16">
            <div
              role="group"
              aria-label="Follow one invoice from draft to paid"
              className="flex rounded-full bg-white/10 p-1"
            >
              {STAGES.map((item) => {
                const on = item.value === stage;
                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setPlaying(false);
                      setStage(item.value);
                    }}
                    className={cn(
                      "relative rounded-full px-4 py-2 text-[0.9375rem] font-medium outline-none transition-colors focus-visible:ring-[1.5px] focus-visible:ring-white",
                      on ? "text-black" : "text-white/75 hover:text-white",
                    )}
                  >
                    {on && (
                      <motion.span
                        layoutId="home-stage"
                        aria-hidden="true"
                        transition={{
                          type: "spring",
                          bounce: 0,
                          duration: 0.4,
                        }}
                        className="absolute inset-0 rounded-full bg-white"
                      />
                    )}
                    <span className="relative">{item.label}</span>
                  </button>
                );
              })}
            </div>
            <p
              aria-live={playing ? "off" : "polite"}
              className="min-w-0 flex-1 basis-64 text-[0.9375rem] text-white/75"
            >
              {active.body}
            </p>
          </div>

          {/* The invoice. It hangs out of the black onto the page below, and
              its foot is torn off like a counterfoil. */}
          <motion.div
            onFocusCapture={() => setPlaying(false)}
            onPointerDown={() => setPlaying(false)}
            style={{ rotate: sheetTilt, y: sheetLift }}
            className="relative mx-auto -mb-24 mt-6 max-w-[820px] sm:-mb-28 sm:mt-8"
          >
            <motion.div
              initial={{ y: 44 }}
              animate={{ y: 0 }}
              transition={{ type: "spring", bounce: 0, duration: 0.9 }}
              className="drop-shadow-[0_16px_14px_rgba(0,0,0,0.22)]"
            >
              <div
                className="rounded-t-[10px] bg-white px-5 pb-12 pt-7 text-[#111] sm:px-12 sm:pb-16 sm:pt-11"
                style={{
                  mask: "conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 18px 100%",
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-5">
                  <div>
                    <p className="text-[1.75rem] font-semibold uppercase leading-none tracking-[0.04em] sm:text-4xl">
                      Invoice
                    </p>
                    <p className="mt-3 flex items-center gap-2 text-sm font-medium">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-1.5 rounded-full",
                          STAGE_NOTE[stage].dot,
                        )}
                      />
                      {STAGE_NOTE[stage].status}
                    </p>
                  </div>
                  <dl className="grid grid-cols-[auto_auto] gap-x-6 gap-y-1 text-sm">
                    <dt className="text-neutral-500">Invoice no.</dt>
                    <dd className="text-right font-medium tabular-nums">
                      INV-0042
                    </dd>
                    <dt className="text-neutral-500">Issued</dt>
                    <dd className="text-right font-medium tabular-nums">
                      19 Dec 2026
                    </dd>
                    <dt className="text-neutral-500">Due</dt>
                    <dd className="text-right font-medium tabular-nums">
                      2 Jan 2027
                    </dd>
                  </dl>
                </div>

                <div className="mt-8 grid gap-x-10 gap-y-5 sm:grid-cols-2">
                  <div>
                    <p className="text-[0.8125rem] text-neutral-500">From</p>
                    <p className="font-medium">Your Studio</p>
                    <p className="text-sm text-neutral-500">
                      hello@yourstudio.example
                    </p>
                  </div>
                  <label className="block">
                    <span className="block text-[0.8125rem] text-neutral-500">
                      Billed to
                    </span>
                    <input
                      value={customer}
                      onChange={(event) => setCustomer(event.target.value)}
                      placeholder="Customer name"
                      className={cn(PAPER_FIELD, "w-full font-medium")}
                    />
                    <span className="block text-sm text-neutral-500">
                      accounts@fernhill.example
                    </span>
                  </label>
                </div>

                <div className="mt-7">
                  <div
                    aria-hidden="true"
                    className={cn(
                      SHEET_GRID,
                      "border-b border-[#111] pb-2 text-[0.8125rem] text-neutral-500",
                    )}
                  >
                    <span>Description</span>
                    <span className="text-right max-sm:hidden">Quantity</span>
                    <span className="text-right max-sm:hidden">Rate</span>
                    <span className="text-right">Amount</span>
                  </div>
                  <ul>
                    {lines.map((line, i) => (
                      <li key={line.id} className={cn(SHEET_GRID, "pt-3")}>
                        <input
                          value={line.description}
                          onChange={edit(line.id, "description")}
                          aria-label={`Line ${i + 1} description`}
                          placeholder="What you did"
                          className={PAPER_FIELD}
                        />
                        <input
                          value={line.quantity}
                          onChange={edit(line.id, "quantity")}
                          aria-label={`Line ${i + 1} quantity`}
                          inputMode="decimal"
                          className={cn(
                            PAPER_FIELD,
                            "-mx-0 w-full text-right tabular-nums max-sm:hidden",
                          )}
                        />
                        <input
                          value={line.rate}
                          onChange={edit(line.id, "rate")}
                          aria-label={`Line ${i + 1} rate in pounds`}
                          inputMode="decimal"
                          className={cn(
                            PAPER_FIELD,
                            "-mx-0 w-full text-right tabular-nums max-sm:hidden",
                          )}
                        />
                        <span className="text-right font-medium tabular-nums">
                          {pounds(number(line.quantity) * number(line.rate))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7 flex items-end justify-between gap-6 border-t border-neutral-200 pt-5">
                  {/* The stamp's slot is always held, so nothing moves when it lands */}
                  <div className="flex h-12 items-center">
                    <AnimatePresence initial={false}>
                      {stage === "paid" && (
                        <motion.p
                          key="paid"
                          initial={{ opacity: 0, scale: 1.7, rotate: -14 }}
                          animate={{ opacity: 1, scale: 1, rotate: -7 }}
                          exit={{ opacity: 0 }}
                          transition={{
                            type: "spring",
                            bounce: 0,
                            duration: 0.3,
                          }}
                          className="rounded-[7px] border-2 border-green-700 py-1 pl-[calc(0.75rem+0.1em)] pr-3 text-lg font-bold leading-none tracking-[0.1em] text-green-700"
                        >
                          PAID
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </div>
                  <div className="text-right">
                    <p className="flex items-baseline justify-end gap-4">
                      <span className="text-sm text-neutral-500">Total</span>
                      <span className="text-3xl font-semibold tabular-nums tracking-[-0.02em] sm:text-4xl">
                        {pounds(total)}
                      </span>
                    </p>
                    <p className="mt-1 text-[0.8125rem] text-neutral-500">
                      {STAGE_NOTE[stage].note}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </MotionConfig>
      </div>
    </section>
  );
}

// ── Sample of the invoice list, with a filter that works ─────────────────────

type SampleFilter = "all" | RowStatus;

const SAMPLE_FILTERS: { value: SampleFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Sent" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
];

const SAMPLE_ROWS: {
  customer: string;
  number: string;
  due: string;
  hint?: string;
  late?: boolean;
  status: Exclude<RowStatus, "cancelled">;
  amount: string;
}[] = [
  {
    customer: "Kestrel Logistics",
    number: "INV-0214",
    due: "20 Dec 2026",
    hint: "Not sent yet",
    status: "draft",
    amount: "£3,962",
  },
  {
    customer: "Lumen Robotics",
    number: "INV-0213",
    due: "18 Dec 2026",
    status: "paid",
    amount: "£3,231",
  },
  {
    customer: "Fernhill School",
    number: "INV-0212",
    due: "02 Jan 2027",
    hint: "Due in 8 days",
    status: "sent",
    amount: "£4,693",
  },
  {
    customer: "Marrow & Vine",
    number: "INV-0209",
    due: "20 Nov 2026",
    hint: "35 days overdue",
    late: true,
    status: "overdue",
    amount: "£6,886",
  },
  {
    customer: "Harbour & Finch",
    number: "INV-0207",
    due: "14 Nov 2026",
    status: "paid",
    amount: "£6,155",
  },
  {
    customer: "Brightleaf Health",
    number: "INV-0206",
    due: "09 Jan 2027",
    hint: "Due in 15 days",
    status: "sent",
    amount: "£5,424",
  },
];

/** Paper stays white in dark mode, so what sits on it keeps its light colours. */
const LIGHT_TILE =
  "bg-[hsl(var(--tile-hue)_85%_95%)]! text-[hsl(var(--tile-hue)_70%_40%)]!";

const PAPER_STATUS: Record<
  Exclude<RowStatus, "cancelled">,
  { label: string; dot: string }
> = {
  draft: { label: "Draft", dot: "bg-neutral-400" },
  sent: { label: "Sent", dot: "bg-blue-600" },
  overdue: { label: "Overdue", dot: "bg-orange-600" },
  paid: { label: "Paid", dot: "bg-green-600" },
};

function PaperStatus({
  status,
  className,
}: {
  status: Exclude<RowStatus, "cancelled">;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex items-center gap-2 text-sm font-medium text-[#111]",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 rounded-full", PAPER_STATUS[status].dot)}
      />
      {PAPER_STATUS[status].label}
    </span>
  );
}

function SampleList() {
  const [filter, setFilter] = useState<SampleFilter>("all");
  const rows = SAMPLE_ROWS.filter(
    (row) => filter === "all" || row.status === filter,
  );

  return (
    <section
      aria-labelledby="home-track"
      className={cn(COLUMN, "pt-20 sm:pt-28")}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <h2
          id="home-track"
          className="max-w-[22ch] text-balance text-[1.75rem] font-semibold leading-[1.1] tracking-[-0.025em] text-black sm:text-[2.5rem] dark:text-white"
        >
          Then see who has paid and who is late.
        </h2>
        <div className="max-w-full overflow-x-auto">
          <Segmented
            value={filter}
            onChange={setFilter}
            options={SAMPLE_FILTERS}
            label="Filter the sample invoices by status"
          />
        </div>
      </div>

      {/* A ledger sheet: the same paper as the invoice above */}
      <div className="mt-8 overflow-hidden rounded-[10px] bg-white text-[#111] shadow-[0_14px_18px_-12px_rgba(0,0,0,0.28)]">
        <div
          aria-hidden="true"
          className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-[#111] px-5 py-3 text-[0.8125rem] text-neutral-500 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_120px_100px] sm:px-6"
        >
          <span>Customer</span>
          <span className="max-sm:hidden">Due</span>
          <span className="max-sm:hidden">Status</span>
          <span className="text-right">Amount</span>
        </div>
        {/* Keeps its height while rows come and go, so the page below it
            does not jump when the filter changes */}
        <MotionConfig reducedMotion="user">
          <ul className="min-h-[494px] sm:min-h-[366px]">
            <AnimatePresence initial={false} mode="popLayout">
              {rows.map((row) => (
                <motion.li
                  key={row.number}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.35 }}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b border-neutral-200 px-5 py-3 transition-colors last:border-b-0 hover:bg-neutral-50 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_120px_100px] sm:px-6"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <CustomerTile name={row.customer} className={LIGHT_TILE} />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#111]">
                        {row.customer}
                      </p>
                      <p className="text-[0.8125rem] tabular-nums text-neutral-500">
                        {row.number}
                      </p>
                    </div>
                  </div>
                  <div className="text-sm max-sm:hidden">
                    <p className="text-[#111]">{row.due}</p>
                    {row.hint && (
                      <p
                        className={cn(
                          "text-[0.8125rem]",
                          row.late ? "text-orange-700" : "text-neutral-500",
                        )}
                      >
                        {row.hint}
                      </p>
                    )}
                  </div>
                  <div className="max-sm:hidden">
                    <PaperStatus status={row.status} />
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <p className="font-medium tabular-nums text-[#111]">
                      {row.amount}
                    </p>
                    {/* On a phone the status sits under the amount */}
                    <PaperStatus status={row.status} className="sm:hidden" />
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </MotionConfig>
      </div>
      <p className="mt-3 px-1 text-[0.8125rem] text-(--muted)">
        Sample data. Yours appears here once you send an invoice.
      </p>
    </section>
  );
}

// ── The rest of what the app holds ───────────────────────────────────────────

const CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "CNY",
  "INR",
  "AUD",
  "CAD",
  "CHF",
  "SEK",
  "NZD",
  "ZAR",
  "BRL",
  "MXN",
  "SGD",
  "HKD",
  "KRW",
  "AED",
  "NOK",
  "DKK",
];

/** Counts up to its number the first time it scrolls into view. The finished
    number is what renders, so it is right even if the count never runs. */
function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  useEffect(() => {
    const node = ref.current;
    if (!inView || reduce || !node) return;
    const controls = animate(0, value, {
      duration: 1.2,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (current) => {
        node.textContent = String(Math.round(current));
      },
    });
    return () => controls.stop();
  }, [inView, reduce, value]);
  return <span ref={ref}>{value}</span>;
}

// ── Line drawings for the stat cards: small scenes on a slab, seen from above ─

type Point = [number, number];

const UNIT = 9;
const COS = Math.cos(Math.PI / 6);

/** Places a point of the scene's grid on the page. */
const iso = (x: number, y: number, z = 0): Point => [
  (x - y) * COS * UNIT,
  (x + y) * 0.5 * UNIT - z * UNIT,
];
const at = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;
const outline = (points: Point[]) => `M${points.map(at).join("L")}Z`;

/** The same outline with its corners rounded off. */
function softOutline(points: Point[], radius: number) {
  const steps = points.map((corner, i) => {
    const toward = (other: Point): Point => {
      const dx = other[0] - corner[0];
      const dy = other[1] - corner[1];
      const length = Math.hypot(dx, dy);
      return [
        corner[0] + (dx / length) * radius,
        corner[1] + (dy / length) * radius,
      ];
    };
    const from = toward(points[(i + points.length - 1) % points.length]);
    const to = toward(points[(i + 1) % points.length]);
    return `${i ? "L" : "M"}${at(from)}Q${at(corner)} ${at(to)}`;
  });
  return `${steps.join("")}Z`;
}

function Slab() {
  const face = (z: number) =>
    softOutline(
      [iso(0, 0, z), iso(10, 0, z), iso(10, 10, z), iso(0, 10, z)],
      16,
    );
  // Where the rounded left and right corners turn, the two faces are joined
  const turn = 78 - 16 * COS * 0.5;
  const top = 45 - 0.7 * UNIT;
  return (
    <>
      <path d={face(0)} />
      <path d={face(0.7)} />
      <path d={`M${-turn} ${top}v${0.7 * UNIT}M${turn} ${top}v${0.7 * UNIT}`} />
    </>
  );
}

function Block({
  x,
  y,
  w,
  d,
  z = 0.7,
  h,
}: {
  x: number;
  y: number;
  w: number;
  d: number;
  z?: number;
  h: number;
}) {
  const t = z + h;
  return (
    <>
      <path
        d={outline([
          iso(x, y + d, z),
          iso(x + w, y + d, z),
          iso(x + w, y + d, t),
          iso(x, y + d, t),
        ])}
      />
      <path
        d={outline([
          iso(x + w, y, z),
          iso(x + w, y + d, z),
          iso(x + w, y + d, t),
          iso(x + w, y, t),
        ])}
      />
      <path
        d={outline([
          iso(x, y, t),
          iso(x + w, y, t),
          iso(x + w, y + d, t),
          iso(x, y + d, t),
        ])}
      />
    </>
  );
}

function Coin({
  x,
  y,
  r,
  z = 0.7,
  h = 0.35,
}: {
  x: number;
  y: number;
  r: number;
  z?: number;
  h?: number;
}) {
  const [cx, bottom] = iso(x, y, z);
  const top = bottom - h * UNIT;
  const rx = r * Math.SQRT2 * COS * UNIT;
  const ry = r * Math.SQRT2 * 0.5 * UNIT;
  return (
    <>
      <path
        d={`M${cx - rx} ${top}V${bottom}A${rx} ${ry} 0 0 0 ${cx + rx} ${bottom}V${top}Z`}
      />
      <ellipse cx={cx} cy={top} rx={rx} ry={ry} />
    </>
  );
}

const stack = (x: number, y: number, count: number) =>
  Array.from({ length: count }, (_, i) => (
    <Coin key={`${x}-${y}-${i}`} x={x} y={y} r={1.35} z={0.7 + i * 0.35} />
  ));

type StatIcon = "free" | "currencies" | "steps";

function SceneIcon({ name }: { name: StatIcon }) {
  return (
    <svg
      viewBox="-84 -14 168 112"
      aria-hidden="true"
      className="w-32 shrink-0 fill-(--background) stroke-neutral-900 transition-transform duration-300 ease-out group-hover:-translate-y-1.5 sm:w-36 dark:stroke-white"
      strokeWidth="1.15"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Slab />
      {name === "free" && (
        <>
          {/* An invoice lying on the slab, and one coin you get to keep */}
          <Block x={1.8} y={1.6} w={4.6} d={6.8} h={0.18} />
          <path
            d={[3.2, 4.3, 5.4, 6.5]
              .map(
                (y, i) =>
                  `M${at(iso(2.6, y, 0.88))}L${at(iso(i === 3 ? 4.2 : 5.6, y, 0.88))}`,
              )
              .join("")}
          />
          <Coin x={7.9} y={6.6} r={1.05} />
        </>
      )}
      {name === "currencies" && (
        <>
          {/* Stacks of coins, each a different height */}
          {stack(3, 3, 6)}
          {stack(6.6, 4.2, 3)}
          {stack(4.4, 7, 2)}
        </>
      )}
      {name === "steps" && (
        <>
          {/* A staircase climbing away from you, with the payment at the top */}
          <Block x={1.5} y={3} w={2.3} d={4} h={2.7} />
          <Block x={3.8} y={3} w={2.3} d={4} h={1.8} />
          <Block x={6.1} y={3} w={2.3} d={4} h={0.9} />
          <Coin x={2.65} y={5} r={0.75} z={3.4} h={0.3} />
        </>
      )}
    </svg>
  );
}

const STATS: {
  icon: StatIcon;
  value: number;
  before?: string;
  after?: string;
  title: string;
  body: string;
}[] = [
  {
    icon: "free",
    value: 0,
    before: "£",
    title: "Free to start",
    body: "No card, no account.",
  },
  {
    icon: "currencies",
    value: 170,
    after: "+",
    title: "Currencies",
    body: "Converted at live rates.",
  },
  {
    icon: "steps",
    value: 3,
    title: "Steps to paid",
    body: "Write, send, get paid.",
  },
];

/** Cards rise into place as they scroll in. Only their position moves: they
    are readable from the first paint. */
const RISE = {
  initial: { y: 28 },
  whileInView: { y: 0 },
  viewport: { once: true, margin: "0px 0px -8% 0px" },
} as const;

const CARD_HOVER =
  "transition-colors duration-200 hover:border-black/30 dark:hover:border-white/35";

function Stats() {
  return (
    <section aria-label="Invoicer in numbers" className={COLUMN}>
      <MotionConfig reducedMotion="user">
        <ul className="grid gap-4 sm:grid-cols-3">
          {STATS.map((stat, i) => (
            <motion.li
              key={stat.title}
              {...RISE}
              transition={{
                type: "spring",
                bounce: 0,
                duration: 0.7,
                delay: i * 0.07,
              }}
              className={cn(SURFACE, CARD_HOVER, "group p-6 sm:p-7")}
            >
              <div className="flex items-start justify-between gap-4">
                <p className="text-5xl font-semibold tabular-nums tracking-[-0.03em] text-black sm:text-6xl dark:text-white">
                  {stat.before}
                  <CountUp value={stat.value} />
                  {stat.after}
                </p>
                <SceneIcon name={stat.icon} />
              </div>
              <h3 className="mt-5 font-medium text-black dark:text-white">
                {stat.title}
              </h3>
              <p className="mt-1 text-[0.9375rem] leading-relaxed text-(--muted)">
                {stat.body}
              </p>
            </motion.li>
          ))}
        </ul>
      </MotionConfig>
    </section>
  );
}

// ── Pictures for the feature cards: each one shows the feature at work ───────

const TONE_HUE: Record<TileTone, number> = {
  blue: 222,
  green: 152,
  pink: 338,
  orange: 22,
  teal: 188,
  amber: 40,
  purple: 265,
  gray: 240,
};

/** Paper stays white in dark mode, so everything drawn on it has fixed colours. */
const SLIP =
  "rounded-[8px] bg-white shadow-[0_6px_10px_-6px_rgba(0,0,0,0.3)] ring-1 ring-black/5";
const LINE = "block h-1.5 rounded-full bg-neutral-200";
const TINT = "bg-[hsl(var(--tile-hue)_70%_52%)]";
const TINT_SOFT = "bg-[hsl(var(--tile-hue)_85%_93%)]";
const TINT_INK = "text-[hsl(var(--tile-hue)_70%_36%)]";
const MOVE = "transition-transform duration-300 ease-out";

function MiniInvoice({
  className,
  show,
  letter,
}: {
  className?: string;
  /** Which part of the invoice the feature fills in */
  show?: "customer" | "payment";
  /** The picked customer's initial, shown in the billed-to block */
  letter?: string;
}) {
  return (
    <div className={cn(SLIP, "w-24 p-3", className)}>
      <span className={cn("block h-1.5 w-8 rounded-full", TINT)} />
      {show === "customer" && (
        <span
          className={cn(
            "mt-2.5 flex items-center gap-1.5 rounded-[5px] p-1",
            TINT_SOFT,
          )}
        >
          <span
            className={cn(
              "grid size-3 shrink-0 place-items-center rounded-[3px] text-[0.4375rem] font-bold leading-none text-white",
              TINT,
            )}
          >
            {letter}
          </span>
          <span className="h-1 flex-1 rounded-full bg-[hsl(var(--tile-hue)_60%_78%)]" />
        </span>
      )}
      <span className={cn(LINE, "mt-3 w-full")} />
      <span className={cn(LINE, "mt-1.5 w-3/4")} />
      {show !== "customer" && <span className={cn(LINE, "mt-1.5 w-1/2")} />}
      <span className="ml-auto mt-3 block h-1.5 w-7 rounded-full bg-neutral-800" />
      {show === "payment" && (
        <span className={cn("mt-2.5 block rounded-[5px] p-1.5", TINT_SOFT)}>
          <span className="block h-1 w-full rounded-full bg-[hsl(var(--tile-hue)_60%_70%)]" />
          <span className="mt-1 block h-1 w-2/3 rounded-full bg-[hsl(var(--tile-hue)_60%_70%)]" />
        </span>
      )}
    </div>
  );
}

const CUSTOMER_LETTERS = ["F", "L", "K"];

const DASH = "animate-dash-flow h-px w-5 shrink-0";

/** A customer is picked from the list and the invoice fills in. */
function CustomerPicker() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.6 });
  const reducedMotion = useReducedMotion();
  const [picked, setPicked] = useState(1);

  useEffect(() => {
    if (!inView || reducedMotion) return;
    const timer = setInterval(() => setPicked((i) => (i + 1) % 3), 1800);
    return () => clearInterval(timer);
  }, [inView, reducedMotion]);

  return (
    <div ref={ref} className="flex items-center gap-2.5">
      <div className="flex w-36 flex-col gap-1.5">
        {CUSTOMER_LETTERS.map((letter, i) => (
          <div
            key={letter}
            className={cn(SLIP, "relative flex items-center gap-2 p-2")}
          >
            {i === picked && (
              <motion.span
                layoutId="home-picked-customer"
                transition={{ type: "spring", bounce: 0, duration: 0.45 }}
                className="absolute inset-0 rounded-[8px] ring-2 ring-[hsl(var(--tile-hue)_60%_55%)]"
              />
            )}
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-[6px] text-[0.6875rem] font-semibold leading-none",
                TINT_SOFT,
                TINT_INK,
              )}
            >
              {letter}
            </span>
            <span className="flex-1">
              <span className={cn(LINE, "w-2/3")} />
              <span className={cn(LINE, "mt-1.5 w-1/3")} />
            </span>
          </div>
        ))}
      </div>
      <span className={DASH} />
      <MiniInvoice show="customer" letter={CUSTOMER_LETTERS[picked]} />
    </div>
  );
}

type Picture =
  | "templates"
  | "customers"
  | "companies"
  | "bank"
  | "send"
  | "api"
  | "currencies";

function FeaturePicture({ name }: { name: Picture }) {
  switch (name) {
    case "templates":
      // One invoice, marked as a template, becomes many
      return (
        <div className="flex items-center gap-5 max-sm:[zoom:0.75]">
          <div className="relative">
            <MiniInvoice className="w-28" />
            <span
              className={cn(
                "absolute -top-1 right-3 h-5 w-3 rounded-b-[3px]",
                TINT,
              )}
            />
          </div>
          <ArrowRight className="size-5 shrink-0 text-neutral-400" />
          <div className="relative h-[108px] w-44">
            <MiniInvoice
              className={cn(
                MOVE,
                "absolute left-0 top-2 -rotate-6 group-hover:-translate-x-2 group-hover:-rotate-12",
              )}
            />
            <MiniInvoice className="absolute left-10 top-1" />
            <MiniInvoice
              className={cn(
                MOVE,
                "absolute left-20 top-2 rotate-6 group-hover:translate-x-2 group-hover:rotate-12",
              )}
            />
          </div>
        </div>
      );
    case "customers":
      return <CustomerPicker />;
    case "companies":
      // A company switcher, and a letterhead for each one
      return (
        <div className="flex flex-col items-center gap-3">
          <div className={cn(SLIP, "flex items-center gap-1 rounded-full p-1")}>
            <span className="flex items-center gap-1.5 rounded-full px-2 py-1">
              <span className="size-3 rounded-[3px] bg-neutral-800" />
              <span className={cn(LINE, "w-8")} />
            </span>
            <span
              className={cn(
                "flex items-center gap-1.5 rounded-full px-2 py-1",
                TINT_SOFT,
              )}
            >
              <span className={cn("size-3 rounded-full", TINT)} />
              <span className="h-1.5 w-8 rounded-full bg-[hsl(var(--tile-hue)_60%_70%)]" />
            </span>
          </div>
          <div className="relative h-[112px] w-56">
            <div
              className={cn(
                SLIP,
                MOVE,
                "absolute left-0 top-4 w-32 -rotate-6 p-3 group-hover:-translate-x-1.5 group-hover:-rotate-9",
              )}
            >
              <span className="block size-5 rounded-[5px] bg-neutral-800" />
              <span className={cn(LINE, "mt-2.5 w-full")} />
              <span className={cn(LINE, "mt-1.5 w-2/3")} />
              <span className={cn(LINE, "mt-1.5 w-1/2")} />
            </div>
            <div
              className={cn(
                SLIP,
                MOVE,
                "absolute right-0 top-0 w-32 rotate-3 p-3 group-hover:translate-x-1.5 group-hover:rotate-6",
              )}
            >
              <span className={cn("block size-5 rounded-full", TINT)} />
              <span className={cn(LINE, "mt-2.5 w-full")} />
              <span className={cn(LINE, "mt-1.5 w-2/3")} />
              <span className={cn(LINE, "mt-1.5 w-1/2")} />
            </div>
          </div>
        </div>
      );
    case "bank":
      // The saved account lands in the invoice's payment block
      return (
        <div className="flex items-center gap-2.5">
          <div
            className={cn(SLIP, MOVE, "w-36 p-3 group-hover:-translate-y-1")}
          >
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "grid size-6 place-items-center rounded-[6px] [&_svg]:size-3.5",
                  TINT_SOFT,
                  TINT_INK,
                )}
              >
                <Landmark />
              </span>
              <span className={cn(LINE, "w-12")} />
            </div>
            <p className="mt-3 font-mono text-xs tracking-[0.12em] text-neutral-800">
              •••• 4821
            </p>
            <div className="mt-3 flex items-center justify-between">
              <span className={cn(LINE, "w-10")} />
              <span className={cn("block h-1.5 w-6 rounded-full", TINT)} />
            </div>
          </div>
          <span className={DASH} />
          <MiniInvoice show="payment" />
        </div>
      );
    case "send":
      // The invoice goes out and reaches the customer
      return (
        <div className="flex items-center gap-2">
          <MiniInvoice className="w-[5.5rem]" />
          <span className={DASH} />
          <span
            className={cn(
              MOVE,
              "grid size-10 shrink-0 place-items-center rounded-full text-white group-hover:-translate-y-1 group-hover:translate-x-1 [&_svg]:size-[18px]",
              TINT,
            )}
          >
            <Send />
          </span>
          <span className={DASH} />
          <div className={cn(SLIP, "w-24 p-2.5")}>
            <div className="flex items-center gap-1.5">
              <span className={cn("size-5 shrink-0 rounded-full", TINT_SOFT)} />
              <span className={cn(LINE, "flex-1")} />
            </div>
            <span className={cn(LINE, "mt-2.5 w-full")} />
            <span className={cn(LINE, "mt-1.5 w-2/3")} />
            <span
              className={cn(
                "mt-2.5 flex items-center gap-1 rounded-[5px] p-1",
                TINT_SOFT,
              )}
            >
              <span className={cn("size-2.5 rounded-[2px]", TINT)} />
              <span className="h-1 flex-1 rounded-full bg-[hsl(var(--tile-hue)_60%_70%)]" />
            </span>
          </div>
        </div>
      );
    case "currencies":
      // Coins drift past; reduced motion holds them still
      return (
        <div
          className="flex w-full overflow-hidden py-3"
          style={{
            maskImage:
              "linear-gradient(90deg, transparent, black 12%, black 88%, transparent)",
          }}
        >
          <div className="animate-marquee-x flex shrink-0 items-center gap-4 pr-4">
            {[...CURRENCIES, ...CURRENCIES].map((code, i) => (
              <span
                key={`${code}-${i}`}
                className={cn(
                  SLIP,
                  "grid size-14 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums text-neutral-700",
                )}
              >
                {code}
              </span>
            ))}
          </div>
        </div>
      );
    case "api":
      // A script with a key makes the invoice
      return (
        <div className="flex items-center gap-2.5">
          <div className="w-40 rounded-[8px] bg-neutral-900 p-3 shadow-[0_6px_10px_-6px_rgba(0,0,0,0.3)]">
            <div className="flex items-center gap-1.5">
              <KeyRound className="size-3.5 text-[hsl(var(--tile-hue)_80%_65%)]" />
              <span className="font-mono text-[0.625rem] tracking-[0.16em] text-neutral-400">
                ••••••••
              </span>
            </div>
            <span className="mt-3 block h-1.5 w-3/4 rounded-full bg-neutral-600" />
            <span className="ml-3 mt-1.5 block h-1.5 w-1/2 rounded-full bg-[hsl(var(--tile-hue)_80%_65%)]" />
            <span className="ml-3 mt-1.5 block h-1.5 w-2/3 rounded-full bg-neutral-600" />
            <span className="mt-1.5 block h-1.5 w-1/4 rounded-full bg-neutral-600" />
          </div>
          <span className={DASH} />
          <MiniInvoice className={cn(MOVE, "w-20 group-hover:scale-105")} />
        </div>
      );
  }
}

const FEATURES: {
  icon: AppIcon;
  tone: TileTone;
  title: string;
  body: string;
  picture: Picture;
  /** Takes half the row instead of a third */
  half?: boolean;
}[] = [
  {
    icon: LayoutTemplate,
    tone: "pink",
    title: "Reuse an invoice as a template",
    body: "Save one, start the next from it.",
    picture: "templates",
    half: true,
  },
  {
    icon: Users,
    tone: "blue",
    title: "Customers saved",
    body: "Pick a name, the details fill in.",
    picture: "customers",
    half: true,
  },
  {
    icon: Building2,
    tone: "orange",
    title: "More than one company",
    body: "Each with its own logo and details.",
    picture: "companies",
  },
  {
    icon: Landmark,
    tone: "teal",
    title: "Your bank details on it",
    body: "Added to every invoice you send.",
    picture: "bank",
  },
  {
    icon: Send,
    tone: "blue",
    title: "PDF or email",
    body: "Download it or send it from the app.",
    picture: "send",
  },
  {
    icon: KeyRound,
    tone: "amber",
    title: "API keys for scripts",
    body: "Let scripts and agents invoice for you.",
    picture: "api",
    half: true,
  },
  {
    icon: Globe,
    tone: "pink",
    title: "170+ currencies",
    body: "Bill each customer in their own.",
    picture: "currencies",
    half: true,
  },
];

function Parts() {
  return (
    <section
      aria-labelledby="home-parts"
      className={cn(COLUMN, "pt-20 sm:pt-28")}
    >
      <h2
        id="home-parts"
        className="max-w-[24ch] text-balance text-[1.75rem] font-semibold leading-[1.1] tracking-[-0.025em] text-black sm:text-[2.5rem] dark:text-white"
      >
        Set it up once. Every invoice after that is quicker.
      </h2>

      <MotionConfig reducedMotion="user">
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {FEATURES.map((feature, i) => (
            <motion.li
              key={feature.title}
              {...RISE}
              transition={{
                type: "spring",
                bounce: 0,
                duration: 0.7,
                delay: (i % 3) * 0.07,
              }}
              style={
                { "--tile-hue": TONE_HUE[feature.tone] } as React.CSSProperties
              }
              className={cn(
                SURFACE,
                CARD_HOVER,
                "group flex flex-col p-2",
                feature.half ? "lg:col-span-3" : "lg:col-span-2",
                feature.picture === "currencies" && "sm:max-lg:col-span-2",
              )}
            >
              <div
                aria-hidden="true"
                className="grid h-52 place-items-center overflow-hidden rounded-[16px] bg-(--fill) px-5"
              >
                <FeaturePicture name={feature.picture} />
              </div>
              <div className="flex items-start gap-3 px-3 pb-3 pt-4">
                <IconTile icon={feature.icon} tone={feature.tone} />
                <div className="min-w-0">
                  <h3 className="font-medium tracking-[-0.01em] text-black dark:text-white">
                    {feature.title}
                  </h3>
                  <p className="text-[0.9375rem] text-(--muted)">
                    {feature.body}
                  </p>
                </div>
              </div>
            </motion.li>
          ))}
        </ul>
      </MotionConfig>
    </section>
  );
}

// ── Footer ───────────────────────────────────────────────────────────────────

const FOOTER_LINKS: {
  title: string;
  links: { href: string; label: string }[];
}[] = [
  {
    title: "Product",
    links: [
      { href: "/invoices/create", label: "Create an invoice" },
      { href: "/dashboard", label: "Dashboard" },
      { href: "/invoices", label: "Invoices" },
      { href: "/templates", label: "Templates" },
      { href: "/docs", label: "API" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/sign-in", label: "Sign in" },
      { href: "/sign-up", label: "Create an account" },
    ],
  },
];

function Footer() {
  return (
    <footer className={cn(COLUMN, "pb-10 pt-20 sm:pt-28")}>
      <div className="grid gap-10 border-t border-(--border) pt-10 sm:grid-cols-12">
        <div className="sm:col-span-6">
          <p className="max-w-[18ch] text-balance text-[1.75rem] font-semibold leading-[1.1] tracking-[-0.025em] text-black sm:text-[2.5rem] dark:text-white">
            Your first invoice is a few minutes away.
          </p>
          <p className="mt-3 max-w-sm text-[0.9375rem] leading-relaxed text-(--muted)">
            Start now with no signup. Create an account whenever you want your
            work saved.
          </p>
          <Button asChild size="lg" className="mt-6">
            <Link href="/invoices/create">
              Create an invoice
              <ArrowUpRight data-icon="inline-end" />
            </Link>
          </Button>
        </div>
        {FOOTER_LINKS.map((group) => (
          <nav
            key={group.title}
            aria-label={group.title}
            className="sm:col-span-3"
          >
            <p className="text-sm text-(--muted)">{group.title}</p>
            <ul className="mt-3 flex flex-col gap-2.5 text-[0.9375rem]">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="rounded-sm text-black outline-none transition-colors hover:text-(--muted) focus-visible:ring-[1.5px] focus-visible:ring-ring dark:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p className="mt-10 text-sm text-(--muted)">
        © 2026 Invoicer. Invoices for freelancers and small teams.{" "}
        <Link
          href="/privacy"
          className="rounded-sm text-black underline-offset-4 outline-none hover:underline focus-visible:ring-[1.5px] focus-visible:ring-ring dark:text-white"
        >
          Privacy
        </Link>
      </p>
    </footer>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function HomeLanding() {
  return (
    <div className="bg-(--shell)">
      <main>
        <Hero />
        <Stats />
        <SampleList />
        <Parts />
      </main>
      <Footer />
    </div>
  );
}
