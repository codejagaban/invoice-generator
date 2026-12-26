/**
 * Invoices Page
 * Route: /invoices
 */

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { MotionConfig, motion, AnimatePresence } from "motion/react";
import {
  Plus,
  Search,
  FileDown,
  Trash2,
  CheckCircle2,
  Send,
  X,
  ChevronLeft,
  ChevronRight,
  FileText,
} from "@/app/components/shared/icons";
import { useConfirm } from "@/app/components/shared/ConfirmDialog";
import { Button } from "@/app/components/ui/button";
import { Checkbox } from "@/app/components/ui/checkbox";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/app/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
} from "@/app/components/ui/select";
import type { Invoice } from "@/app/lib/types";
import {
  getInvoices,
  getSettings,
  updateInvoice,
  deleteInvoice,
  getDefaultCompanyDetails,
  getDefaultAccountDetails,
} from "@/app/lib/storage";
import { toast } from "sonner";
import { downloadInvoicePDF, downloadInvoicesZip } from "@/app/lib/pdf";
import { prefetchRates, convertWithRates } from "@/app/lib/currency";
import { formatDate } from "@/app/lib/invoice";
import {
  dueHint,
  invoiceTotal as getInvoiceTotal,
  money,
  plural,
  rowStatus,
  type RowStatus,
} from "@/app/lib/invoice-display";
import { useDbReady } from "@/app/components/DbScopeProvider";
import { ListSkeleton } from "@/app/components/shared/Skeleton";
import EmptyState from "@/app/components/shared/EmptyState";
import CustomerTile from "@/app/components/shared/CustomerTile";
import StatusMenu from "@/app/components/shared/StatusMenu";
import DateFilterButton, {
  ANY_TIME,
  dateFilterBounds,
  matchesDateFilter,
  type DateFilter,
} from "@/app/components/shared/DateFilter";
import { STATUS } from "@/app/components/shared/StatusBadge";
import InvoiceQuickView from "@/app/components/shared/InvoiceQuickView";
import {
  Page,
  PageHeader,
  SOFT_SHADOW,
  SURFACE,
} from "@/app/components/shared/Page";
import { cn } from "@/app/lib/utils";

type StatusFilter = "all" | RowStatus;

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Sent" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
  { value: "cancelled", label: "Cancelled" },
];

/** Opens the quick view on a plain click; modified clicks keep the link. */
function isPlainClick(e: React.MouseEvent): boolean {
  return !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);
}

