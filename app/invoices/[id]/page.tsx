/**
 * Invoice Detail Page
 * Route: /invoices/[id]
 */

"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useConfirm } from "@/app/components/shared/ConfirmDialog";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Pencil,
  Trash2,
  FileDown,
  FileX2,
  Mail,
  CheckCircle2,
} from "@/app/components/shared/icons";
import { Button } from "@/app/components/ui/button";
import { Skeleton } from "@/app/components/ui/skeleton";
import { Spinner } from "@/app/components/ui/spinner";
import { InputWithRef as Input } from "@/app/components/shared/Input";
import Textarea from "@/app/components/shared/Textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/app/components/ui/dialog";
import type { Invoice } from "@/app/lib/types";
import {
  getInvoiceById,
  deleteInvoice,
  updateInvoice,
  getDefaultCompanyDetails,
  getDefaultAccountDetails,
  getAccountById,
} from "@/app/lib/storage";
import { calculateInvoiceSummary, formatDate } from "@/app/lib/invoice";
import { dueHint, money, plural, rowStatus } from "@/app/lib/invoice-display";
import { downloadInvoicePDF } from "@/app/lib/pdf";
import { useDbReady } from "@/app/components/DbScopeProvider";
import EmptyState from "@/app/components/shared/EmptyState";
import StatusMenu from "@/app/components/shared/StatusMenu";
import {
  Detail,
  Page,
  PageHeader,
  SOFT_SHADOW,
  SURFACE,
} from "@/app/components/shared/Page";
import { cn } from "@/app/lib/utils";
import Reminders from "./Reminders";

/** The lines of a postal address, skipping the empty parts. */
function addressLines(party: {
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
}): string[] {
  return [
    party.address,
    [party.city, party.state, party.zipCode].filter(Boolean).join(", "),
    party.country,
  ].filter((line): line is string => !!line);
}

