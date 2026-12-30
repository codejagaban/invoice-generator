"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/app/components/ui/switch";
import { formatDate } from "@/app/lib/invoice";
import { nextReminder, nextRunDay } from "@/app/lib/reminders";
import type { Invoice } from "@/app/lib/types";

/** What happens next, in a sentence. */
function explain(invoice: Invoice): string {
  if (!invoice.customer.email) {
    return "Add an email address for this customer to remind them.";
  }
  const next = nextReminder(invoice, nextRunDay());
  if (invoice.status === "sent" && !next) {
    return "There are no more reminders for this due date.";
  }
  if (!invoice.reminders) {
    return "Emails your customer 3 days before the due date, then 3 and 14 days after, until you mark it as paid.";
  }
  if (invoice.status !== "sent" || !next) {
    return "These start once the invoice is sent.";
  }
  return `The next one goes to ${invoice.customer.email} on ${formatDate(next.day)}.`;
}

/** Turns payment reminders on or off for one unpaid invoice. */
export default function Reminders({
  invoice,
  onChange,
  className,
}: {
  invoice: Invoice;
  /** Saves the choice, and returns false if that did not work. */
  onChange: (on: boolean) => Promise<boolean>;
  className?: string;
}) {
  const id = useId();
  const [saving, setSaving] = useState<boolean | null>(null);
  const on = saving ?? invoice.reminders ?? false;
  const due = invoice.dueDate.slice(0, 10);
  const lastSent = invoice.remindersSent
    ?.filter((reminder) => reminder.dueDate === due)
    .at(-1);

  const change = async (next: boolean) => {
    setSaving(next);
    const saved = await onChange(next).catch(() => false);
    if (!saved) toast.error("Could not save that. Try again.");
    setSaving(null);
  };

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-4">
        <label
          htmlFor={id}
          className="text-sm font-medium text-black dark:text-white"
        >
          Payment reminders
        </label>
        <Switch
          id={id}
          checked={on}
          // Can always be turned off, even with nobody left to email
          disabled={saving !== null || (!on && !invoice.customer.email)}
          onCheckedChange={change}
          aria-describedby={`${id}-about`}
        />
      </div>
      <p
        id={`${id}-about`}
        className="mt-1 break-words text-[0.8125rem] text-(--muted)"
      >
        {explain({ ...invoice, reminders: on })}
        {lastSent && ` Last sent on ${formatDate(lastSent.sentAt)}.`}
      </p>
    </div>
  );
}
