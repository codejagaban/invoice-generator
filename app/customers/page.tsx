"use client";

/**
 * Customers Page
 * Route: /customers
 */

import { useEffect, useRef, useState } from "react";
import { useDbReady } from "@/app/components/DbScopeProvider";
import {
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from "@/app/components/shared/icons";
import { Button } from "@/app/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/app/components/ui/input-group";
import { InputWithRef as Input } from "@/app/components/shared/Input";
import type { Customer } from "@/app/lib/types";
import {
  getCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} from "@/app/lib/storage";
import { ListSkeleton } from "@/app/components/shared/Skeleton";
import EmptyState from "@/app/components/shared/EmptyState";
import CustomerTile from "@/app/components/shared/CustomerTile";
import LogoField from "@/app/components/shared/LogoField";
import SelectField from "@/app/components/shared/SelectField";
import SidePanel from "@/app/components/shared/SidePanel";
import { Page, PageHeader, SURFACE } from "@/app/components/shared/Page";
import { useConfirm } from "@/app/components/shared/ConfirmDialog";
import { plural } from "@/app/lib/invoice-display";
import { cn } from "@/app/lib/utils";

const COUNTRIES = [
  "United Kingdom",
  "United States",
  "Afghanistan", "Albania", "Algeria", "Angola", "Argentina", "Armenia",
  "Australia", "Austria", "Azerbaijan", "Bahrain", "Bangladesh", "Belarus",
  "Belgium", "Bolivia", "Bosnia and Herzegovina", "Botswana", "Brazil",
  "Bulgaria", "Cambodia", "Cameroon", "Canada", "Chile", "China", "Colombia",
  "Costa Rica", "Croatia", "Cuba", "Cyprus", "Czech Republic", "Denmark",
  "Dominican Republic", "Ecuador", "Egypt", "El Salvador", "Estonia",
  "Ethiopia", "Finland", "France", "Georgia", "Germany", "Ghana", "Greece",
  "Guatemala", "Honduras", "Hong Kong", "Hungary", "Iceland", "India",
  "Indonesia", "Iran", "Iraq", "Ireland", "Israel", "Italy", "Jamaica",
  "Japan", "Jordan", "Kazakhstan", "Kenya", "Kuwait", "Latvia", "Lebanon",
  "Libya", "Lithuania", "Luxembourg", "Malaysia", "Malta", "Mexico",
  "Moldova", "Morocco", "Mozambique", "Myanmar", "Nepal", "Netherlands",
  "New Zealand", "Nicaragua", "Nigeria", "North Korea", "Norway", "Oman",
  "Pakistan", "Panama", "Paraguay", "Peru", "Philippines", "Poland",
  "Portugal", "Qatar", "Romania", "Russia", "Saudi Arabia", "Senegal",
  "Serbia", "Singapore", "Slovakia", "Slovenia", "Somalia", "South Africa",
  "South Korea", "Spain", "Sri Lanka", "Sudan", "Sweden", "Switzerland",
  "Syria", "Taiwan", "Tanzania", "Thailand", "Tunisia", "Turkey",
  "Uganda", "Ukraine", "United Arab Emirates", "Uruguay", "Uzbekistan",
  "Venezuela", "Vietnam", "Yemen", "Zambia", "Zimbabwe",
];

export default function CustomersPage() {
  const [confirm, ConfirmDialogUI] = useConfirm();
  const dbReady = useDbReady();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [logo, setLogo] = useState<string | undefined>(undefined);
  const [logoError, setLogoError] = useState<string | undefined>(undefined);
  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    country: "United Kingdom",
  });

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setLogoError("Please upload a valid image file");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoError("Image must be smaller than 2MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      // Convert SVG to PNG for html2canvas/PDF compatibility
      if (file.type === "image/svg+xml") {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth || 200;
          canvas.height = img.naturalHeight || 200;
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(img, 0, 0);
          setLogo(canvas.toDataURL("image/png"));
          setLogoError(undefined);
        };
        img.onerror = () => {
          setLogoError("Failed to process SVG image");
        };
        img.src = dataUrl;
      } else {
        setLogo(dataUrl);
        setLogoError(undefined);
      }
    };
    reader.readAsDataURL(file);
  };

  const removeLogo = () => {
    setLogo(undefined);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  useEffect(() => {
    if (!dbReady) return;
    (async () => {
      const data = await getCustomers();
      setCustomers(data);
      setIsLoading(false);
    })();
  }, [dbReady]);

  const resetForm = () => {
    setEditingId(null);
    setShowForm(false);
    setLogo(undefined);
    setLogoError(undefined);
    setErrors({});
    if (fileInputRef.current) fileInputRef.current.value = "";
    setFormData({
      name: "",
      email: "",
      address: "",
      city: "",
      state: "",
      zipCode: "",
      country: "United Kingdom",
    });
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Clear this field's error as the user types
    if (errors[name]) {
      setErrors((prev) => {
        const rest = { ...prev };
        delete rest[name];
        return rest;
      });
    }
  };

  const handleEdit = (customer: Customer) => {
    setEditingId(customer.id);
    setShowForm(true);
    setLogo(customer.logo);
    setLogoError(undefined);
    setFormData({
      name: customer.name,
      email: customer.email,
      address: customer.address,
      city: customer.city,
      state: customer.state,
      zipCode: customer.zipCode,
      country: customer.country,
    });
  };

  const handleDelete = async (id: string) => {
    const customer = customers.find((c) => c.id === id);
    if (
      !(await confirm({
        title: "Delete customer",
        description: `Delete ${customer?.name || "this customer"}? Their invoices stay as they are.`,
        variant: "danger",
        confirmLabel: "Delete",
      }))
    )
      return;
    await deleteCustomer(id);
    setCustomers((prev) => prev.filter((customer) => customer.id !== id));
    if (editingId === id) {
      resetForm();
    }
  };

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) newErrors.name = "Name is required";
    if (!formData.email.trim()) {
      newErrors.email = "Email is required";
    } else if (!emailRegex.test(formData.email)) {
      newErrors.email = "Enter a valid email address";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});

    if (editingId) {
      const updated = await updateCustomer(editingId, { ...formData, logo });
      if (updated) {
        setCustomers((prev) =>
          prev.map((customer) =>
            customer.id === editingId ? updated : customer,
          ),
        );
      }
    } else {
      const newCustomer: Customer = {
        id: String(Date.now()),
        ...formData,
        logo,
      };
      const created = await createCustomer(newCustomer);
      setCustomers((prev) => [...prev, created]);
    }

    resetForm();
  };

  const filteredCustomers = searchTerm
    ? customers.filter(
        (c) =>
          c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          c.email.toLowerCase().includes(searchTerm.toLowerCase()),
      )
    : customers;

  const startAdding = () => {
    resetForm();
    setShowForm(true);
  };

  return (
    <Page>
      <PageHeader
        title="Customers"
        description={isLoading ? "Loading" : plural(customers.length, "customer")}
      >
        <Button onClick={startAdding}>
          <Plus data-icon="inline-start" aria-hidden="true" />
          Add customer
        </Button>
      </PageHeader>

      {isLoading ? (
        <ListSkeleton rows={6} />
      ) : customers.length === 0 ? (
        <div className={SURFACE}>
          <EmptyState
            icon={Users}
            tone="green"
            title="No customers yet"
            description="Save a customer once and pick them on any invoice."
          >
            <Button onClick={startAdding}>
              <Plus data-icon="inline-start" aria-hidden="true" />
              Add customer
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
                aria-label="Search customers"
              />
            </InputGroup>
          </div>

          <table className="mt-3 w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-(--border) text-left text-[0.8125rem] text-(--muted)">
                <th className="py-2.5 pl-4 pr-3 font-normal sm:pl-6 md:w-[38%]">
                  Customer
                </th>
                <th className="px-3 py-2.5 font-normal max-md:hidden">
                  Address
                </th>
                <th className="px-3 py-2.5 font-normal max-lg:hidden lg:w-[18%]">
                  Country
                </th>
                <th className="w-24 py-2.5 pl-3 pr-4 sm:pr-6">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-12 text-center text-(--muted)"
                  >
                    No customers match.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => {
                  const address = [
                    customer.address,
                    customer.city,
                    customer.state,
                    customer.zipCode,
                  ]
                    .filter(Boolean)
                    .join(", ");
                  return (
                    <tr
                      key={customer.id}
                      className="border-b border-(--border) transition-colors duration-150 last:border-b-0 hover:bg-(--fill)"
                    >
                      <td className="py-3 pl-4 pr-3 sm:pl-6">
                        <div className="flex min-w-0 items-center gap-3">
                          {customer.logo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={customer.logo}
                              alt=""
                              className="size-[34px] shrink-0 rounded-[11px] border border-(--border) bg-white object-contain"
                            />
                          ) : (
                            <CustomerTile name={customer.name} />
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-medium text-black dark:text-white">
                              {customer.name}
                            </p>
                            <p className="truncate text-[0.8125rem] text-(--muted)">
                              {customer.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="max-w-0 truncate px-3 py-3 text-(--muted) max-md:hidden">
                        {address || "No address"}
                      </td>
                      <td className="px-3 py-3 text-(--muted) max-lg:hidden">
                        {customer.country}
                      </td>
                      <td className="py-3 pl-3 pr-3 sm:pr-5">
                        <div className="flex justify-end gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-(--muted)"
                            onClick={() => handleEdit(customer)}
                            aria-label={`Edit ${customer.name}`}
                            title="Edit"
                          >
                            <Pencil aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-(--muted) hover:text-destructive"
                            onClick={() => handleDelete(customer.id)}
                            aria-label={`Delete ${customer.name}`}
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
          if (!open) resetForm();
        }}
        title={editingId ? "Edit customer" : "Add customer"}
        description="These details appear in the Bill to part of an invoice."
        footer={
          <>
            <Button type="button" variant="ghost" onClick={resetForm}>
              Cancel
            </Button>
            <Button type="submit" form="customer-form">
              {editingId ? "Save changes" : "Add customer"}
            </Button>
          </>
        }
      >
        <form
          id="customer-form"
          onSubmit={handleSubmit}
          noValidate
          className="-m-1 flex flex-col gap-3"
        >
          <LogoField
            logo={logo}
            error={logoError}
            inputRef={fileInputRef}
            onPick={handleLogoChange}
            onRemove={removeLogo}
          />
          <Input
            label="Name"
            name="name"
            value={formData.name}
            onChange={handleInputChange}
            error={errors.name}
            autoComplete="off"
            required
          />
          <Input
            label="Email"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleInputChange}
            error={errors.email}
            autoComplete="off"
            required
          />
          <Input
            label="Address"
            name="address"
            value={formData.address}
            onChange={handleInputChange}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="City"
              name="city"
              value={formData.city}
              onChange={handleInputChange}
            />
            <Input
              label="State or region"
              name="state"
              value={formData.state}
              onChange={handleInputChange}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Postcode"
              name="zipCode"
              value={formData.zipCode}
              onChange={handleInputChange}
            />
            <SelectField
              label="Country"
              value={formData.country}
              onChange={(value) =>
                setFormData((prev) => ({ ...prev, country: value }))
              }
              options={COUNTRIES.map((country) => ({
                value: country,
                label: country,
              }))}
            />
          </div>
        </form>
      </SidePanel>

      <ConfirmDialogUI />
    </Page>
  );
}