export default function InvoiceDetailPage() {
  const [confirm, ConfirmDialogUI] = useConfirm();
  const dbReady = useDbReady();
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const id = params.id as string;
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);
  const [isMarkingPaid, setIsMarkingPaid] = useState(false);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailForm, setEmailForm] = useState({
    recipientEmail: "",
    subject: "",
    message: "",
  });
  const [emailResult, setEmailResult] = useState<{
    success?: boolean;
    error?: string;
  } | null>(null);

  useEffect(() => {
    if (!dbReady) return;
    (async () => {
      const inv = await getInvoiceById(id);
      setInvoice(inv);
      setIsLoading(false);
    })();
  }, [id, dbReady]);

  const handleStatusChange = async (newStatus: Invoice["status"]) => {
    if (!invoice) return;
    const updated = await updateInvoice(id, { status: newStatus });
    if (updated) setInvoice(updated);
  };

  const handleRemindersChange = async (reminders: boolean) => {
    const updated = await updateInvoice(id, { reminders });
    if (updated) setInvoice(updated);
    return !!updated;
  };

  const handleDownloadPDF = async () => {
    if (!invoice) return;
    try {
      setIsDownloadingPDF(true);
      const account = invoice.accountId
        ? await getAccountById(invoice.accountId)
        : await getDefaultAccountDetails();
      const company = invoice.company || (await getDefaultCompanyDetails());
      await downloadInvoicePDF(
        invoice,
        company || undefined,
        account || undefined,
      );
    } catch (error) {
      toast.error("Could not make the PDF. Try again.");
      console.error(error);
    } finally {
      setIsDownloadingPDF(false);
    }
  };

  const handleDelete = async () => {
    const ok = await confirm({
      title: "Delete invoice",
      description: `Delete ${invoice?.invoiceNumber ?? "this invoice"}? This cannot be undone.`,
      variant: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    await deleteInvoice(id);
    router.push("/invoices");
  };

  const handleMarkAsPaid = async () => {
    if (!invoice) return;
    setIsMarkingPaid(true);
    const updated = await updateInvoice(id, { status: "paid" });
    if (updated) setInvoice(updated);
    setIsMarkingPaid(false);
  };

  const openEmailDialog = () => {
    if (!invoice) return;
    setEmailForm({
      recipientEmail: invoice.customer.email || "",
      subject: `Invoice ${invoice.invoiceNumber}`,
      message: `Hi ${invoice.customer.name},\n\nPlease find your invoice ${invoice.invoiceNumber} below.\n\nThank you for your business.`,
    });
    setEmailResult(null);
    setEmailDialogOpen(true);
  };

  const handleSendEmail = async () => {
    if (!invoice) return;
    setIsSendingEmail(true);
    setEmailResult(null);

    try {
      const res = await fetch("/api/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: invoice.id,
          recipientEmail: emailForm.recipientEmail,
          subject: emailForm.subject,
          message: emailForm.message,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setEmailResult({ error: data.error || "Could not send the email." });
        return;
      }

      setEmailResult({ success: true });

      // Mark invoice as sent if it's still a draft
      if (invoice.status === "draft") {
        await updateInvoice(id, { status: "sent" });
      }
      // Read it again: the email it just had can move the next reminder
      const fresh = await getInvoiceById(id);
      if (fresh) setInvoice(fresh);
    } catch {
      setEmailResult({ error: "Could not reach the server. Try again." });
    } finally {
      setIsSendingEmail(false);
    }
  };

  if (isLoading) {
    return (
      <Page size="medium">
        <div className="mb-5 flex items-center gap-3" aria-hidden="true">
          <Skeleton className="size-9 rounded-full" />
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-3.5 w-56" />
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Skeleton className="h-[520px] rounded-[22px]" />
          <Skeleton className="h-[260px] rounded-[22px]" />
        </div>
      </Page>
    );
  }

  if (!invoice) {
    return (
      <Page size="medium">
        <PageHeader
          title="Invoice"
          back="/invoices"
          backLabel="Back to invoices"
        />
        <div className={SURFACE}>
          <EmptyState
            icon={FileX2}
            title="Invoice not found"
            description="It may have been deleted, or the link is wrong."
          >
            <Button asChild variant="outline">
              <Link href="/invoices">All invoices</Link>
            </Button>
          </EmptyState>
        </div>
      </Page>
    );
  }

  const status = rowStatus(invoice);
  const hint = dueHint(invoice, status);
  const summary = calculateInvoiceSummary(
    invoice.items,
    invoice.taxRate,
    invoice.discountType,
    invoice.discountValue,
  );
  const discount = summary.itemDiscount + summary.globalDiscount;
  const customerName = invoice.customer.name.trim() || "No name";
  const cash = (amount: number) => money(amount, invoice.currency, true);

  return (
    <Page size="medium">
      <PageHeader
        title={invoice.invoiceNumber}
        description={`${customerName}, issued ${formatDate(invoice.date)}`}
        back="/invoices"
        backLabel="Back"
      >
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-(--muted) hover:text-destructive"
          onClick={handleDelete}
          aria-label="Delete invoice"
          title="Delete invoice"
        >
          <Trash2 aria-hidden="true" />
        </Button>
        <Button asChild variant="outline" size="sm" className={SOFT_SHADOW}>
          <Link href={`/invoices/${id}/edit`}>
            <Pencil data-icon="inline-start" aria-hidden="true" />
            Edit
          </Link>
        </Button>
        <Button
          variant="outline"
          size="sm"
          className={SOFT_SHADOW}
          onClick={handleDownloadPDF}
          disabled={isDownloadingPDF}
        >
          {isDownloadingPDF ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <FileDown data-icon="inline-start" aria-hidden="true" />
          )}
          PDF
        </Button>
        <Button
          variant={invoice.status === "paid" ? "default" : "outline"}
          size="sm"
          className={invoice.status === "paid" ? undefined : SOFT_SHADOW}
          onClick={openEmailDialog}
        >
          <Mail data-icon="inline-start" aria-hidden="true" />
          Send
        </Button>
        {invoice.status !== "paid" && (
          <Button size="sm" onClick={handleMarkAsPaid} disabled={isMarkingPaid}>
            {isMarkingPaid ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <CheckCircle2 data-icon="inline-start" aria-hidden="true" />
            )}
            Mark as paid
          </Button>
        )}
      </PageHeader>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* The invoice itself, laid out like the page the customer gets */}
        <article className={cn(SURFACE, "px-5 py-7 sm:px-10 sm:py-10")}>
          <header className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
            <div className="min-w-0">
              <p className="break-words text-xl font-semibold leading-tight tracking-[-0.015em] text-black dark:text-white">
                {invoice.company?.name || "Invoice"}
              </p>
              <p className="mt-0.5 text-sm text-(--muted)">
                {invoice.company?.name ? "Invoice " : ""}
                {invoice.invoiceNumber}
              </p>
              {invoice.company?.name ? (
                <div className="mt-3 text-sm text-(--muted)">
                  <p className="break-words">{invoice.company.email}</p>
                  {addressLines(invoice.company).map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-(--muted)">
                  Your default company is used on the PDF.
                </p>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[0.8125rem] text-(--muted)">Billed to</p>
              <p className="mt-0.5 break-words text-sm font-medium text-black dark:text-white">
                {customerName}
              </p>
              <div className="text-sm text-(--muted)">
                <p className="break-words">{invoice.customer.email}</p>
                {addressLines(invoice.customer).map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
            </div>
          </header>

          <table className="mt-9 w-full border-collapse text-sm">
            <thead>
              <tr className="border-t border-black text-left text-[0.8125rem] text-(--muted) dark:border-white">
                <th className="pb-1.5 pr-3 pt-3 font-normal">Description</th>
                <th className="px-3 pb-1.5 pt-3 text-right font-normal max-sm:hidden">
                  Quantity
                </th>
                <th className="px-3 pb-1.5 pt-3 text-right font-normal max-sm:hidden">
                  Rate
                </th>
                <th className="pb-1.5 pl-3 pt-3 text-right font-normal">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((item) => (
                <tr key={item.id} className="align-top">
                  <td className="py-2 pr-3">
                    <p className="break-words text-black dark:text-white">
                      {item.description || "No description"}
                    </p>
                    <p className="text-[0.8125rem] tabular-nums text-(--muted) sm:hidden">
                      {item.quantity}
                      {item.type === "hours" ? " hrs" : ""} × {cash(item.rate)}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-(--muted) max-sm:hidden">
                    {item.quantity}
                    {item.type === "hours" ? " hrs" : ""}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-(--muted) max-sm:hidden">
                    {cash(item.rate)}
                    {item.type === "hours" ? "/hr" : ""}
                  </td>
                  <td className="whitespace-nowrap py-2 pl-3 text-right tabular-nums text-black dark:text-white">
                    {cash(item.quantity * item.rate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="ml-auto mt-6 flex w-full max-w-[280px] flex-col gap-1.5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-(--muted)">Subtotal</dt>
              <dd className="tabular-nums text-black dark:text-white">
                {cash(summary.subtotal)}
              </dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="text-(--muted)">
                  Discount
                  {invoice.discountType === "percentage" &&
                  invoice.discountValue
                    ? ` (${invoice.discountValue}%)`
                    : ""}
                </dt>
                <dd className="tabular-nums text-black dark:text-white">
                  -{cash(discount)}
                </dd>
              </div>
            )}
            {summary.taxAmount > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="text-(--muted)">
                  Tax{invoice.taxRate ? ` (${invoice.taxRate}%)` : ""}
                </dt>
                <dd className="tabular-nums text-black dark:text-white">
                  {cash(summary.taxAmount)}
                </dd>
              </div>
            )}
            <div className="mt-1.5 flex justify-between gap-4 border-t border-(--border) pt-3 text-base font-semibold">
              <dt className="text-black dark:text-white">Total</dt>
              <dd className="tabular-nums text-black dark:text-white">
                {cash(summary.total)}
              </dd>
            </div>
          </dl>

          {invoice.notes && (
            <div className="mt-9 max-w-[52ch]">
              <p className="text-[0.8125rem] text-(--muted)">Notes</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-black dark:text-white">
                {invoice.notes}
              </p>
            </div>
          )}
        </article>

        {/* Summary */}
        <aside className={cn(SURFACE, "p-5 sm:p-6")}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[0.8125rem] text-(--muted)">Total</p>
              <p className="text-[1.75rem] font-semibold leading-tight tracking-[-0.02em] tabular-nums text-black dark:text-white">
                {cash(summary.total)}
              </p>
            </div>
            <StatusMenu
              status={invoice.status}
              shown={status}
              onChange={handleStatusChange}
            />
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-1">
            <Detail label="Issued">{formatDate(invoice.date)}</Detail>
            <Detail label="Due">
              {formatDate(invoice.dueDate)}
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
            <Detail label="Currency">{invoice.currency}</Detail>
            <Detail label="Items">
              {plural(invoice.items.length, "line")}
            </Detail>
          </dl>
          {session &&
            (invoice.status === "draft" || invoice.status === "sent") && (
              <Reminders
                invoice={invoice}
                onChange={handleRemindersChange}
                className="mt-6"
              />
            )}
        </aside>
      </div>

      {/* Guests are asked to make an account before sending */}
      <Dialog
        open={emailDialogOpen && !session}
        onOpenChange={setEmailDialogOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create an account to send this</DialogTitle>
            <DialogDescription>
              Emailing invoices needs a free account. You can still download the
              PDF and send it yourself.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" asChild>
              <Link href="/sign-in">Sign in</Link>
            </Button>
            <Button asChild>
              <Link href="/sign-up">Create account</Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Send Email Dialog */}
      <Dialog
        open={emailDialogOpen && !!session}
        onOpenChange={setEmailDialogOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send invoice by email</DialogTitle>
            <DialogDescription>
              {invoice.invoiceNumber} goes out with the PDF attached.
            </DialogDescription>
          </DialogHeader>

          <div className="-mx-1 flex flex-col gap-3">
            <Input
              label="To"
              type="email"
              value={emailForm.recipientEmail}
              onChange={(e) =>
                setEmailForm((prev) => ({
                  ...prev,
                  recipientEmail: e.target.value,
                }))
              }
              placeholder="client@example.com"
            />
            <Input
              label="Subject"
              type="text"
              value={emailForm.subject}
              onChange={(e) =>
                setEmailForm((prev) => ({ ...prev, subject: e.target.value }))
              }
            />
            <Textarea
              label="Message"
              value={emailForm.message}
              onChange={(e) =>
                setEmailForm((prev) => ({ ...prev, message: e.target.value }))
              }
              rows={5}
            />

            {emailResult?.error && (
              <p role="alert" className="px-1 text-sm text-destructive">
                {emailResult.error}
              </p>
            )}
            {emailResult?.success && (
              <p
                role="status"
                className="mx-1 flex items-center gap-2 rounded-xl bg-(--fill) px-3 py-2.5 text-sm text-black dark:text-white"
              >
                <CheckCircle2
                  className="size-4 text-green-600 dark:text-green-400"
                  aria-hidden="true"
                />
                Sent to {emailForm.recipientEmail}
              </p>
            )}
          </div>

          <DialogFooter>
            {emailResult?.success ? (
              <Button onClick={() => setEmailDialogOpen(false)}>Done</Button>
            ) : (
              <>
                <Button
                  variant="ghost"
                  onClick={() => setEmailDialogOpen(false)}
                  disabled={isSendingEmail}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSendEmail}
                  disabled={isSendingEmail || !emailForm.recipientEmail}
                >
                  {isSendingEmail ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <Mail data-icon="inline-start" aria-hidden="true" />
                  )}
                  {isSendingEmail ? "Sending" : "Send"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialogUI />
    </Page>
  );
}
