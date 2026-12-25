"use client";

/**
 * Company Page
 * Manage company/freelancer profiles
 */

import { useEffect, useState } from "react";
import { useDbReady } from "@/app/components/DbScopeProvider";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/app/components/ui/input-group";
import CompanyForm from "@/app/components/CompanyForm";
import type { CompanyDetails } from "@/app/lib/types";
import {
  Pencil,
  Trash2,
  Star,
  Building2,
  Search,
  Plus,
} from "@/app/components/shared/icons";
import { useConfirm } from "@/app/components/shared/ConfirmDialog";
import {
  getCompanyDetails,
  createCompany,
  updateCompany,
  deleteCompany,
  setDefaultCompany,
} from "@/app/lib/storage";
import EmptyState from "@/app/components/shared/EmptyState";
import CustomerTile from "@/app/components/shared/CustomerTile";
import SidePanel from "@/app/components/shared/SidePanel";
import { ListSkeleton } from "@/app/components/shared/Skeleton";
import { Page, PageHeader, SURFACE } from "@/app/components/shared/Page";
import { cn } from "@/app/lib/utils";

export default function CompanyPage() {
  const [confirm, ConfirmDialogUI] = useConfirm();
  const dbReady = useDbReady();
  const [companies, setCompanies] = useState<CompanyDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingData, setEditingData] = useState<CompanyDetails | undefined>();
  const [searchTerm, setSearchTerm] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!dbReady) return;
    (async () => {
      const data = await getCompanyDetails();
      setCompanies(data);
      setIsLoading(false);
    })();
  }, [dbReady]);

  const handleSubmit = async (company: CompanyDetails) => {
    if (editingId) {
      const updated = await updateCompany(editingId, company);
      if (updated) {
        setCompanies((prev) =>
          prev.map((c) => (c.id === editingId ? updated : c)),
        );
      }
    } else {
      const created = await createCompany(company);
      setCompanies((prev) => [...prev, created]);
    }
    handleCancel();
  };

  const handleDelete = async (id: string) => {
    const company = companies.find((c) => c.id === id);
    if (
      await confirm({
        title: "Delete company",
        description: `Delete ${company?.name || "this company"}? Invoices already made keep its details.`,
        variant: "danger",
        confirmLabel: "Delete",
      })
    ) {
      await deleteCompany(id);
      setCompanies((prev) => prev.filter((c) => c.id !== id));
    }
  };

  const handleSetDefault = async (id: string) => {
    if (await setDefaultCompany(id)) {
      setCompanies((prev) =>
        prev.map((c) => ({ ...c, isDefault: c.id === id })),
      );
    }
  };

  const handleEdit = (company: CompanyDetails) => {
    setEditingId(company.id);
    setEditingData(company);
    setShowForm(true);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    setEditingData(undefined);
  };

  const filteredCompanies = searchTerm
    ? companies.filter(
        (c) =>
          c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          c.email.toLowerCase().includes(searchTerm.toLowerCase()),
      )
    : companies;

  const startAdding = () => {
    handleCancel();
    setShowForm(true);
  };

  return (
    <Page>
      <PageHeader
        title="Companies"
        description={
          isLoading
            ? "Loading"
            : "Who the invoice is from. The default one is filled in on new invoices."
        }
      >
        <Button onClick={startAdding}>
          <Plus data-icon="inline-start" aria-hidden="true" />
          Add company
        </Button>
      </PageHeader>

      {isLoading ? (
        <ListSkeleton rows={3} />
      ) : companies.length === 0 ? (
        <div className={SURFACE}>
          <EmptyState
            icon={Building2}
            tone="orange"
            title="No companies yet"
            description="Add your company or freelance details once and reuse them on every invoice."
          >
            <Button onClick={startAdding}>
              <Plus data-icon="inline-start" aria-hidden="true" />
              Add company
            </Button>
          </EmptyState>
        </div>
      ) : (
        <section className={cn(SURFACE, "overflow-clip")}>
          <div className="px-4 pt-4 sm:px-6 sm:pt-5">
            <InputGroup className="h-[38px] w-[360px] rounded-full max-sm:w-full">
              <InputGroupAddon>
                <Search aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search name or email"
                aria-label="Search companies"
              />
            </InputGroup>
          </div>

          <table className="mt-3 w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-(--border) text-left text-[0.8125rem] text-(--muted)">
                <th className="py-2.5 pl-4 pr-3 font-normal sm:pl-6 md:w-[38%]">
                  Company
                </th>
                <th className="px-3 py-2.5 font-normal max-md:hidden md:w-[18%]">
                  Phone
                </th>
                <th className="px-3 py-2.5 font-normal max-lg:hidden">
                  Address
                </th>
                <th className="w-32 py-2.5 pl-3 pr-4 sm:pr-6">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredCompanies.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-12 text-center text-(--muted)"
                  >
                    No companies match.
                  </td>
                </tr>
              ) : (
                filteredCompanies.map((company) => {
                  const address = [
                    company.address,
                    company.city,
                    company.state,
                    company.country,
                  ]
                    .filter(Boolean)
                    .join(", ");
                  return (
                    <tr
                      key={company.id}
                      className="border-b border-(--border) transition-colors duration-150 last:border-b-0 hover:bg-(--fill)"
                    >
                      <td className="py-3 pl-4 pr-3 sm:pl-6">
                        <div className="flex min-w-0 items-center gap-3">
                          {company.logo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={company.logo}
                              alt=""
                              className="size-[34px] shrink-0 rounded-[11px] border border-(--border) bg-white object-contain"
                            />
                          ) : (
                            <CustomerTile name={company.name} />
                          )}
                          <div className="min-w-0">
                            <p className="flex items-center gap-2">
                              <span className="truncate font-medium text-black dark:text-white">
                                {company.name}
                              </span>
                              {company.isDefault && (
                                <Badge variant="secondary">Default</Badge>
                              )}
                            </p>
                            <p className="truncate text-[0.8125rem] text-(--muted)">
                              {company.email || "No email"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-(--muted) max-md:hidden">
                        {company.phone || "No phone"}
                      </td>
                      <td className="max-w-0 truncate px-3 py-3 text-(--muted) max-lg:hidden">
                        {address || "No address"}
                      </td>
                      <td className="py-3 pl-3 pr-3 sm:pr-5">
                        <div className="flex justify-end gap-0.5">
                          {!company.isDefault && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-(--muted)"
                              onClick={() => handleSetDefault(company.id)}
                              aria-label={`Make ${company.name} the default`}
                              title="Make default"
                            >
                              <Star aria-hidden="true" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-(--muted)"
                            onClick={() => handleEdit(company)}
                            aria-label={`Edit ${company.name}`}
                            title="Edit"
                          >
                            <Pencil aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-(--muted) hover:text-destructive"
                            onClick={() => handleDelete(company.id)}
                            aria-label={`Delete ${company.name}`}
                            title="Delete"
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>
      )}

      <SidePanel
        open={showForm}
        onOpenChange={(open) => {
          if (!open) handleCancel();
        }}
        title={editingId ? "Edit company" : "Add company"}
        description="These details appear in the From part of an invoice."
        footer={
          <>
            <Button type="button" variant="ghost" onClick={handleCancel}>
              Cancel
            </Button>
            <Button type="submit" form="company-form" disabled={isSaving}>
              {isSaving ? "Saving" : editingId ? "Save changes" : "Add company"}
            </Button>
          </>
        }
      >
        <CompanyForm
          // A fresh form for each company, so fields never carry over
          key={editingId ?? "new"}
          formId="company-form"
          initialData={editingData}
          onSubmit={handleSubmit}
          onSavingChange={setIsSaving}
        />
      </SidePanel>

      <ConfirmDialogUI />
    </Page>
  );
}
