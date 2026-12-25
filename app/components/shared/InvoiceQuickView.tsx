"use client";

/**
 * Invoice quick view: slides in from the right over the list the user was on.
 */

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowUpRight,
  FileDown,
  Pencil,
  Trash2,
} from "@/app/components/shared/icons";
import { Button } from "@/app/components/ui/button";
import { Spinner } from "@/app/components/ui/spinner";
import CustomerTile from "@/app/components/shared/CustomerTile";
import SidePanel from "@/app/components/shared/SidePanel";
import StatusMenu from "@/app/components/shared/StatusMenu";
import { Detail } from "@/app/components/shared/Page";
import { useConfirm } from "@/app/components/shared/ConfirmDialog";
import type { Invoice } from "@/app/lib/types";
import { calculateInvoiceSummary, formatDate } from "@/app/lib/invoice";
import { dueHint, money, rowStatus } from "@/app/lib/invoice-display";
import {
  deleteInvoice,
  getAccountById,
  getDefaultAccountDetails,
  getDefaultCompanyDetails,
  updateInvoice,
} from "@/app/lib/storage";
import { downloadInvoicePDF } from "@/app/lib/pdf";
import { cn } from "@/app/lib/utils";

export default function InvoiceQuickView({
  invoice,
  onClose,
  onChanged,
  onDeleted,
}: {
  /** The invoice to show; null closes the panel. */
  invoice: Invoice | null;
  onClose: () => void;
  onChanged: (invoice: Invoice) => void;
  onDeleted: (id: string) => void;
}) {
  const [confirm, ConfirmDialogUI] = useConfirm();
  const [busy, setBusy] = useState<"status" | "pdf" | null>(null);
  // Keeps the last invoice on screen while the panel slides out
  const [last, setLast] = useState<Invoice | null>(invoice);
  if (invoice && invoice !== last) setLast(invoice);
  const inv = invoice ?? last;

  const changeStatus = async (status: Invoice["status"]) => {
    if (!inv || status === inv.status) return;
    setBusy("status");
    try {
      const updated = await updateInvoice(inv.id, { status });
      if (updated) onChanged(updated);
    } catch {
      toast.error("Could not change the status. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const downloadPdf = async () => {
    if (!inv) return;
    setBusy("pdf");
    try {
      const account = inv.accountId
        ? await getAccountById(inv.accountId)
        : await getDefaultAccountDetails();
      const company = inv.company || (await getDefaultCompanyDetails());
      await downloadInvoicePDF(inv, company || undefined, account || undefined);
    } catch {
      toast.error("Could not make the PDF. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!inv) return;
    const ok = await confirm({
      title: "Delete invoice",
      description: `Delete ${inv.invoiceNumber}? This cannot be undone.`,
      variant: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    await deleteInvoice(inv.id);
    onDeleted(inv.id);
    onClose();
  };

  const status = inv ? rowStatus(inv) : "draft";
  const hint = inv ? dueHint(inv, status) : null;
  const summary = inv
    ? calculateInvoiceSummary(
        inv.items,
        inv.taxRate,
        inv.discountType,
        inv.discountValue,
      )
    : null;
  const discount = summary ? summary.itemDiscount + summary.globalDiscount : 0;
  const customerName = inv?.customer.name.trim() || "No name";

  return (
    <>
      <SidePanel
        open={!!invoice}
        modal={false}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        title={inv ? `Invoice ${inv.invoiceNumber}` : "Invoice"}
        description={inv ? `For ${customerName}` : undefined}
        header={
          inv && (
            <div className="flex min-w-0 items-center gap-3">
              <CustomerTile name={customerName} />
              <div className="min-w-0">
                <p className="truncate font-medium text-black dark:text-white">
                  {customerName}
                </p>
                <p className="font-mono text-[0.8125rem] text-(--muted)">
                  {inv.invoiceNumber}
                </p>
              </div>
            </div>
          )
        }
        footer={
          inv && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="mr-auto text-(--muted) hover:text-destructive"
                onClick={remove}
                aria-label="Delete invoice"
                title="Delete invoice"
              >
                <Trash2 aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={downloadPdf}
                disabled={busy === "pdf"}
              >
                {busy === "pdf" ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <FileDown data-icon="inline-start" aria-hidden="true" />
                )}
                PDF
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href={`/invoices/${inv.id}/edit`}>
                  <Pencil data-icon="inline-start" aria-hidden="true" />
                  Edit
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link href={`/invoices/${inv.id}`}>
                  Open invoice
                  <ArrowUpRight data-icon="inline-end" aria-hidden="true" />
                </Link>
              </Button>
            </>
          )
        }
      >
        {inv && summary && (
          <div className="flex flex-col gap-6">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[0.8125rem] text-(--muted)">Total</p>
                <p className="text-[1.75rem] font-semibold leading-tight tracking-[-0.02em] tabular-nums text-black dark:text-white">
                  {money(summary.total, inv.currency, true)}
                </p>
              </div>
              <StatusMenu
                status={inv.status}
                shown={status}
                onChange={changeStatus}
                disabled={busy === "status"}
              />
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-2xl bg-(--fill) p-4">
              <Detail label="Issued">{formatDate(inv.date)}</Detail>
              <Detail label="Due">
                {formatDate(inv.dueDate)}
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
              </Detail>
              {inv.customer.email && (
                <Detail label="Email" className="col-span-2">
                  {inv.customer.email}
                </Detail>
              )}
            </dl>

            <section aria-label="Items">
              <h3 className="text-[0.8125rem] text-(--muted)">
                {inv.items.length === 1
                  ? "1 item"
                  : `${inv.items.length} items`}
              </h3>
              <ul className="mt-1">
                {inv.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-4 border-b border-(--border) py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="break-words text-black dark:text-white">
                        {item.description || "No description"}
                      </p>
                      <p className="text-[0.8125rem] tabular-nums text-(--muted)">
                        {item.quantity}
                        {item.type === "hours" ? " hrs" : ""} ×{" "}
                        {money(item.rate, inv.currency, true)}
                      </p>
                    </div>
                    <p className="shrink-0 font-medium tabular-nums text-black dark:text-white">
                      {money(item.quantity * item.rate, inv.currency, true)}
                    </p>
                  </li>
                ))}
              </ul>
              <dl className="mt-3 flex flex-col gap-1.5 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-(--muted)">Subtotal</dt>
                  <dd className="tabular-nums text-black dark:text-white">
                    {money(summary.subtotal, inv.currency, true)}
                  </dd>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-(--muted)">Discount</dt>
                    <dd className="tabular-nums text-black dark:text-white">
                      -{money(discount, inv.currency, true)}
                    </dd>
                  </div>
                )}
                {summary.taxAmount > 0 && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-(--muted)">Tax</dt>
                    <dd className="tabular-nums text-black dark:text-white">
                      {money(summary.taxAmount, inv.currency, true)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-4 font-semibold">
                  <dt className="text-black dark:text-white">Total</dt>
                  <dd className="tabular-nums text-black dark:text-white">
                    {money(summary.total, inv.currency, true)}
                  </dd>
                </div>
              </dl>
            </section>

            {inv.notes && (
              <section aria-label="Notes">
                <h3 className="text-[0.8125rem] text-(--muted)">Notes</h3>
                <p className="mt-1 whitespace-pre-wrap text-sm text-black dark:text-white">
                  {inv.notes}
                </p>
              </section>
            )}
          </div>
        )}
      </SidePanel>
      <ConfirmDialogUI />
    </>
  );
}
