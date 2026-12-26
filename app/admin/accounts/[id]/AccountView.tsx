"use client";

import { useState } from "react";
import type { AdminAccount, AdminInvoice } from "@/app/lib/admin-account";
import { money, plural } from "@/app/lib/invoice-display";
import { cn } from "@/app/lib/utils";
import { Button } from "@/app/components/ui/button";
import IconTile from "@/app/components/shared/IconTile";
import { ChevronDown } from "@/app/components/shared/icons";
import {
  Detail,
  Page,
  PageHeader,
  SURFACE,
} from "@/app/components/shared/Page";
import StatusChip from "@/app/components/shared/StatusBadge";
import { stopReason } from "../../stop-reason";
import { useSending } from "../../use-sending";

const ROWS = 20;
const TITLE = "text-base font-medium text-black dark:text-white";
const SENDING = {
  normal: "Normal limits",
  approved: "Approved, skips the checks",
  blocked: "Blocked",
};

/** One invoice; opens to show what it says. */
function InvoiceRow({ invoice }: { invoice: AdminInvoice }) {
  const [open, setOpen] = useState(false);
  const { from, to } = invoice;
  return (
    <li className="border-t border-(--border)">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-sm transition-colors duration-150 hover:bg-black/3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 sm:px-6 dark:hover:bg-white/4"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-black dark:text-white">
            {to.name || "No customer"}
          </span>
          <span className="block truncate text-[0.8125rem] text-(--muted)">
            {invoice.number}, {invoice.made}
          </span>
        </span>
        <StatusChip status={invoice.status} className="max-sm:hidden" />
        <span className="w-[96px] text-right font-medium text-black tabular-nums dark:text-white">
          {money(invoice.total, invoice.currency, true)}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 text-(--muted) transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </button>
      {open && (
        <div className="grid gap-5 px-4 pt-1 pb-5 sm:px-6">
          <dl className="grid gap-4 sm:grid-cols-2">
            <Detail label="From">
              {from.name || "No company name"}
              {[from.email, from.phone].filter(Boolean).map((line) => (
                <span key={line} className="block text-(--muted)">
                  {line}
                </span>
              ))}
            </Detail>
            <Detail label="To">
              {to.name || "No customer"}
              {to.email && (
                <span className="block text-(--muted)">{to.email}</span>
              )}
            </Detail>
          </dl>
          <ul className="grid gap-2 text-sm">
            {invoice.items.map((item, i) => (
              <li key={i} className="flex justify-between gap-4">
                <span className="min-w-0 text-black wrap-anywhere dark:text-white">
                  {item.description || "No description"}
                </span>
                <span className="shrink-0 text-(--muted) tabular-nums">
                  {item.quantity.toLocaleString("en-GB")} ×{" "}
                  {money(item.rate, invoice.currency, true)}
                </span>
              </li>
            ))}
          </ul>
          {invoice.notes && (
            <dl>
              <Detail label="Notes" className="whitespace-pre-line">
                {invoice.notes}
              </Detail>
            </dl>
          )}
          <p className="text-[0.8125rem] text-(--muted)">
            {invoice.emails > 0
              ? `Emailed ${plural(invoice.emails, "time")}`
              : "Not emailed from Invoicer"}
          </p>
        </div>
      )}
    </li>
  );
}

export default function AccountView({ account }: { account: AdminAccount }) {
  const { change, busy, SendingDialog } = useSending();
  const [all, setAll] = useState(false);
  const { invoices, held, sending } = account;
  const set = (to: typeof sending) =>
    change(account.id, account.name, to, sending);

  return (
    <Page>
      <PageHeader
        title={account.name}
        description={account.email}
        back="/admin"
        backLabel="Back to Platform"
      >
        {account.canChange && (
          <>
            {sending !== "blocked" && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => set(sending === "approved" ? "normal" : "approved")}
              >
                {sending === "approved" ? "Remove approval" : "Approve"}
              </Button>
            )}
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => set(sending === "blocked" ? "normal" : "blocked")}
            >
              {sending === "blocked" ? "Unblock" : "Block"}
            </Button>
          </>
        )}
      </PageHeader>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_372px]">
        <section className={cn(SURFACE, "overflow-hidden max-xl:order-2")}>
          <div className="px-4 pt-[22px] pb-4 sm:px-6">
            <h2 className={TITLE}>Invoices</h2>
            <p className="text-sm text-(--muted)">
              {invoices.length === 0
                ? "None yet"
                : `${invoices.length.toLocaleString("en-GB")} in total, newest first`}
            </p>
          </div>
          <ul>
            {(all ? invoices : invoices.slice(0, ROWS)).map((invoice) => (
              <InvoiceRow key={invoice.id} invoice={invoice} />
            ))}
          </ul>
          {invoices.length > ROWS && (
            <div className="border-t border-(--border) px-4 py-3 sm:px-6">
              <Button
                variant="outline"
                aria-expanded={all}
                onClick={() => setAll((value) => !value)}
              >
                {all ? "Show fewer" : `Show all ${invoices.length}`}
              </Button>
            </div>
          )}
        </section>

        <div className="grid gap-5">
          <section className={cn(SURFACE, "px-4 py-[22px] sm:px-6")}>
            <h2 className={TITLE}>Details</h2>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5">
              <Detail label="Email sending" className="col-span-2">
                {SENDING[sending]}
              </Detail>
              <Detail label="Joined">{account.joined}</Detail>
              <Detail label="Email address">
                {account.emailConfirmed ? "Confirmed" : "Not confirmed"}
              </Detail>
              <Detail label="Emails sent">
                {account.emails.toLocaleString("en-GB")}
              </Detail>
              <Detail label="Saved customers">
                {account.customers.toLocaleString("en-GB")}
              </Detail>
              <Detail label="Password">
                {account.hasPassword ? "Set" : "None, uses Google"}
              </Detail>
            </dl>
          </section>

          {held.length > 0 && (
            <section className={cn(SURFACE, "px-4 pt-[22px] pb-2 sm:px-6")}>
              <h2 className={TITLE}>Stopped emails</h2>
              <p className="text-sm text-(--muted)">
                They look like scams, so they were not sent.
              </p>
              <ul className="mt-4">
                {held.map((item) => {
                  const { icon, title } = stopReason(item.reason);
                  return (
                    <li
                      key={item.invoiceId}
                      className="flex gap-3.5 border-t border-(--border) py-4"
                    >
                      <IconTile icon={icon} tone="orange" />
                      <div className="min-w-0 text-sm">
                        <p className="font-medium text-black dark:text-white">
                          {title}
                        </p>
                        <p className="text-(--muted) wrap-anywhere">
                          {item.invoiceNumber ?? "Deleted invoice"} to{" "}
                          {item.recipient}
                        </p>
                        <p className="text-(--muted)" title={item.exact}>
                          {item.when}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </div>
      <SendingDialog />
    </Page>
  );
}
