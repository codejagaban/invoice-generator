/**
 * Create Invoice Page
 * Route: /invoices/create
 */

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import dynamic from "next/dynamic";
import { Skeleton } from "@/app/components/ui/skeleton";
import { Page, PageHeader } from "@/app/components/shared/Page";
import type { Invoice } from "@/app/lib/types";
import { createInvoice, incrementTemplateUsage } from "@/app/lib/storage";

// The form fills in a fresh invoice number and today's date, which only the
// browser knows, so it is drawn there and not on the server.
const InvoiceForm = dynamic(() => import("@/app/components/InvoiceForm"), {
  ssr: false,
  loading: () => (
    <div
      className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]"
      aria-hidden="true"
    >
      <div className="flex flex-col gap-4">
        <Skeleton className="h-[214px] rounded-[22px]" />
        <Skeleton className="h-[176px] rounded-[22px]" />
        <Skeleton className="h-[176px] rounded-[22px]" />
      </div>
      <Skeleton className="h-[300px] rounded-[22px]" />
    </div>
  ),
});

export default function CreateInvoicePage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (invoice: Invoice) => {
    try {
      setError(null);
      await createInvoice(invoice);
      if (invoice.templateId) {
        await incrementTemplateUsage(invoice.templateId);
      }
      router.push(`/invoices/${invoice.id}`);
    } catch (err) {
      console.error("[CreateInvoice]", err);
      setError("Could not create the invoice. Try again.");
    }
  };

  return (
    <Page size="medium">
      <PageHeader
        title="New invoice"
        description={
          <>
            Start from scratch, or{" "}
            <Link
              href="/templates"
              className="font-medium text-black underline underline-offset-4 dark:text-white"
            >
              use a template
            </Link>
            .
          </>
        }
        back="/invoices"
      />
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <InvoiceForm onSubmit={handleSubmit} />
    </Page>
  );
}
