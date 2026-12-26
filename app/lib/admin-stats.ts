/**
 * Numbers for /admin, across every account. Reads only.
 *
 * Days are UTC. Invoice dates are stored as ISO text, which sorts and compares
 * correctly as text, so a malformed one cannot break a query.
 */

import pool from "@/app/lib/pool";
import { isAdmin } from "@/app/lib/admin";
import { isBlockedSender } from "@/app/lib/blocked-senders";
import { invoiceTotal } from "@/app/lib/invoice-display";
import type { RowStatus } from "@/app/lib/invoice-display";
import type { Invoice } from "@/app/lib/types";

export const ADMIN_PERIODS = [
  { value: "30d", label: "30 days", previous: "previous 30 days" },
  { value: "12w", label: "12 weeks", previous: "previous 12 weeks" },
  { value: "12m", label: "12 months", previous: "previous 12 months" },
  { value: "all", label: "All time", previous: "" },
] as const;

export type AdminPeriod = (typeof ADMIN_PERIODS)[number]["value"];
export type Series = "signups" | "invoices" | "emails";
export type SendingStatus = "normal" | "approved" | "blocked";
export type ActivityKind = "signup" | "invoice" | "email" | "held";

export interface Figure {
  now: number;
  /** null for all time, which has nothing before it */
  before: number | null;
}

export interface AdminStats {
  totalAccounts: number;
  figures: Record<Series | "active", Figure>;
  /** Day the first email was logged, or null while there are none. */
  emailsSince: string | null;
  bars: ({ label: string; full: string } & Record<Series, number>)[];
  /** How far the accounts that joined in the period got. */
  steps: { joined: number; made: number; sent: number; paid: number };
  billed: { currency: string; total: number; count: number }[];
  /** Invoices made in the period, by where they stand now. */
  statuses: Record<RowStatus, number>;
  held: {
    invoiceId: string;
    userId: string;
    account: string;
    invoiceNumber: string | null;
    recipient: string;
    reason: string;
    when: string;
  }[];
  activity: {
    id: string;
    kind: ActivityKind;
    account: string;
    detail: string | null;
    when: string;
    exact: string;
  }[];
  accounts: {
    id: string;
    name: string;
    email: string;
    joined: string;
    invoices: number;
    sent: number;
    lastActive: string | null;
    sending: SendingStatus;
    /** False for admins and for accounts blocked in the code. */
    canChange: boolean;
  }[];
}

const ACTIVITY_LIMIT = 60;
const ACCOUNT_LIMIT = 500;
/** Most bars "all time" draws, so one wildly wrong date cannot stretch it. */
const MAX_MONTHS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;
export const ZONE = "Europe/London";

const toDay = (date: Date) => date.toISOString().slice(0, 10);
const fromDay = (day: string) => new Date(`${day}T00:00:00Z`);
const addDays = (date: Date, days: number) =>
  new Date(date.getTime() + days * DAY_MS);
const addMonths = (date: Date, months: number) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));

/** "4 Mar 2026"; UTC for whole days, London for moments. */
export function dayText(date: Date, zone = "UTC", year = true): string {
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(year && { year: "numeric" }),
    timeZone: zone,
  });
}

