"use client";

/**
 * Account Details Page
 * Manage bank / payment account details shown on invoices
 */

import IconTile from "@/app/components/shared/IconTile";
import { useEffect, useState } from "react";
import { useDbReady } from "@/app/components/DbScopeProvider";
import { InputWithRef as Input } from "@/app/components/shared/Input";
import Textarea from "@/app/components/shared/Textarea";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import type { AccountDetails } from "@/app/lib/types";
import { Landmark, Pencil, Plus, Trash2 } from "@/app/components/shared/icons";
import {
  getAccountDetails,
  createAccount,
  updateAccount,
  deleteAccount,
  setDefaultAccount,
} from "@/app/lib/storage";
import { useConfirm } from "@/app/components/shared/ConfirmDialog";
import CheckField from "@/app/components/shared/CheckField";
import EmptyState from "@/app/components/shared/EmptyState";
import SidePanel from "@/app/components/shared/SidePanel";
import { CardGridSkeleton } from "@/app/components/shared/Skeleton";
import {
  Detail,
  Page,
  PageHeader,
  SURFACE,
} from "@/app/components/shared/Page";
import { cn } from "@/app/lib/utils";

const emptyForm = {
  accountHolderName: "",
  bankName: "",
  accountNumber: "",
  sortCode: "",
  routingNumber: "",
  iban: "",
  swiftBic: "",
  currency: "",
  paymentReference: "",
  notes: "",
  isDefault: false,
};

