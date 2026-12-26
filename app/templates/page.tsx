/**
 * Invoice Templates Page
 * Route: /templates
 */

"use client";

import IconTile from "@/app/components/shared/IconTile";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDbReady } from "@/app/components/DbScopeProvider";
import Link from "next/link";
import {
  BookTemplate,
  LayoutTemplate,
  Pencil,
  Plus,
  Trash2,
  X,
} from "@/app/components/shared/icons";
import { toast } from "sonner";
import { useConfirm } from "@/app/components/shared/ConfirmDialog";
import { Button } from "@/app/components/ui/button";
import { Input as PlainInput } from "@/app/components/ui/input";
import { InputWithRef as Input } from "@/app/components/shared/Input";
import SelectField from "@/app/components/shared/SelectField";
import SidePanel from "@/app/components/shared/SidePanel";
import { Page, PageHeader, SURFACE } from "@/app/components/shared/Page";
import type {
  InvoiceTemplate,
  InvoiceItem,
  AccountDetails,
} from "@/app/lib/types";
import {
  getTemplates,
  deleteTemplate,
  updateTemplate,
  getAccountDetails,
} from "@/app/lib/storage";
import { money, plural } from "@/app/lib/invoice-display";
import { CardGridSkeleton } from "@/app/components/shared/Skeleton";
import EmptyState from "@/app/components/shared/EmptyState";
import { cn } from "@/app/lib/utils";

const CURRENCIES = [
  { code: "USD", label: "US Dollar" },
  { code: "EUR", label: "Euro" },
  { code: "GBP", label: "British Pound" },
  { code: "CAD", label: "Canadian Dollar" },
  { code: "AUD", label: "Australian Dollar" },
  { code: "JPY", label: "Japanese Yen" },
  { code: "CHF", label: "Swiss Franc" },
  { code: "CNY", label: "Chinese Yuan" },
  { code: "INR", label: "Indian Rupee" },
  { code: "MXN", label: "Mexican Peso" },
  { code: "NGN", label: "Nigerian Naira" },
];

function templateTotal(template: InvoiceTemplate): number {
  return template.items.reduce(
    (sum, item) => sum + (item.quantity || 0) * (item.rate || 0),
    0,
  );
}

