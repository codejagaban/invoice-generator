/**
 * Edit Invoice Page
 * Route: /invoices/[id]/edit
 */

"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { FileX2 } from "@/app/components/shared/icons";
import { Button } from "@/app/components/ui/button";
import { Skeleton } from "@/app/components/ui/skeleton";
import EmptyState from "@/app/components/shared/EmptyState";
import { Page, PageHeader, SURFACE } from "@/app/components/shared/Page";
import InvoiceForm from "@/app/components/InvoiceForm";
import type { Invoice } from "@/app/lib/types";
import { getInvoiceById, updateInvoice } from "@/app/lib/storage";
import { useDbReady } from "@/app/components/DbScopeProvider";

export default function EditInvoicePage() {
  const dbReady = useDbReady();
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!dbReady) return;
    (async () => {
      const inv = await getInvoiceById(id);
      if (!inv) {
        setError("Invoice not found");
      }
      setInvoice(inv);
      setIsLoading(false);
    })();
  }, [id, dbReady]);

  const handleSubmit = async (updatedInvoice: Invoice) => {
    try {
      setError(null);
      await updateInvoice(id, updatedInvoice);
      router.push(`/invoices/${id}`);
    } catch (err) {
      console.error("[EditInvoice]", err);
      setError("Could not save the invoice. Try again.");
    }
  };

  if (isLoading) {
    return (
      <Page size="medium">
        <div className="mb-5 flex items-center gap-3" aria-hidden="true">
          <Skeleton className="size-9 rounded-full" />
          <Skeleton className="h-6 w-48" />
        </div>
        <div className="flex flex-col gap-4" aria-hidden="true">
          <Skeleton className="h-[220px] rounded-[22px]" />
          <Skeleton className="h-[320px] rounded-[22px]" />
        </div>
      </Page>
    );
  }

  if (!invoice) {
    return (
      <Page size="medium">
        <PageHeader title="Edit invoice" back="/invoices" />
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

  return (
    <Page size="medium">
      <PageHeader
        title={`Edit ${invoice.invoiceNumber}`}
        description={invoice.customer.name || undefined}
        back={`/invoices/${id}`}
      />
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <InvoiceForm initialData={invoice} onSubmit={handleSubmit} />
    </Page>
  );
}