export function ago(iso: string, now: Date): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`;
  const days = Math.floor(minutes / (24 * 60));
  if (days < 7) return days === 1 ? "Yesterday" : `${days} days ago`;
  return dayText(date, ZONE, date.getUTCFullYear() !== now.getUTCFullYear());
}

export function exactText(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: ZONE,
  });
}

/** The first day of each bar, oldest first, and where the period before starts. */
function buckets(period: AdminPeriod, today: Date, firstDay: string) {
  if (period === "30d" || period === "12w") {
    // Three days to a point: single days zigzag too much to show a trend
    const size = period === "30d" ? 3 : 7;
    const count = period === "30d" ? 10 : 12;
    const start = addDays(today, 1 - size * count);
    return {
      starts: Array.from({ length: count }, (_, i) => addDays(start, i * size)),
      previousStart: addDays(start, -size * count),
    };
  }
  const month = addMonths(today, 0);
  const first = fromDay(firstDay);
  const count =
    period === "12m"
      ? 12
      : Math.min(
          MAX_MONTHS,
          (month.getUTCFullYear() - first.getUTCFullYear()) * 12 +
            month.getUTCMonth() -
            first.getUTCMonth() +
            1,
        );
  const start = addMonths(month, 1 - count);
  return {
    starts: Array.from({ length: count }, (_, i) => addMonths(start, i)),
    previousStart: period === "12m" ? addMonths(start, -12) : null,
  };
}

function barLabel(start: Date, period: AdminPeriod, bars: number) {
  if (period === "30d" || period === "12w") {
    const end = dayText(addDays(start, period === "30d" ? 2 : 6));
    return {
      label: dayText(start, "UTC", false),
      full: `${dayText(start, "UTC", false)} to ${end}`,
    };
  }
  const name = (year: boolean) =>
    start.toLocaleDateString("en-GB", {
      month: "short",
      ...(year && { year: "numeric" }),
      timeZone: "UTC",
    });
  const year = String(start.getUTCFullYear()).slice(2);
  return {
    // Past a year the same month comes round again
    label: bars > 12 ? `${name(false)} ${year}` : name(false),
    full: name(true),
  };
}

const DAY_COUNTS = `
  SELECT 'signups' AS series, to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, count(*)::int AS n
  FROM users WHERE is_anonymous = false GROUP BY 2
  UNION ALL
  SELECT 'invoices', left(created_at, 10), count(*)::int FROM invoices GROUP BY 2
  UNION ALL
  SELECT 'emails', to_char(sent_at AT TIME ZONE 'UTC', 'YYYY-MM-DD'), count(*)::int
  FROM sent_emails GROUP BY 2`;

/** Each kind of event, newest first, cut to the limit before they are merged. */
const ACTIVITY = `
  SELECT e.*, coalesce(nullif(trim(u.name), ''), u.email, 'Unnamed account') AS account
  FROM (
    (SELECT 'signup' AS kind, id AS ref, id AS user_id, NULL AS detail,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS at
     FROM users WHERE is_anonymous = false ORDER BY created_at DESC LIMIT $1)
    UNION ALL
    (SELECT 'invoice', id, user_id, invoice_number, created_at
     FROM invoices ORDER BY created_at DESC LIMIT $1)
    UNION ALL
    (SELECT 'email', s.id::text, s.user_id, i.invoice_number,
            to_char(s.sent_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
     FROM sent_emails s LEFT JOIN invoices i ON i.id = s.invoice_id
     ORDER BY s.sent_at DESC LIMIT $1)
    UNION ALL
    (SELECT 'held', h.user_id || h.invoice_id, h.user_id, i.invoice_number,
            to_char(h.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
     FROM held_invoices h LEFT JOIN invoices i ON i.id = h.invoice_id
     ORDER BY h.created_at DESC LIMIT $1)
  ) e
  JOIN users u ON u.id = e.user_id
  ORDER BY e.at DESC LIMIT $1`;

const ACCOUNTS = `
  SELECT u.id, u.name, u.email, u.created_at, u.sending_status,
         count(i.id)::int AS invoices,
         (count(i.id) FILTER (WHERE i.status IN ('sent', 'paid')))::int AS sent,
         max(i.updated_at) AS last_active
  FROM users u LEFT JOIN invoices i ON i.user_id = u.id
  WHERE u.is_anonymous = false
  GROUP BY u.id ORDER BY u.created_at DESC LIMIT $1`;

/** Held invoices of accounts nobody has approved or blocked yet. */
const HELD = `
  SELECT h.invoice_id, h.user_id, h.recipient, h.reason, h.created_at, i.invoice_number,
         coalesce(u.email, u.name, 'Unnamed account') AS account
  FROM held_invoices h
  JOIN users u ON u.id = h.user_id
  LEFT JOIN invoices i ON i.id = h.invoice_id
  WHERE u.sending_status IS NULL
  ORDER BY h.created_at DESC LIMIT 100`;

export async function getAdminStats(period: AdminPeriod): Promise<AdminStats> {
  const now = new Date();
  const today = fromDay(toDay(now));

  const { rows: dayRows } = await pool.query<{
    series: Series;
    day: string;
    n: number;
  }>(DAY_COUNTS);
  // Invoice dates come from the browser, so leave out any that are not dates
  const days = dayRows.filter(
    (row) =>
      /^\d{4}-\d{2}-\d{2}$/.test(row.day) &&
      !Number.isNaN(fromDay(row.day).getTime()),
  );
  const firstDay = days.reduce(
    (first, row) => (row.day < first ? row.day : first),
    toDay(today),
  );

  const { starts, previousStart } = buckets(period, today, firstDay);
  const from = period === "all" ? "" : toDay(starts[0]);
  const before = previousStart ? toDay(previousStart) : null;

  const count = (series: Series): Figure => {
    const sum = (list: typeof days) =>
      list.reduce((total, row) => total + row.n, 0);
    const own = days.filter((row) => row.series === series);
    return {
      now: sum(own.filter((row) => row.day >= from)),
      before:
        before === null
          ? null
          : sum(own.filter((row) => row.day >= before && row.day < from)),
    };
  };

  const [active, steps, billed, statuses, held, activity, accounts] = await Promise.all([
    pool.query<{ now: number; before: number }>(
      `SELECT (count(DISTINCT user_id) FILTER (WHERE created_at >= $1))::int AS now,
              (count(DISTINCT user_id) FILTER (WHERE created_at >= $2 AND created_at < $1))::int AS before
       FROM invoices`,
      [from, before ?? from],
    ),
    pool.query<AdminStats["steps"]>(
      `SELECT count(*)::int AS joined,
              (count(*) FILTER (WHERE made > 0))::int AS made,
              (count(*) FILTER (WHERE sent > 0))::int AS sent,
              (count(*) FILTER (WHERE paid > 0))::int AS paid
       FROM (
         SELECT u.id, count(i.id) AS made,
                count(i.id) FILTER (WHERE i.status IN ('sent', 'paid')) AS sent,
                count(i.id) FILTER (WHERE i.status = 'paid') AS paid
         FROM users u LEFT JOIN invoices i ON i.user_id = u.id
         WHERE u.is_anonymous = false
           AND to_char(u.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') >= $1
         GROUP BY u.id
       ) reached`,
      [from],
    ),
    pool.query(
      `SELECT currency, items, tax_rate, discount_type, discount_value
       FROM invoices WHERE status IN ('sent', 'paid') AND created_at >= $1`,
      [from],
    ),
    pool.query<{ status: RowStatus; n: number }>(
      `SELECT CASE WHEN status = 'sent' AND left(due_date, 10) < $2 THEN 'overdue' ELSE status END AS status,
              count(*)::int AS n
       FROM invoices WHERE created_at >= $1 GROUP BY 1`,
      [from, toDay(today)],
    ),
    pool.query(HELD),
    pool.query(ACTIVITY, [ACTIVITY_LIMIT]),
    pool.query(ACCOUNTS, [ACCOUNT_LIMIT]),
  ]);

  const byCurrency = new Map<string, { total: number; count: number }>();
  for (const row of billed.rows) {
    const total = invoiceTotal({
      items: row.items,
      taxRate: row.tax_rate ?? undefined,
      discountType: row.discount_type ?? undefined,
      discountValue: row.discount_value ?? undefined,
    } as Invoice);
    const entry = byCurrency.get(row.currency) ?? { total: 0, count: 0 };
    entry.total += Number.isFinite(total) ? total : 0;
    entry.count += 1;
    byCurrency.set(row.currency, entry);
  }

  const bars = starts.map((start, i) => {
    const low = toDay(start);
    const high = i + 1 < starts.length ? toDay(starts[i + 1]) : null;
    const total = (series: Series) =>
      days
        .filter(
          (row) =>
            row.series === series &&
            // Anything older than the first bar of "all time" counts in it
            (row.day >= low || (period === "all" && i === 0)) &&
            (high === null || row.day < high),
        )
        .reduce((sum, row) => sum + row.n, 0);
    return {
      ...barLabel(start, period, starts.length),
      signups: total("signups"),
      invoices: total("invoices"),
      emails: total("emails"),
    };
  });

  const emailDays = days
    .filter((row) => row.series === "emails")
    .map((row) => row.day)
    .sort();

  return {
    totalAccounts: days
      .filter((row) => row.series === "signups")
      .reduce((sum, row) => sum + row.n, 0),
    figures: {
      signups: count("signups"),
      invoices: count("invoices"),
      emails: count("emails"),
      active: {
        now: active.rows[0].now,
        before: before === null ? null : active.rows[0].before,
      },
    },
    emailsSince: emailDays.length ? dayText(fromDay(emailDays[0])) : null,
    bars,
    steps: steps.rows[0],
    billed: [...byCurrency]
      .map(([currency, entry]) => ({ currency, ...entry }))
      .sort((a, b) => b.count - a.count),
    statuses: {
      paid: 0,
      sent: 0,
      overdue: 0,
      draft: 0,
      cancelled: 0,
      ...Object.fromEntries(statuses.rows.map((row) => [row.status, row.n])),
    },
    held: held.rows
      .filter((row) => !isBlockedSender(row.user_id))
      .map((row) => ({
        invoiceId: row.invoice_id,
        userId: row.user_id,
        account: row.account,
        invoiceNumber: row.invoice_number,
        recipient: row.recipient,
        reason: row.reason,
        when: ago(row.created_at.toISOString(), now),
      })),
    activity: activity.rows.map((row) => ({
      id: `${row.kind}-${row.ref}`,
      kind: row.kind,
      account: row.account,
      detail: row.detail,
      when: ago(row.at, now),
      exact: exactText(row.at),
    })),
    accounts: accounts.rows.map((row) => ({
      id: row.id,
      name: row.name?.trim() || row.email || "Unnamed account",
      email: row.email ?? "",
      joined: dayText(row.created_at, ZONE),
      invoices: row.invoices,
      sent: row.sent,
      lastActive: row.last_active ? ago(row.last_active, now) : null,
      sending:
        row.sending_status === "blocked" || isBlockedSender(row.id)
          ? "blocked"
          : row.sending_status === "approved"
            ? "approved"
            : "normal",
      canChange: !isAdmin(row.id) && !isBlockedSender(row.id),
    })),
  };
}