export default function InvoicesDashboardPage() {
  const [confirm, ConfirmDialogUI] = useConfirm();
  const dbReady = useDbReady();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [dateFilter, setDateFilter] = useState<DateFilter>(ANY_TIME);
  const [sortBy, setSortBy] = useState<"date" | "amount" | "name">("date");
  const [defaultCurrency, setDefaultCurrency] = useState("GBP");
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const { status: sessionStatus } = useSession();
  const [currentPage, setCurrentPage] = useState(1);
  const perPage = 15;
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkActionInProgress, setBulkActionInProgress] = useState(false);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleStatusChange = async (
    invoiceId: string,
    newStatus: Invoice["status"],
  ) => {
    setUpdatingStatusId(invoiceId);
    const updated = await updateInvoice(invoiceId, { status: newStatus });
    if (updated) {
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === invoiceId ? updated : inv)),
      );
    }
    setUpdatingStatusId(null);
  };

  useEffect(() => {
    if (!dbReady) return;
    (async () => {
      const [data, settings] = await Promise.all([
        getInvoices(),
        getSettings(),
      ]);
      setInvoices(data);
      setDefaultCurrency(settings.defaultCurrency);
      setIsLoading(false);
    })();
  }, [dbReady]);
  const filteredInvoices = useMemo(() => {
    let filtered = invoices;

    // Filter by status
    if (statusFilter !== "all") {
      filtered = filtered.filter((inv) => rowStatus(inv) === statusFilter);
    }

    // Filter by issue date
    const bounds = dateFilterBounds(dateFilter);
    if (bounds) {
      filtered = filtered.filter((inv) => matchesDateFilter(inv.date, bounds));
    }

    // Filter by search term
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (inv) =>
          inv.invoiceNumber.toLowerCase().includes(term) ||
          inv.customer.name.toLowerCase().includes(term) ||
          inv.customer.email.toLowerCase().includes(term),
      );
    }

    // Sort
    const sorted = [...filtered];
    if (sortBy === "date") {
      sorted.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
      );
    } else if (sortBy === "amount") {
      sorted.sort((a, b) => getInvoiceTotal(b) - getInvoiceTotal(a));
    } else if (sortBy === "name") {
      sorted.sort((a, b) => a.customer.name.localeCompare(b.customer.name));
    }

    return sorted;
  }, [invoices, searchTerm, statusFilter, dateFilter, sortBy]);

  const [rates, setRates] = useState<Map<string, number>>(new Map());

  useEffect(() => {
    if (invoices.length === 0) return;
    (async () => {
      const currencies = [...new Set(invoices.map((inv) => inv.currency))];
      const r = await prefetchRates(currencies, defaultCurrency);
      setRates(r);
    })();
  }, [invoices, defaultCurrency]);

  const totalAmount = useMemo(() => {
    if (rates.size === 0) return 0;
    return filteredInvoices.reduce((sum, inv) => {
      return sum + convertWithRates(getInvoiceTotal(inv), inv.currency, rates);
    }, 0);
  }, [filteredInvoices, rates]);

  // Reset page when filters change
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- every filter goes back to page 1
    setCurrentPage(1);
  }, [searchTerm, statusFilter, dateFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredInvoices.length / perPage));
  const paginatedInvoices = filteredInvoices.slice(
    (currentPage - 1) * perPage,
    currentPage * perPage,
  );

  const selectedInvoices = filteredInvoices.filter((inv) =>
    selectedIds.has(inv.id),
  );

  const toggleSelectAll = () => {
    const pageIds = paginatedInvoices.map((inv) => inv.id);
    const allSelected = pageIds.every((id) => selectedIds.has(id));
    if (allSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        pageIds.forEach((id) => next.delete(id));
        return next;
      });
    } else {
      setSelectedIds((prev) => new Set([...prev, ...pageIds]));
    }
  };

  const handleBulkDownload = async () => {
    setBulkActionInProgress(true);
    try {
      const [company, account] = await Promise.all([
        getDefaultCompanyDetails(),
        getDefaultAccountDetails(),
      ]);
      const companyFor = (inv: Invoice) => inv.company || company || undefined;
      // One invoice downloads as a PDF; more than one comes as a single zip
      if (selectedInvoices.length === 1) {
        const [inv] = selectedInvoices;
        await downloadInvoicePDF(inv, companyFor(inv), account || undefined);
      } else {
        await downloadInvoicesZip(
          selectedInvoices,
          companyFor,
          account || undefined,
        );
        toast.success(
          `${selectedInvoices.length} invoices downloaded as a zip`,
        );
      }
    } catch (error) {
      console.error("Failed to download invoices:", error);
      toast.error("Could not make the download. Try again.");
    } finally {
      setBulkActionInProgress(false);
    }
  };

  const handleBulkStatusChange = async (status: Invoice["status"]) => {
    setBulkActionInProgress(true);
    try {
      const updates = await Promise.all(
        selectedInvoices.map((inv) => updateInvoice(inv.id, { status })),
      );
      setInvoices((prev) =>
        prev.map((inv) => {
          const updated = updates.find((u) => u?.id === inv.id);
          return updated || inv;
        }),
      );
      setSelectedIds(new Set());
    } finally {
      setBulkActionInProgress(false);
    }
  };

  const handleBulkDelete = async () => {
    const ok = await confirm({
      description: `Delete ${selectedInvoices.length} invoice${selectedInvoices.length !== 1 ? "s" : ""}? This cannot be undone.`,
      variant: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    setBulkActionInProgress(true);
    try {
      await Promise.all(selectedInvoices.map((inv) => deleteInvoice(inv.id)));
      setInvoices((prev) => prev.filter((inv) => !selectedIds.has(inv.id)));
      setSelectedIds(new Set());
    } finally {
      setBulkActionInProgress(false);
    }
  };

  const openInvoice = invoices.find((inv) => inv.id === openId) ?? null;
  const pageIds = paginatedInvoices.map((inv) => inv.id);
  const selectedOnPage = pageIds.filter((id) => selectedIds.has(id)).length;
  const hasFilters =
    !!searchTerm || statusFilter !== "all" || dateFilter.kind !== "all";
  const firstShown = (currentPage - 1) * perPage + 1;
  const lastShown = Math.min(currentPage * perPage, filteredInvoices.length);

  return (
    <Page>
      <PageHeader
        title="Invoices"
        description={
          isLoading
            ? "Loading"
            : `${plural(filteredInvoices.length, "invoice")}${
                rates.size > 0 && filteredInvoices.length > 0
                  ? `, ${money(totalAmount, defaultCurrency)} in total`
                  : ""
              }`
        }
      >
        {sessionStatus === "unauthenticated" && (
          <Button asChild>
            <Link href="/invoices/create">
              <Plus data-icon="inline-start" aria-hidden="true" />
              New invoice
            </Link>
          </Button>
        )}
      </PageHeader>

      {isLoading ? (
        <ListSkeleton rows={8} />
      ) : invoices.length === 0 ? (
        <div className={SURFACE}>
          <EmptyState
            icon={FileText}
            title="No invoices yet"
            description="Create your first invoice and it will show up here."
          >
            <Button asChild>
              <Link href="/invoices/create">
                <Plus data-icon="inline-start" aria-hidden="true" />
                New invoice
              </Link>
            </Button>
          </EmptyState>
        </div>
      ) : (
        <>
          <section className={cn(SURFACE, "overflow-clip")}>
            <div className="flex flex-wrap items-center gap-2 px-4 pt-4 sm:px-6 sm:pt-5">
              <InputGroup className="h-[38px] min-w-[260px] max-w-[400px] flex-1 rounded-full max-sm:max-w-none">
                <InputGroupAddon>
                  <Search aria-hidden="true" />
                </InputGroupAddon>
                <InputGroupInput
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search number, customer or email"
                  aria-label="Search invoices"
                />
              </InputGroup>
              <DateFilterButton
                value={dateFilter}
                onChange={setDateFilter}
                className={cn("sm:ml-auto", SOFT_SHADOW)}
              />
              <Select
                value={statusFilter}
                onValueChange={(value) =>
                  setStatusFilter(value as StatusFilter)
                }
              >
                <SelectTrigger
                  aria-label="Filter by status"
                  className={cn("h-[38px]! w-auto rounded-full", SOFT_SHADOW)}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectGroup>
                    {FILTERS.map((filter) => (
                      <SelectItem key={filter.value} value={filter.value}>
                        <span className="flex items-center gap-2">
                          {filter.value !== "all" && (
                            <span
                              className={cn(
                                "size-1.5 rounded-full",
                                STATUS[filter.value].dot,
                              )}
                              aria-hidden="true"
                            />
                          )}
                          {filter.label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <Select
                value={sortBy}
                onValueChange={(value) =>
                  setSortBy(value as "date" | "amount" | "name")
                }
              >
                <SelectTrigger
                  aria-label="Sort by"
                  className={cn("h-[38px]! w-auto rounded-full", SOFT_SHADOW)}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectGroup>
                    <SelectItem value="date">Newest first</SelectItem>
                    <SelectItem value="amount">Highest amount</SelectItem>
                    <SelectItem value="name">Customer A to Z</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <table className="mt-3 w-full table-fixed border-collapse text-sm">
              <thead>
                <tr className="border-b border-(--border) text-left text-[0.8125rem] text-(--muted)">
                  <th className="w-10 py-2.5 pl-4 max-sm:hidden sm:w-12 sm:pl-6">
                    <Checkbox
                      checked={
                        selectedOnPage === 0
                          ? false
                          : selectedOnPage === pageIds.length
                            ? true
                            : "indeterminate"
                      }
                      onCheckedChange={toggleSelectAll}
                      aria-label="Select all invoices on this page"
                    />
                  </th>
                  <th className="px-3 py-2.5 font-normal max-sm:pl-4 md:w-[30%]">
                    Customer
                  </th>
                  <th className="px-3 py-2.5 font-normal max-md:hidden md:w-[16%]">
                    Issued
                  </th>
                  <th className="px-3 py-2.5 font-normal max-md:hidden md:w-[20%]">
                    Due
                  </th>
                  <th className="w-[112px] px-3 py-2.5 font-normal md:w-[15%]">
                    Status
                  </th>
                  <th className="py-2.5 pl-3 pr-4 text-right font-normal max-md:w-[92px] sm:pr-6">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedInvoices.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="border-b border-(--border) px-4 py-12 text-center text-(--muted)"
                    >
                      No invoices match.{" "}
                      {hasFilters && (
                        <button
                          type="button"
                          className="font-medium text-black underline-offset-4 hover:underline dark:text-white"
                          onClick={() => {
                            setSearchTerm("");
                            setStatusFilter("all");
                            setDateFilter(ANY_TIME);
                          }}
                        >
                          Clear filters
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  paginatedInvoices.map((invoice) => {
                    const status = rowStatus(invoice);
                    const hint = dueHint(invoice, status);
                    const isSelected = selectedIds.has(invoice.id);
                    const name = invoice.customer.name.trim() || "No name";

                    return (
                      <tr
                        key={invoice.id}
                        className={cn(
                          "relative border-b border-(--border) transition-colors duration-150 hover:bg-(--fill)",
                          (isSelected || openId === invoice.id) &&
                            "bg-(--fill)",
                        )}
                      >
                        <td className="py-3 pl-4 max-sm:hidden sm:pl-6">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleSelect(invoice.id)}
                            aria-label={`Select invoice ${invoice.invoiceNumber}`}
                            className="z-10"
                          />
                        </td>
                        <td className="px-3 py-3 max-sm:pl-4">
                          <Link
                            href={`/invoices/${invoice.id}`}
                            onClick={(e) => {
                              if (!isPlainClick(e)) return;
                              e.preventDefault();
                              setOpenId(invoice.id);
                            }}
                            // Stretched over the row, so anywhere on it opens the quick view
                            className="flex min-w-0 items-center gap-3 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-blue-600"
                          >
                            <CustomerTile
                              name={name}
                              className="max-sm:hidden"
                            />
                            <span className="min-w-0">
                              <span className="block truncate font-medium text-black dark:text-white">
                                {name}
                              </span>
                              <span className="block font-mono text-[0.8125rem] text-(--muted)">
                                {invoice.invoiceNumber}
                              </span>
                            </span>
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-(--muted) max-md:hidden">
                          {formatDate(invoice.date)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 max-md:hidden">
                          <span className="block text-black dark:text-white">
                            {formatDate(invoice.dueDate)}
                          </span>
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
                        </td>
                        <td className="px-3 py-3">
                          <span className="relative z-10 inline-flex">
                            <StatusMenu
                              status={invoice.status}
                              shown={status}
                              onChange={(next) =>
                                handleStatusChange(invoice.id, next)
                              }
                              disabled={updatingStatusId === invoice.id}
                            />
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-3 pl-3 pr-4 text-right text-[0.9375rem] font-medium text-black tabular-nums sm:pr-6 dark:text-white">
                          {money(
                            getInvoiceTotal(invoice),
                            invoice.currency,
                            true,
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm text-(--muted) sm:px-6">
              <span className="tabular-nums">
                {filteredInvoices.length === 0
                  ? "Nothing to show"
                  : `${firstShown} to ${lastShown} of ${filteredInvoices.length}`}
              </span>
              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <span className="tabular-nums max-sm:hidden">
                    Page {currentPage} of {totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    className={SOFT_SHADOW}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    aria-label="Previous page"
                  >
                    <ChevronLeft aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    className={SOFT_SHADOW}
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    disabled={currentPage === totalPages}
                    aria-label="Next page"
                  >
                    <ChevronRight aria-hidden="true" />
                  </Button>
                </div>
              )}
            </div>
          </section>

          {/* Bulk actions: stays at the bottom of the window while rows are selected */}
          <MotionConfig reducedMotion="user">
            <AnimatePresence>
              {selectedIds.size > 0 && (
                <motion.div
                  role="toolbar"
                  aria-label="Actions for the selected invoices"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 12 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                  className="sticky bottom-5 z-20 mx-auto mt-4 flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-black py-1.5 pl-4 pr-1.5 text-sm text-white shadow-[0_6px_20px_-6px_rgba(0,0,0,0.45)] dark:bg-white dark:text-black"
                >
                  <span className="mr-2 whitespace-nowrap font-medium tabular-nums">
                    {selectedIds.size} selected
                  </span>
                  {(
                    [
                      {
                        label:
                          selectedIds.size > 1
                            ? "Download zip"
                            : "Download PDF",
                        icon: FileDown,
                        onClick: handleBulkDownload,
                      },
                      {
                        label: "Mark paid",
                        icon: CheckCircle2,
                        onClick: () => handleBulkStatusChange("paid"),
                      },
                      {
                        label: "Mark sent",
                        icon: Send,
                        onClick: () => handleBulkStatusChange("sent"),
                      },
                      {
                        label: "Delete",
                        icon: Trash2,
                        onClick: handleBulkDelete,
                      },
                    ] as const
                  ).map((action) => (
                    <button
                      key={action.label}
                      type="button"
                      onClick={action.onClick}
                      disabled={bulkActionInProgress}
                      className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 font-medium transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-500 disabled:opacity-50 dark:hover:bg-black/10"
                    >
                      <action.icon className="size-4" aria-hidden="true" />
                      {action.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set())}
                    aria-label="Clear selection"
                    className="ml-1 grid size-8 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-500 dark:hover:bg-black/10"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </MotionConfig>
        </>
      )}

      <InvoiceQuickView
        invoice={openInvoice}
        onClose={() => setOpenId(null)}
        onChanged={(updated) =>
          setInvoices((prev) =>
            prev.map((inv) => (inv.id === updated.id ? updated : inv)),
          )
        }
        onDeleted={(id) => {
          setInvoices((prev) => prev.filter((inv) => inv.id !== id));
          setSelectedIds((prev) => {
            const next = new Set(prev);
            next.delete(id);
            return next;
          });
        }}
      />
      <ConfirmDialogUI />
    </Page>
  );
}
