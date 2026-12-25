"use client";

/**
 * Home page. It uses the app's own surfaces and parts, so it reads as the
 * first screen of the product and not as a separate site.
 *
 * The hero is an invoice made out to the visitor: the line items are what the
 * product gives them and the total due is nothing. Below it sit a working
 * sample of the invoice list and the rest of what the app holds.
 *
 * Nothing here waits on an entrance animation: all content is on screen from
 * the first paint. Motion is kept for things that are already visible (the
 * filter marker, rows changing place, the currency band).
 */

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Button } from "@/app/components/ui/button";
import CustomerTile from "@/app/components/shared/CustomerTile";
import IconTile, { type TileTone } from "@/app/components/shared/IconTile";
import Segmented from "@/app/components/shared/Segmented";
import { StatusChip } from "@/app/components/shared/StatusBadge";
import { SURFACE } from "@/app/components/shared/Page";
import type { AppIcon } from "@/app/components/shared/icons";
import {
  ArrowUpRight,
  Building2,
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

// ── The invoice in the hero ──────────────────────────────────────────────────

const INVOICE_LINES: { description: string; quantity: string }[] = [
  {
    description: "Invoice editor with tax, discounts and live totals",
    quantity: "1",
  },
  { description: "Currencies, converted at live rates", quantity: "170+" },
  { description: "PDF export and email to your customer", quantity: "1" },
  { description: "Dashboard with payment status and due dates", quantity: "1" },
  { description: "Signups needed before you start", quantity: "0" },
];

const LINE_GRID =
  "grid items-baseline gap-x-4 grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_88px_88px_96px]";

function HeroInvoice() {
  return (
    <article
      aria-label="An invoice for Invoicer itself"
      className={cn(SURFACE, "rounded-[28px] px-5 py-7 sm:px-10 sm:py-10")}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-6">
        <h1 className="text-balance text-[1.875rem] font-semibold leading-[1.04] sm:max-w-[16ch] tracking-[-0.035em] text-black sm:text-6xl dark:text-white">
          Send your first invoice in minutes.
        </h1>
        <dl className="grid grid-cols-[auto_auto] gap-x-6 gap-y-1.5 text-sm sm:pt-2">
          <dt className="text-(--muted)">Invoice</dt>
          <dd className="font-medium tabular-nums text-black dark:text-white">
            INV-0001
          </dd>
          <dt className="text-(--muted)">From</dt>
          <dd className="font-medium text-black dark:text-white">Invoicer</dd>
          <dt className="text-(--muted)">Bill to</dt>
          <dd className="font-medium text-black dark:text-white">You</dd>
          <dt className="text-(--muted)">Due</dt>
          <dd className="font-medium text-black dark:text-white">
            When you are ready
          </dd>
        </dl>
      </div>

      <div className="mt-9 sm:mt-12">
        <div
          aria-hidden="true"
          className={cn(
            LINE_GRID,
            "border-b border-(--border) pb-2.5 text-[0.8125rem] text-(--muted)",
          )}
        >
          <span>Description</span>
          <span className="text-right max-sm:hidden">Quantity</span>
          <span className="text-right max-sm:hidden">Rate</span>
          <span className="text-right">Amount</span>
        </div>
        <ul>
          {INVOICE_LINES.map((line) => (
            <li
              key={line.description}
              className={cn(
                LINE_GRID,
                "border-b border-(--border) py-3 text-[0.9375rem]",
              )}
            >
              <span className="text-black dark:text-white">
                {line.description}
              </span>
              <span className="text-right tabular-nums text-(--muted) max-sm:hidden">
                {line.quantity}
              </span>
              <span className="text-right tabular-nums text-(--muted) max-sm:hidden">
                £0.00
              </span>
              <span className="text-right font-medium tabular-nums text-black dark:text-white">
                £0.00
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-7 flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <p className="max-w-sm text-[0.9375rem] leading-relaxed text-(--muted)">
          Start as a guest with no card and no account. Create an account later,
          when you want your invoices saved and tracked.
        </p>
        <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
          <p className="flex items-baseline gap-3">
            <span className="text-sm text-(--muted)">Total due</span>
            <span className="text-3xl font-semibold tabular-nums tracking-[-0.02em] text-black dark:text-white">
              £0.00
            </span>
          </p>
          <Button asChild size="lg">
            <Link href="/invoices/create">
              Create an invoice
              <ArrowUpRight data-icon="inline-end" />
            </Link>
          </Button>
        </div>
      </div>
    </article>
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
  status: RowStatus;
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
          See who has paid, who is late and what is still a draft.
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

      <div className={cn(SURFACE, "mt-8 overflow-hidden")}>
        <div
          aria-hidden="true"
          className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-(--border) px-5 py-3 text-[0.8125rem] text-(--muted) sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_120px_100px] sm:px-6"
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
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b border-(--border) px-5 py-3 last:border-b-0 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_120px_100px] sm:px-6"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <CustomerTile name={row.customer} />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-black dark:text-white">
                        {row.customer}
                      </p>
                      <p className="text-[0.8125rem] tabular-nums text-(--muted)">
                        {row.number}
                      </p>
                    </div>
                  </div>
                  <div className="text-sm max-sm:hidden">
                    <p className="text-black dark:text-white">{row.due}</p>
                    {row.hint && (
                      <p
                        className={cn(
                          "text-[0.8125rem]",
                          row.late
                            ? "text-orange-700 dark:text-orange-400"
                            : "text-(--muted)",
                        )}
                      >
                        {row.hint}
                      </p>
                    )}
                  </div>
                  <div className="max-sm:hidden">
                    <StatusChip status={row.status} />
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <p className="font-medium tabular-nums text-black dark:text-white">
                      {row.amount}
                    </p>
                    {/* On a phone the status sits under the amount */}
                    <StatusChip status={row.status} className="sm:hidden" />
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

const PARTS: { icon: AppIcon; tone: TileTone; title: string; body: string }[] =
  [
    {
      icon: LayoutTemplate,
      tone: "pink",
      title: "Templates",
      body: "Save an invoice once and reuse it for the same work every month.",
    },
    {
      icon: Users,
      tone: "green",
      title: "Customers",
      body: "Keep each customer's details, so Bill to fills itself in.",
    },
    {
      icon: Building2,
      tone: "orange",
      title: "Companies",
      body: "Bill from more than one business, each with its own logo.",
    },
    {
      icon: Landmark,
      tone: "teal",
      title: "Bank accounts",
      body: "Put the right payment details on every invoice.",
    },
    {
      icon: Send,
      tone: "blue",
      title: "PDF and email",
      body: "Download a branded PDF, or email it to the customer from the app.",
    },
    {
      icon: KeyRound,
      tone: "amber",
      title: "API keys",
      body: "Let your scripts and agents create and send invoices for you.",
    },
  ];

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

      <div className={cn(SURFACE, "mt-8 overflow-hidden")}>
        <ul className="grid gap-x-10 gap-y-9 p-6 sm:grid-cols-2 sm:p-10 lg:grid-cols-3">
          {PARTS.map((part) => (
            <li key={part.title} className="flex items-start gap-3.5">
              <IconTile icon={part.icon} tone={part.tone} />
              <div>
                <h3 className="font-medium text-black dark:text-white">
                  {part.title}
                </h3>
                <p className="mt-1 text-[0.9375rem] leading-relaxed text-(--muted)">
                  {part.body}
                </p>
              </div>
            </li>
          ))}
        </ul>

        {/* Currency band: the codes drift past; reduced motion holds them still */}
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-(--border) px-6 py-5 sm:px-10">
          <p className="shrink-0 text-[0.9375rem] font-medium text-black dark:text-white">
            Bill in 170+ currencies
          </p>
          <div
            aria-hidden="true"
            className="relative flex min-w-0 flex-1 basis-64 overflow-hidden"
            style={{
              maskImage:
                "linear-gradient(90deg, transparent, black 10%, black 90%, transparent)",
            }}
          >
            <div className="animate-marquee-x flex shrink-0 items-center gap-8 pr-8">
              {[...CURRENCIES, ...CURRENCIES].map((code, i) => (
                <span
                  key={`${code}-${i}`}
                  className="text-sm tabular-nums text-(--muted)"
                >
                  {code}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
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
          <p className="text-lg font-semibold tracking-[-0.02em] text-black dark:text-white">
            Invoicer
          </p>
          <p className="mt-2 max-w-xs text-[0.9375rem] leading-relaxed text-(--muted)">
            Invoices for freelancers and small teams. Free to start.
          </p>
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
                    className="rounded-sm text-black outline-none transition-colors hover:text-(--muted) focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p className="mt-10 text-sm text-(--muted)">© 2026 Invoicer</p>
    </footer>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function HomeLanding() {
  return (
    <div className="bg-(--shell)">
      <main>
        {/* The invoice fills the first screen below the top bar */}
        <section
          className={cn(
            COLUMN,
            "flex min-h-[calc(100svh-65px)] flex-col justify-center py-6 sm:py-10",
          )}
        >
          <HeroInvoice />
        </section>
        <SampleList />
        <Parts />
      </main>
      <Footer />
    </div>
  );
}