export default function AccountPage() {
  const [confirm, ConfirmDialogUI] = useConfirm();
  const dbReady = useDbReady();
  const [accounts, setAccounts] = useState<AccountDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formData, setFormData] = useState(emptyForm);

  useEffect(() => {
    if (!dbReady) return;
    (async () => {
      setAccounts(await getAccountDetails());
      setIsLoading(false);
    })();
  }, [dbReady]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value, type } = e.target as HTMLInputElement;
    setFormData((prev) => ({
      ...prev,
      [name]:
        type === "checkbox" ? (e.target as HTMLInputElement).checked : value,
    }));
    if (errors[name]) {
      setErrors((prev) => {
        const rest = { ...prev };
        delete rest[name];
        return rest;
      });
    }
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.accountHolderName.trim())
      newErrors.accountHolderName = "Account holder name is required";
    if (!formData.bankName.trim()) newErrors.bankName = "Bank name is required";
    if (!formData.accountNumber.trim())
      newErrors.accountNumber = "Account number is required";
    return newErrors;
  };

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    const newErrors = validate();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const now = new Date().toISOString();

    if (editingId) {
      const updated = await updateAccount(editingId, {
        ...formData,
        updatedAt: now,
      });
      if (updated) {
        setAccounts((prev) =>
          prev.map((a) => (a.id === editingId ? updated : a)),
        );
      }
    } else {
      const created = await createAccount({
        id: String(new Date(now).getTime()),
        ...formData,
        createdAt: now,
        updatedAt: now,
      });
      setAccounts((prev) => [...prev, created]);
    }

    handleCancel();
  };

  const handleEdit = (account: AccountDetails) => {
    setEditingId(account.id);
    setFormData({
      accountHolderName: account.accountHolderName,
      bankName: account.bankName,
      accountNumber: account.accountNumber,
      sortCode: account.sortCode ?? "",
      routingNumber: account.routingNumber ?? "",
      iban: account.iban ?? "",
      swiftBic: account.swiftBic ?? "",
      currency: account.currency ?? "",
      paymentReference: account.paymentReference ?? "",
      notes: account.notes ?? "",
      isDefault: account.isDefault,
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    const account = accounts.find((a) => a.id === id);
    if (
      !(await confirm({
        title: "Delete account",
        description: `Delete the ${account?.bankName || "bank"} account? Invoices that use it will show no payment details.`,
        variant: "danger",
        confirmLabel: "Delete",
      }))
    )
      return;
    await deleteAccount(id);
    setAccounts((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSetDefault = async (id: string) => {
    if (await setDefaultAccount(id)) {
      setAccounts((prev) =>
        prev.map((a) => ({ ...a, isDefault: a.id === id })),
      );
    }
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    setErrors({});
    setFormData(emptyForm);
  };

  const startAdding = () => {
    handleCancel();
    setShowForm(true);
  };

  return (
    <Page>
      <PageHeader
        title="Accounts"
        description={
          isLoading
            ? "Loading"
            : "Bank details shown on invoices so customers know where to pay."
        }
      >
        <Button onClick={startAdding}>
          <Plus data-icon="inline-start" aria-hidden="true" />
          Add account
        </Button>
      </PageHeader>

      {isLoading ? (
        <CardGridSkeleton cards={2} />
      ) : accounts.length === 0 ? (
        <div className={SURFACE}>
          <EmptyState
            icon={Landmark}
            tone="teal"
            title="No accounts yet"
            description="Add a bank account to put payment details on your invoices."
          >
            <Button onClick={startAdding}>
              <Plus data-icon="inline-start" aria-hidden="true" />
              Add account
            </Button>
          </EmptyState>
        </div>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {accounts.map((account) => (
            <li
              key={account.id}
              className={cn(SURFACE, "flex flex-col p-5 sm:p-6")}
            >
              <div className="flex items-center gap-3">
                <IconTile icon={Landmark} tone="teal" />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-base font-medium text-black dark:text-white">
                    {account.bankName}
                  </h2>
                  <p className="truncate text-sm text-(--muted)">
                    {account.accountHolderName}
                  </p>
                </div>
                {account.isDefault && (
                  <Badge variant="secondary">Default</Badge>
                )}
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 rounded-2xl bg-(--fill) p-4">
                <Detail label="Account number">
                  <span className="font-mono">{account.accountNumber}</span>
                </Detail>
                {account.sortCode && (
                  <Detail label="Sort code">
                    <span className="font-mono">{account.sortCode}</span>
                  </Detail>
                )}
                {account.routingNumber && (
                  <Detail label="Routing number">
                    <span className="font-mono">{account.routingNumber}</span>
                  </Detail>
                )}
                {account.swiftBic && (
                  <Detail label="SWIFT / BIC">
                    <span className="font-mono">{account.swiftBic}</span>
                  </Detail>
                )}
                {account.currency && (
                  <Detail label="Currency">{account.currency}</Detail>
                )}
                {account.iban && (
                  <Detail label="IBAN" className="col-span-2">
                    <span className="font-mono">{account.iban}</span>
                  </Detail>
                )}
                {account.paymentReference && (
                  <Detail label="Payment reference" className="col-span-2">
                    {account.paymentReference}
                  </Detail>
                )}
                {account.notes && (
                  <Detail label="Notes" className="col-span-2">
                    <span className="whitespace-pre-wrap">{account.notes}</span>
                  </Detail>
                )}
              </dl>

              <div className="mt-auto flex items-center gap-1 pt-4">
                {!account.isDefault && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleSetDefault(account.id)}
                  >
                    Make default
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="ml-auto text-(--muted)"
                  onClick={() => handleEdit(account)}
                  aria-label={`Edit the ${account.bankName} account`}
                  title="Edit"
                >
                  <Pencil aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-(--muted) hover:text-destructive"
                  onClick={() => handleDelete(account.id)}
                  aria-label={`Delete the ${account.bankName} account`}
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
        open={showForm}
        onOpenChange={(open) => {
          if (!open) handleCancel();
        }}
        title={editingId ? "Edit account" : "Add account"}
        description="Only the fields you fill in are shown on the invoice."
        footer={
          <>
            <Button type="button" variant="ghost" onClick={handleCancel}>
              Cancel
            </Button>
            <Button type="submit" form="account-form">
              {editingId ? "Save changes" : "Add account"}
            </Button>
          </>
        }
      >
        <form
          id="account-form"
          onSubmit={handleSubmit}
          noValidate
          className="-m-1 flex flex-col gap-3"
        >
          <Input
            label="Account holder name"
            name="accountHolderName"
            value={formData.accountHolderName}
            onChange={handleInputChange}
            error={errors.accountHolderName}
            required
          />
          <Input
            label="Bank name"
            name="bankName"
            value={formData.bankName}
            onChange={handleInputChange}
            error={errors.bankName}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Account number"
              name="accountNumber"
              value={formData.accountNumber}
              onChange={handleInputChange}
              error={errors.accountNumber}
              autoComplete="off"
              required
            />
            <Input
              label="Sort code"
              name="sortCode"
              value={formData.sortCode}
              onChange={handleInputChange}
              autoComplete="off"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Routing number"
              name="routingNumber"
              value={formData.routingNumber}
              onChange={handleInputChange}
              autoComplete="off"
            />
            <Input
              label="Currency"
              name="currency"
              value={formData.currency}
              onChange={handleInputChange}
              placeholder="GBP, USD, EUR"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="IBAN"
              name="iban"
              value={formData.iban}
              onChange={handleInputChange}
              autoComplete="off"
            />
            <Input
              label="SWIFT / BIC"
              name="swiftBic"
              value={formData.swiftBic}
              onChange={handleInputChange}
              autoComplete="off"
            />
          </div>
          <Input
            label="Payment reference"
            name="paymentReference"
            value={formData.paymentReference}
            onChange={handleInputChange}
            placeholder="Please quote the invoice number"
          />
          <Textarea
            label="Notes"
            name="notes"
            value={formData.notes}
            onChange={handleInputChange}
            placeholder="Any other payment instructions"
            rows={3}
          />
          <CheckField
            label="Use as my default account"
            checked={formData.isDefault}
            onChange={(isDefault) =>
              setFormData((prev) => ({ ...prev, isDefault }))
            }
          />
        </form>
      </SidePanel>
      <ConfirmDialogUI />
    </Page>
  );
}