function FormSection({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3 px-1">
        <h3 className="text-sm font-semibold text-black dark:text-white">
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function TemplatesPage() {
  const [confirm, ConfirmDialogUI] = useConfirm();
  const dbReady = useDbReady();
  const router = useRouter();
  const [templates, setTemplates] = useState<InvoiceTemplate[]>([]);
  const [accounts, setAccounts] = useState<AccountDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!dbReady) return;
    (async () => {
      const [data, accs] = await Promise.all([
        getTemplates(),
        getAccountDetails(),
      ]);
      setTemplates(data);
      setAccounts(accs);
      setIsLoading(false);
    })();
  }, [dbReady]);

  const handleDelete = async (id: string) => {
    const template = templates.find((t) => t.id === id);
    const ok = await confirm({
      title: "Delete template",
      description: `Delete ${template?.name || "this template"}? Invoices made from it stay as they are.`,
      variant: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    await deleteTemplate(id);
    setTemplates(templates.filter((t) => t.id !== id));
  };

  const [editingTemplate, setEditingTemplate] =
    useState<InvoiceTemplate | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    description: "",
    customerName: "",
    customerEmail: "",
    customerAddress: "",
    customerCity: "",
    customerState: "",
    customerZipCode: "",
    customerCountry: "",
    companyName: "",
    companyEmail: "",
    companyPhone: "",
    companyAddress: "",
    companyCity: "",
    companyState: "",
    companyZipCode: "",
    companyCountry: "",
    companyLogo: "",
    companyTaxId: "",
    accountId: "",
    notes: "",
    taxRate: 0,
    currency: "GBP",
    items: [] as Partial<InvoiceItem>[],
  });
  const [isSaving, setIsSaving] = useState(false);

  const openEdit = (template: InvoiceTemplate) => {
    setEditForm({
      name: template.name,
      description: template.description || "",
      customerName: template.customer.name || "",
      customerEmail: template.customer.email || "",
      customerAddress: template.customer.address || "",
      customerCity: template.customer.city || "",
      customerState: template.customer.state || "",
      customerZipCode: template.customer.zipCode || "",
      customerCountry: template.customer.country || "",
      companyName: template.company?.name || "",
      companyEmail: template.company?.email || "",
      companyPhone: template.company?.phone || "",
      companyAddress: template.company?.address || "",
      companyCity: template.company?.city || "",
      companyState: template.company?.state || "",
      companyZipCode: template.company?.zipCode || "",
      companyCountry: template.company?.country || "",
      companyLogo: template.company?.logo || "",
      companyTaxId: template.company?.taxId || "",
      accountId: template.accountId || "",
      notes: template.notes || "",
      taxRate: template.taxRate || 0,
      currency: template.currency,
      items:
        template.items.length > 0
          ? template.items
          : [{ description: "", quantity: 1, rate: 0 }],
    });
    setEditingTemplate(template);
  };

  const handleSaveEdit = async () => {
    if (!editingTemplate) return;
    if (!editForm.name.trim()) {
      toast.error("Template name is required");
      return;
    }
    setIsSaving(true);
    try {
      const updates: Partial<InvoiceTemplate> = {
        name: editForm.name,
        description: editForm.description || undefined,
        customer: {
          name: editForm.customerName,
          email: editForm.customerEmail,
          address: editForm.customerAddress,
          city: editForm.customerCity,
          state: editForm.customerState,
          zipCode: editForm.customerZipCode,
          country: editForm.customerCountry,
        },
        company: editForm.companyName
          ? {
              name: editForm.companyName,
              email: editForm.companyEmail,
              phone: editForm.companyPhone || undefined,
              address: editForm.companyAddress,
              city: editForm.companyCity,
              state: editForm.companyState,
              zipCode: editForm.companyZipCode,
              country: editForm.companyCountry,
              logo: editForm.companyLogo || undefined,
              taxId: editForm.companyTaxId || undefined,
            }
          : undefined,
        accountId:
          editForm.accountId && editForm.accountId !== "none"
            ? editForm.accountId
            : undefined,
        items: editForm.items,
        notes: editForm.notes || undefined,
        taxRate: editForm.taxRate,
        currency: editForm.currency,
      };
      const updated = await updateTemplate(editingTemplate.id, updates);
      if (updated) {
        setTemplates((prev) =>
          prev.map((t) => (t.id === updated.id ? updated : t)),
        );
        toast.success("Template updated");
      }
      setEditingTemplate(null);
    } catch {
      toast.error("Failed to update template");
    } finally {
      setIsSaving(false);
    }
  };

  const addEditItem = () => {
    setEditForm((prev) => ({
      ...prev,
      items: [...prev.items, { description: "", quantity: 1, rate: 0 }],
    }));
  };

  const removeEditItem = (index: number) => {
    setEditForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  };

  const updateEditItem = (
    index: number,
    field: string,
    value: string | number,
  ) => {
    setEditForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) =>
        i === index ? { ...item, [field]: value } : item,
      ),
    }));
  };

  const handleUseTemplate = (template: InvoiceTemplate) => {
    // Store template in session for the create form to pick up
    sessionStorage.setItem("selectedTemplate", JSON.stringify(template));
    // Redirect to create invoice page
    router.push("/invoices/create");
  };

  const field =
    (key: keyof typeof editForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setEditForm((prev) => ({ ...prev, [key]: e.target.value }));

  return (
    <Page>
      <PageHeader
        title="Templates"
        description={
          isLoading
            ? "Loading"
            : "Saved invoices you can reuse. Save one from any invoice you are creating."
        }
      />

      {isLoading ? (
        <CardGridSkeleton />
      ) : templates.length === 0 ? (
        <div className={SURFACE}>
          <EmptyState
            icon={BookTemplate}
            tone="pink"
            title="No templates yet"
            description="While creating an invoice, choose Save as template to reuse it later."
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
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((template) => (
            <li
              key={template.id}
              className={cn(SURFACE, "flex flex-col p-5 sm:p-6")}
            >
              <div className="flex items-center gap-3">
                <IconTile icon={LayoutTemplate} tone="pink" />
                <h2 className="min-w-0 truncate text-base font-medium text-black dark:text-white">
                  {template.name}
                </h2>
              </div>
              {/* Two lines are always held, so the cards stay level */}
              <p className="mt-3 line-clamp-2 min-h-10 text-sm text-(--muted)">
                {template.description || "No description"}
              </p>
              <dl className="mt-4 flex flex-col gap-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-(--muted)">Customer</dt>
                  <dd className="truncate text-black dark:text-white">
                    {template.customer.name || "Not set"}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-(--muted)">
                    {plural(template.items.length, "item")}
                  </dt>
                  <dd className="tabular-nums text-black dark:text-white">
                    {money(templateTotal(template), template.currency, true)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-(--muted)">Used</dt>
                  <dd className="tabular-nums text-black dark:text-white">
                    {plural(template.usageCount, "time")}
                  </dd>
                </div>
              </dl>
              <div className="mt-auto flex items-center gap-1 pt-5">
                <Button
                  className="mr-1 flex-1"
                  onClick={() => handleUseTemplate(template)}
                >
                  Use template
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-(--muted)"
                  onClick={() => openEdit(template)}
                  aria-label={`Edit ${template.name}`}
                  title="Edit"
                >
                  <Pencil aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-(--muted) hover:text-destructive"
                  onClick={() => handleDelete(template.id)}
                  aria-label={`Delete ${template.name}`}
                  title="Delete"
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <SidePanel
        open={!!editingTemplate}
        onOpenChange={(open) => {
          if (!open) setEditingTemplate(null);
        }}
        size="lg"
        title="Edit template"
        description="Changes apply to invoices you make from this template from now on."
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setEditingTemplate(null)}
            >
              Cancel
            </Button>
            <Button onClick={handleSaveEdit} disabled={isSaving}>
              {isSaving ? "Saving" : "Save changes"}
            </Button>
          </>
        }
      >
        <div className="-m-1 flex flex-col gap-7">
          <FormSection title="Template">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Name"
                value={editForm.name}
                onChange={field("name")}
                required
              />
              <Input
                label="Description"
                value={editForm.description}
                onChange={field("description")}
              />
            </div>
          </FormSection>

          <FormSection title="Customer">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Name"
                value={editForm.customerName}
                onChange={field("customerName")}
              />
              <Input
                label="Email"
                type="email"
                value={editForm.customerEmail}
                onChange={field("customerEmail")}
              />
              <Input
                label="Address"
                value={editForm.customerAddress}
                onChange={field("customerAddress")}
              />
              <Input
                label="City"
                value={editForm.customerCity}
                onChange={field("customerCity")}
              />
              <Input
                label="State or region"
                value={editForm.customerState}
                onChange={field("customerState")}
              />
              <Input
                label="Postcode"
                value={editForm.customerZipCode}
                onChange={field("customerZipCode")}
              />
              <Input
                label="Country"
                value={editForm.customerCountry}
                onChange={field("customerCountry")}
              />
            </div>
          </FormSection>

          <FormSection
            title="Line items"
            action={
              <Button size="sm" variant="outline" onClick={addEditItem}>
                <Plus data-icon="inline-start" aria-hidden="true" />
                Add item
              </Button>
            }
          >
            <div className="flex flex-col gap-2 px-1">
              <div className="grid grid-cols-[1fr_72px_96px_36px] gap-2 text-[0.8125rem] text-(--muted)">
                <span>Description</span>
                <span>Qty</span>
                <span>Rate</span>
                <span />
              </div>
              {editForm.items.map((item, i) => (
                <div
                  key={i}
                  className="grid grid-cols-[1fr_72px_96px_36px] items-center gap-2"
                >
                  <PlainInput
                    aria-label={`Item ${i + 1} description`}
                    value={item.description || ""}
                    onChange={(e) =>
                      updateEditItem(i, "description", e.target.value)
                    }
                  />
                  <PlainInput
                    type="number"
                    inputMode="decimal"
                    aria-label={`Item ${i + 1} quantity`}
                    value={item.quantity ?? ""}
                    onChange={(e) =>
                      updateEditItem(i, "quantity", Number(e.target.value))
                    }
                  />
                  <PlainInput
                    type="number"
                    inputMode="decimal"
                    aria-label={`Item ${i + 1} rate`}
                    value={item.rate ?? ""}
                    onChange={(e) =>
                      updateEditItem(i, "rate", Number(e.target.value))
                    }
                  />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-(--muted) hover:text-destructive"
                    onClick={() => removeEditItem(i)}
                    disabled={editForm.items.length <= 1}
                    aria-label={`Remove item ${i + 1}`}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </div>
              ))}
            </div>
          </FormSection>

          <FormSection title="Your company">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Name"
                value={editForm.companyName}
                onChange={field("companyName")}
              />
              <Input
                label="Email"
                type="email"
                value={editForm.companyEmail}
                onChange={field("companyEmail")}
              />
              <Input
                label="Phone"
                value={editForm.companyPhone}
                onChange={field("companyPhone")}
              />
              <Input
                label="Address"
                value={editForm.companyAddress}
                onChange={field("companyAddress")}
              />
              <Input
                label="City"
                value={editForm.companyCity}
                onChange={field("companyCity")}
              />
              <Input
                label="Country"
                value={editForm.companyCountry}
                onChange={field("companyCountry")}
              />
              <Input
                label="Tax ID"
                value={editForm.companyTaxId}
                onChange={field("companyTaxId")}
              />
            </div>
          </FormSection>

          <FormSection title="Payment">
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Currency"
                value={editForm.currency}
                onChange={(value) =>
                  setEditForm((prev) => ({ ...prev, currency: value }))
                }
                options={CURRENCIES.map((c) => ({
                  value: c.code,
                  label: `${c.label} (${c.code})`,
                }))}
              />
              <Input
                label="Tax rate (%)"
                type="number"
                inputMode="decimal"
                value={editForm.taxRate}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    taxRate: Number(e.target.value),
                  }))
                }
              />
              {accounts.length > 0 && (
                <SelectField
                  label="Bank account"
                  className="sm:col-span-2"
                  value={editForm.accountId || "none"}
                  onChange={(value) =>
                    setEditForm((prev) => ({ ...prev, accountId: value }))
                  }
                  options={[
                    { value: "none", label: "No bank account" },
                    ...accounts.map((acc) => ({
                      value: acc.id,
                      label: `${acc.bankName}, ${acc.accountNumber}${acc.isDefault ? " (default)" : ""}`,
                    })),
                  ]}
                />
              )}
              <div className="sm:col-span-2">
                <Input
                  label="Notes"
                  value={editForm.notes}
                  onChange={field("notes")}
                />
              </div>
            </div>
          </FormSection>
        </div>
      </SidePanel>
      <ConfirmDialogUI />
    </Page>
  );
}
