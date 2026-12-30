/**
 * When an unpaid invoice's customer is reminded. The invoice page and the
 * daily job both ask here, so the date shown is the date it goes out.
 */

import type { Invoice, ReminderStage } from "./types";

/** The hour the job in vercel.json runs, in UTC. Change both together. */
const RUN_HOUR_UTC = 9;

/** Nobody is emailed about the same invoice twice within this many days. */
const QUIET_DAYS = 2;

/**
 * Days from the due date. Each reminder goes on its first day, or on a later
 * one up to `last` if that day was missed or reminders were turned on late.
 */
const STAGES: { stage: ReminderStage; first: number; last: number }[] = [
  { stage: "before", first: -3, last: -2 },
  { stage: "late", first: 3, last: 13 },
  { stage: "final", first: 14, last: 20 },
];

/** The due dates that can have a reminder today, counted in days from today. */
export const DUE_WINDOW = { from: -20, to: 3 };

/** Works on plain YYYY-MM-DD days, so no time zone can move them. */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** The day of the job's next run. */
export function nextRunDay(now = new Date()): string {
  const today = utcDay(now);
  return now.getUTCHours() < RUN_HOUR_UTC ? today : addDays(today, 1);
}

/**
 * The next reminder for an invoice that is waiting to be paid, on `from` or
 * later. Null when there are none left.
 */
export function nextReminder(
  invoice: Pick<Invoice, "dueDate" | "remindersSent" | "emailedAt">,
  from: string,
): { stage: ReminderStage; day: string } | null {
  const due = invoice.dueDate.slice(0, 10);
  if (Number.isNaN(Date.parse(`${due}T00:00:00Z`))) return null;

  const quietUntil = invoice.emailedAt
    ? addDays(utcDay(new Date(invoice.emailedAt)), QUIET_DAYS)
    : from;
  const earliest = quietUntil > from ? quietUntil : from;

  for (const { stage, first, last } of STAGES) {
    const sent = invoice.remindersSent?.some(
      (reminder) => reminder.stage === stage && reminder.dueDate === due,
    );
    if (sent) continue;
    const planned = addDays(due, first);
    const day = planned > earliest ? planned : earliest;
    if (day <= addDays(due, last)) return { stage, day };
  }
  return null;
}
