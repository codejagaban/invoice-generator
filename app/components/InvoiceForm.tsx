"use client";
import { toast } from "sonner";

/**
 * Invoice Form Component
 * Client-side form for creating and editing invoices
 */

import { useState, useEffect } from "react";
import Link from "next/link";
import Button from "@/app/components/shared/Button";
import { InputWithRef as Input } from "@/app/components/shared/Input";
import Textarea from "@/app/components/shared/Textarea";
import DatePicker from "@/app/components/shared/DatePicker";
import SelectField from "@/app/components/shared/SelectField";
import Segmented from "@/app/components/shared/Segmented";
import { Input as PlainInput } from "@/app/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/app/components/ui/input-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/app/components/ui/dropdown-menu";
import { cn } from "@/app/lib/utils";
import Card, {
  CardContent,
  CardHeader,
  CardTitle,
} from "@/app/components/shared/Card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogFooter,
  DialogTitle,
} from "@/app/components/ui/dialog";
import { CardAction } from "@/app/components/ui/card";
import type {
  Invoice,
  InvoiceItem,
  Customer,
  CompanyDetails,
  AccountDetails,
  InvoiceTemplate,
} from "@/app/lib/types";
import {
  BookmarkPlus,
  Building2,
  ChevronDown,
  DollarSign,
  FileText,
  Hash,
  Landmark,
  Plus,
  Trash2,
  Users,
} from "@/app/components/shared/icons";
import IconTile from "@/app/components/shared/IconTile";
import { validateInvoiceForm } from "@/app/lib/validation";
import {
  calculateInvoiceSummary,
  generateInvoiceNumber,
  formatCurrency,
} from "@/app/lib/invoice";
import {
  createTemplate,
  getCustomers,
  getCompanyDetails,
  getSettings,
  getAccountDetails,
} from "@/app/lib/storage";
import { useSession } from "next-auth/react";
import { MotionConfig, motion, AnimatePresence } from "motion/react";
import { useDbReady } from "@/app/components/DbScopeProvider";

const COUNTRIES = [
  "United Kingdom",
  "United States",
  "Afghanistan",
  "Albania",
  "Algeria",
  "Angola",
  "Argentina",
  "Armenia",
  "Australia",
  "Austria",
  "Azerbaijan",
  "Bahrain",
  "Bangladesh",
  "Belarus",
  "Belgium",
  "Bolivia",
  "Bosnia and Herzegovina",
  "Botswana",
  "Brazil",
  "Bulgaria",
  "Cambodia",
  "Cameroon",
  "Canada",
  "Chile",
  "China",
  "Colombia",
  "Costa Rica",
  "Croatia",
  "Cuba",
  "Cyprus",
  "Czech Republic",
  "Denmark",
  "Dominican Republic",
  "Ecuador",
  "Egypt",
  "El Salvador",
  "Estonia",
  "Ethiopia",
  "Finland",
  "France",
  "Georgia",
  "Germany",
  "Ghana",
  "Greece",
  "Guatemala",
  "Honduras",
  "Hong Kong",
  "Hungary",
  "Iceland",
  "India",
  "Indonesia",
  "Iran",
  "Iraq",
  "Ireland",
  "Israel",
  "Italy",
  "Jamaica",
  "Japan",
  "Jordan",
  "Kazakhstan",
  "Kenya",
  "Kuwait",
  "Latvia",
  "Lebanon",
  "Libya",
  "Lithuania",
  "Luxembourg",
  "Malaysia",
  "Malta",
  "Mexico",
  "Moldova",
  "Morocco",
  "Mozambique",
  "Myanmar",
  "Nepal",
  "Netherlands",
  "New Zealand",
  "Nicaragua",
  "Nigeria",
  "North Korea",
  "Norway",
  "Oman",
  "Pakistan",
  "Panama",
  "Paraguay",
  "Peru",
  "Philippines",
  "Poland",
  "Portugal",
  "Qatar",
  "Romania",
  "Russia",
  "Saudi Arabia",
  "Senegal",
  "Serbia",
  "Singapore",
  "Slovakia",
  "Slovenia",
  "Somalia",
  "South Africa",
  "South Korea",
  "Spain",
  "Sri Lanka",
  "Sudan",
  "Sweden",
  "Switzerland",
  "Syria",
  "Taiwan",
  "Tanzania",
  "Thailand",
  "Tunisia",
  "Turkey",
  "Uganda",
  "Ukraine",
  "United Arab Emirates",
  "Uruguay",
  "Uzbekistan",
  "Venezuela",
  "Vietnam",
  "Yemen",
  "Zambia",
  "Zimbabwe",
];

import { getCurrencySymbol } from "@/app/lib/currency-symbols";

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

interface InvoiceFormProps {
  initialData?: Invoice;
  onSubmit: (data: Invoice) => Promise<void>;
}

const toLocalDateString = (date: Date) => date.toLocaleDateString("en-CA");

export default function InvoiceForm({
  initialData,
  onSubmit,
}: InvoiceFormProps) {
  const { data: session } = useSession();
  const isGuest = !session;
  const dbReady = useDbReady();
  const [isLoading, setIsLoading] = useState(false);
  const [showCompanyDetails, setShowCompanyDetails] = useState(
    !!(
      initialData?.company?.address ||
      initialData?.company?.phone ||
      initialData?.company?.taxId
    ),
  );
  const [showCustomerDetails, setShowCustomerDetails] = useState(
    !!(initialData?.customer.address || initialData?.customer.city),
  );
  const [showTaxDiscount, setShowTaxDiscount] = useState(
    !!(initialData?.taxRate || initialData?.discountValue),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showSaveTemplateModal, setShowSaveTemplateModal] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [templateDescription, setTemplateDescription] = useState("");
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [companies, setCompanies] = useState<CompanyDetails[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("");
  const [accounts, setAccounts] = useState<AccountDetails[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    initialData?.accountId || "",
  );

  const [formData, setFormData] = useState(() => ({
    invoiceNumber: initialData?.invoiceNumber || generateInvoiceNumber(),
    date: initialData?.date || toLocalDateString(new Date()),
    dueDate:
      initialData?.dueDate ||
      toLocalDateString(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
    customerName: initialData?.customer.name || "",
    customerEmail: initialData?.customer.email || "",
    customerAddress: initialData?.customer.address || "",
    customerCity: initialData?.customer.city || "",
    customerState: initialData?.customer.state || "",
    customerZipCode: initialData?.customer.zipCode || "",
    customerCountry: initialData?.customer.country || "United Kingdom",
    customerLogo: initialData?.customer.logo || "",
    companyName: initialData?.company?.name || "",
    companyEmail: initialData?.company?.email || "",
    companyPhone: initialData?.company?.phone || "",
    companyAddress: initialData?.company?.address || "",
    companyCity: initialData?.company?.city || "",
    companyState: initialData?.company?.state || "",
    companyZipCode: initialData?.company?.zipCode || "",
    companyCountry: initialData?.company?.country || "",
    companyLogo: initialData?.company?.logo || "",
    companyTaxId: initialData?.company?.taxId || "",
    currency: initialData?.currency || "GBP",
    notes: initialData?.notes || "",
    taxRate: initialData?.taxRate || 0,
    discountType: initialData?.discountType || ("percentage" as const),
    discountValue: initialData?.discountValue || 0,
  }));

  const [items, setItems] = useState<InvoiceItem[]>(
    initialData?.items || [
      {
        id: "1",
        description: "",
        quantity: 1,
        rate: 0,
      },
    ],
  );
  const [templateId, setTemplateId] = useState<string | undefined>(
    initialData?.templateId,
  );

  useEffect(() => {
    if (!dbReady) return;
    (async () => {
      const [storedCustomers, storedCompanies, storedAccounts, settings] =
        await Promise.all([
          getCustomers(),
          getCompanyDetails(),
          getAccountDetails(),
          getSettings(),
        ]);
      setCustomers(storedCustomers);
      setCompanies(storedCompanies);
      setAccounts(storedAccounts);
      if (!initialData && storedAccounts.length > 0) {
        const defaultAccount = storedAccounts.find((a) => a.isDefault);
        if (defaultAccount) setSelectedAccountId(defaultAccount.id);
      }
      if (!initialData) {
        const hasTemplate = !!sessionStorage.getItem("selectedTemplate");
        setFormData((prev) => ({
          ...prev,
          currency: settings.defaultCurrency,
        }));
        // Auto-select default company only if no template is being loaded
        if (!hasTemplate) {
          const defaultCompany = storedCompanies.find((c) => c.isDefault);
          if (defaultCompany) {
            setSelectedCompanyId(defaultCompany.id);
            setFormData((prev) => ({
              ...prev,
              companyName: defaultCompany.name,
              companyEmail: defaultCompany.email,
              companyPhone: defaultCompany.phone || "",
              companyAddress: defaultCompany.address,
              companyCity: defaultCompany.city,
              companyState: defaultCompany.state,
              companyZipCode: defaultCompany.zipCode,
              companyCountry: defaultCompany.country,
              companyLogo: defaultCompany.logo || "",
              companyTaxId: defaultCompany.taxId || "",
            }));
          }
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dbReady]);

  // Load template from sessionStorage on mount
  useEffect(() => {
    const selectedTemplate = sessionStorage.getItem("selectedTemplate");
    if (selectedTemplate && !initialData) {
      try {
        const template: InvoiceTemplate = JSON.parse(selectedTemplate);

        // Populate form with template data
        // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage is only readable in the browser
        setFormData((prev) => ({
          ...prev,
          customerName: template.customer.name || "",
          customerEmail: template.customer.email || "",
          customerAddress: template.customer.address || "",
          customerCity: template.customer.city || "",
          customerState: template.customer.state || "",
          customerZipCode: template.customer.zipCode || "",
          customerCountry: template.customer.country || "",
          customerLogo: template.customer.logo || "",
          companyName: template.company?.name || prev.companyName,
          companyEmail: template.company?.email || prev.companyEmail,
          companyPhone: template.company?.phone || prev.companyPhone,
          companyAddress: template.company?.address || prev.companyAddress,
          companyCity: template.company?.city || prev.companyCity,
          companyState: template.company?.state || prev.companyState,
          companyZipCode: template.company?.zipCode || prev.companyZipCode,
          companyCountry: template.company?.country || prev.companyCountry,
          companyLogo: template.company?.logo || prev.companyLogo,
          companyTaxId: template.company?.taxId || prev.companyTaxId,
          currency: template.currency,
          notes: template.notes || "",
          taxRate: template.taxRate || 0,
        }));

        // Open company details if template has company data
        if (template.company?.name) {
          setShowCompanyDetails(true);
        }

        // Restore account selection
        if (template.accountId) {
          setSelectedAccountId(template.accountId);
        }

        // Populate items
        if (template.items && template.items.length > 0) {
          const populatedItems = template.items.map((item, index) => ({
            id: String(index + 1),
            description: item.description || "",
            quantity: item.quantity || 1,
            rate: item.rate || 0,
          }));
          setItems(populatedItems);
        }

        // Store template ID for linking
        setTemplateId(template.id);

        // Clear sessionStorage
        sessionStorage.removeItem("selectedTemplate");
      } catch (err) {
        console.error("Failed to load template:", err);
      }
    }
  }, [initialData]);

  const handleCustomerSelect = (customerId: string) => {
    setSelectedCustomerId(customerId);

    const selected = customers.find((customer) => customer.id === customerId);
    if (!selected) return;

    setFormData((prev) => ({
      ...prev,
      customerName: selected.name,
      customerEmail: selected.email,
      customerAddress: selected.address,
      customerCity: selected.city,
      customerState: selected.state,
      customerZipCode: selected.zipCode,
      customerCountry: selected.country,
      customerLogo: selected.logo || "",
    }));
  };

  const handleCompanySelect = (companyId: string) => {
    setSelectedCompanyId(companyId);

    const selected = companies.find((c) => c.id === companyId);
    if (!selected) return;

    setFormData((prev) => ({
      ...prev,
      companyName: selected.name,
      companyEmail: selected.email,
      companyPhone: selected.phone || "",
      companyAddress: selected.address,
      companyCity: selected.city,
      companyState: selected.state,
      companyZipCode: selected.zipCode,
      companyCountry: selected.country,
      companyLogo: selected.logo || "",
      companyTaxId: selected.taxId || "",
    }));
  };

  const handleInputChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value } = e.target as
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const handleItemChange = (
    index: number,
    field: keyof InvoiceItem,
    value: string | number,
  ) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    setItems(newItems);
    if (errors.items) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.items;
        return next;
      });
    }
  };

  const addItem = () => {
    setItems([
      ...items,
      {
        // Never reuse an id: a removed row's id would collide with a new one.
        id: `${Date.now()}-${items.length}`,
        description: "",
        quantity: 1,
        rate: 0,
      },
    ]);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const handleSaveAsTemplate = async () => {
    if (!templateName.trim()) {
      toast.error("Please enter a template name");
      return;
    }

    try {
      setIsSavingTemplate(true);

      const template: InvoiceTemplate = {
        id: String(Date.now()),
        name: templateName,
        description: templateDescription,
        customer: {
          name: formData.customerName,
          email: formData.customerEmail,
          address: formData.customerAddress,
          city: formData.customerCity,
          state: formData.customerState,
          zipCode: formData.customerZipCode,
          country: formData.customerCountry,
          logo: formData.customerLogo || undefined,
        },
        company: formData.companyName
          ? {
              name: formData.companyName,
              email: formData.companyEmail,
              phone: formData.companyPhone || undefined,
              address: formData.companyAddress,
              city: formData.companyCity,
              state: formData.companyState,
              zipCode: formData.companyZipCode,
              country: formData.companyCountry,
              logo: formData.companyLogo || undefined,
              taxId: formData.companyTaxId || undefined,
            }
          : undefined,
        accountId:
          selectedAccountId && selectedAccountId !== "none"
            ? selectedAccountId
            : undefined,
        items,
        notes: formData.notes,
        taxRate: Number(formData.taxRate),
        currency: formData.currency,
        usageCount: 0,
        createdAt: new Date().toISOString(),
      };

      await createTemplate(template);
      toast.success("Template saved successfully!");
      setShowSaveTemplateModal(false);
      setTemplateName("");
      setTemplateDescription("");
    } catch (error) {
      toast.error("Failed to save template. Please try again.");
      console.error(error);
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      // Validate form
      const formErrors = validateInvoiceForm({
        ...formData,
        items,
      });

      if (Object.keys(formErrors).length > 0) {
        setErrors(formErrors);
        setIsLoading(false);
        const form = e.currentTarget as HTMLFormElement;
        requestAnimationFrame(() => {
          const first =
            Object.keys(formErrors)
              .map((key) => form.querySelector<HTMLElement>(`[name="${key}"]`))
              .find(Boolean) ??
            form.querySelector<HTMLElement>('[role="alert"]');
          first?.scrollIntoView({ block: "center", behavior: "smooth" });
          first?.focus({ preventScroll: true });
        });
        return;
      }

      // Create invoice object
      const customerId =
        initialData?.customer.id || selectedCustomerId || String(Date.now());

      const invoice: Invoice = {
        id: initialData?.id || String(Date.now()),
        invoiceNumber: formData.invoiceNumber,
        date: formData.date,
        dueDate: formData.dueDate,
        status: initialData?.status || "draft",
        customer: {
          id: customerId,
          name: formData.customerName,
          email: formData.customerEmail,
          address: formData.customerAddress,
          city: formData.customerCity,
          state: formData.customerState,
          zipCode: formData.customerZipCode,
          country: formData.customerCountry,
          logo: formData.customerLogo || undefined,
        },
        company: formData.companyName
          ? {
              id:
                selectedCompanyId ||
                initialData?.company?.id ||
                String(Date.now()),
              name: formData.companyName,
              email: formData.companyEmail,
              phone: formData.companyPhone || undefined,
              address: formData.companyAddress,
              city: formData.companyCity,
              state: formData.companyState,
              zipCode: formData.companyZipCode,
              country: formData.companyCountry,
              logo: formData.companyLogo || undefined,
              taxId: formData.companyTaxId || undefined,
              isDefault: false,
              createdAt:
                initialData?.company?.createdAt || new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            }
          : undefined,
        items,
        notes: formData.notes,
        taxRate: Number(formData.taxRate),
        discountType:
          formData.discountValue > 0 ? formData.discountType : undefined,
        discountValue:
          formData.discountValue > 0
            ? Number(formData.discountValue)
            : undefined,
        currency: formData.currency,
        templateId,
        accountId:
          selectedAccountId && selectedAccountId !== "none"
            ? selectedAccountId
            : undefined,
        createdAt: initialData?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await onSubmit(invoice);
      setErrors({});
    } catch (error) {
      console.error("[InvoiceForm]", error);
      setErrors({
        submit: "Failed to save invoice. Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const summary = calculateInvoiceSummary(
    items,
    Number(formData.taxRate),
    formData.discountType,
    Number(formData.discountValue),
  );

  const symbol = getCurrencySymbol(formData.currency);
  const countryOptions = COUNTRIES.map((country) => ({
    value: country,
    label: country,
  }));

  return (
    <MotionConfig reducedMotion="user">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]"
      >
        <div className="flex min-w-0 flex-col gap-4">
          {/* Invoice details */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <IconTile icon={FileText} tone="blue" />
                Details
              </CardTitle>
            </CardHeader>
            <CardContent className="-m-1 grid gap-3 sm:grid-cols-2">
              <Input
                label="Invoice number"
                name="invoiceNumber"
                value={formData.invoiceNumber}
                onChange={handleInputChange}
                error={errors.invoiceNumber}
              />
              <SelectField
                label="Currency"
                value={formData.currency}
                onChange={(value) =>
                  setFormData((prev) => ({ ...prev, currency: value }))
                }
                options={CURRENCIES.map((currency) => ({
                  value: currency.code,
                  label: `${getCurrencySymbol(currency.code)} ${currency.label} (${currency.code})`,
                }))}
              />
              <DatePicker
                label="Invoice date"
                value={formData.date}
                onChange={(value) => {
                  const dueDate = toLocalDateString(
                    new Date(
                      new Date(value).getTime() + 7 * 24 * 60 * 60 * 1000,
                    ),
                  );
                  setFormData((prev) => ({ ...prev, date: value, dueDate }));
                }}
              />
              <DatePicker
                label="Due date"
                value={formData.dueDate}
                onChange={(value) =>
                  setFormData((prev) => ({ ...prev, dueDate: value }))
                }
              />
            </CardContent>
          </Card>

          {/* From */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <IconTile icon={Building2} tone="orange" />
                From
              </CardTitle>
              {!isGuest && (
                <CardAction>
                  <Link href="/company" className={QUIET_LINK}>
                    Manage companies
                  </Link>
                </CardAction>
              )}
            </CardHeader>
            <CardContent className="-m-1 flex flex-col gap-3">
              {!isGuest && companies.length > 0 && (
                <SelectField
                  label="Saved company"
                  value={selectedCompanyId || ""}
                  onChange={handleCompanySelect}
                  placeholder="Choose a saved company"
                  options={companies.map((company) => ({
                    value: company.id,
                    label: company.name,
                  }))}
                />
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Company name"
                  name="companyName"
                  value={formData.companyName}
                  onChange={handleInputChange}
                />
                <Input
                  label="Email"
                  name="companyEmail"
                  type="email"
                  value={formData.companyEmail}
                  onChange={handleInputChange}
                />
              </div>
              <MoreDetails
                open={showCompanyDetails}
                onToggle={() => setShowCompanyDetails(!showCompanyDetails)}
                label="Phone, address and tax ID"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Phone"
                    name="companyPhone"
                    value={formData.companyPhone}
                    onChange={handleInputChange}
                  />
                  <Input
                    label="Tax ID"
                    name="companyTaxId"
                    value={formData.companyTaxId}
                    onChange={handleInputChange}
                  />
                </div>
                <Input
                  label="Address"
                  name="companyAddress"
                  value={formData.companyAddress}
                  onChange={handleInputChange}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="City"
                    name="companyCity"
                    value={formData.companyCity}
                    onChange={handleInputChange}
                  />
                  <Input
                    label="State or region"
                    name="companyState"
                    value={formData.companyState}
                    onChange={handleInputChange}
                  />
                  <Input
                    label="Postcode"
                    name="companyZipCode"
                    value={formData.companyZipCode}
                    onChange={handleInputChange}
                  />
                  <SelectField
                    label="Country"
                    value={formData.companyCountry || ""}
                    onChange={(value) =>
                      setFormData((prev) => ({
                        ...prev,
                        companyCountry: value,
                      }))
                    }
                    placeholder="Select country"
                    options={countryOptions}
                  />
                </div>
              </MoreDetails>
            </CardContent>
          </Card>

          {/* Bill to */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <IconTile icon={Users} tone="green" />
                Bill to
              </CardTitle>
              {!isGuest && (
                <CardAction>
                  <Link href="/customers" className={QUIET_LINK}>
                    Manage customers
                  </Link>
                </CardAction>
              )}
            </CardHeader>
            <CardContent className="-m-1 flex flex-col gap-3">
              {!isGuest && customers.length > 0 && (
                <SelectField
                  label="Saved customer"
                  value={selectedCustomerId || ""}
                  onChange={handleCustomerSelect}
                  placeholder="Choose a saved customer"
                  options={customers.map((customer) => ({
                    value: customer.id,
                    label: `${customer.name} (${customer.email})`,
                  }))}
                />
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Customer name"
                  name="customerName"
                  value={formData.customerName}
                  onChange={handleInputChange}
                  error={errors.customerName}
                  required
                />
                <Input
                  label="Email"
                  name="customerEmail"
                  type="email"
                  value={formData.customerEmail}
                  onChange={handleInputChange}
                  error={errors.customerEmail}
                  required
                />
              </div>
              <MoreDetails
                open={showCustomerDetails}
                onToggle={() => setShowCustomerDetails(!showCustomerDetails)}
                label="Address"
              >
                <Input
                  label="Address"
                  name="customerAddress"
                  value={formData.customerAddress}
                  onChange={handleInputChange}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="City"
                    name="customerCity"
                    value={formData.customerCity}
                    onChange={handleInputChange}
                  />
                  <Input
                    label="State or region"
                    name="customerState"
                    value={formData.customerState}
                    onChange={handleInputChange}
                  />
                  <Input
                    label="Postcode"
                    name="customerZipCode"
                    value={formData.customerZipCode}
                    onChange={handleInputChange}
                  />
                  <SelectField
                    label="Country"
                    value={formData.customerCountry}
                    onChange={(value) =>
                      setFormData((prev) => ({
                        ...prev,
                        customerCountry: value,
                      }))
                    }
                    placeholder="Select country"
                    options={countryOptions}
                  />
                </div>
              </MoreDetails>
            </CardContent>
          </Card>

          {/* Line items */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <IconTile icon={Hash} tone="pink" />
                Items
              </CardTitle>
            </CardHeader>
            <CardContent>
              {/* Column headings, lined up with the fields below */}
              <div
                className={cn(
                  ITEM_GRID,
                  "pb-2 text-[0.8125rem] text-(--muted) max-sm:hidden",
                )}
                aria-hidden="true"
              >
                <span>Description</span>
                <span>Quantity</span>
                <span>Rate</span>
                <span className="text-right">Amount</span>
                <span />
              </div>
              <ul className="flex flex-col gap-2 max-sm:gap-5">
                <AnimatePresence initial={false}>
                  {items.map((item, index) => {
                    const isHours = item.type === "hours";
                    const n = index + 1;
                    return (
                      <motion.li
                        key={item.id}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{
                          type: "spring",
                          bounce: 0,
                          duration: 0.3,
                        }}
                        // The padding keeps focus borders inside the clip.
                        className="-m-1 overflow-clip p-1"
                      >
                        <div className={ITEM_GRID}>
                          <PlainInput
                            type="text"
                            aria-label={`Item ${n} description`}
                            placeholder={
                              isHours ? "What the time was for" : "Description"
                            }
                            value={item.description}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                "description",
                                e.target.value,
                              )
                            }
                            className="max-sm:col-span-full"
                          />
                          <InputGroup className="h-10 rounded-lg">
                            <InputGroupInput
                              type="number"
                              inputMode="decimal"
                              aria-label={
                                isHours
                                  ? `Item ${n} hours`
                                  : `Item ${n} quantity`
                              }
                              placeholder="0"
                              value={item.quantity || ""}
                              onChange={(e) =>
                                handleItemChange(
                                  index,
                                  "quantity",
                                  e.target.value === ""
                                    ? 0
                                    : parseFloat(e.target.value),
                                )
                              }
                              min={isHours ? "0" : "0.01"}
                              step={isHours ? "0.25" : "0.01"}
                              className="min-w-0 tabular-nums"
                            />
                            <InputGroupAddon align="inline-end">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <InputGroupButton
                                    aria-label={`Item ${n} is counted in ${isHours ? "hours" : "items"}. Change`}
                                    className="h-7 gap-1 rounded-md bg-(--fill) pl-2 pr-1.5 font-medium text-black hover:bg-(--border) dark:text-white"
                                  >
                                    {isHours ? "Hours" : "Items"}
                                    <ChevronDown
                                      className="text-(--muted)"
                                      aria-hidden="true"
                                    />
                                  </InputGroupButton>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuRadioGroup
                                    value={isHours ? "hours" : "item"}
                                    onValueChange={(value) =>
                                      handleItemChange(index, "type", value)
                                    }
                                  >
                                    <DropdownMenuRadioItem value="item">
                                      Items
                                    </DropdownMenuRadioItem>
                                    <DropdownMenuRadioItem value="hours">
                                      Hours
                                    </DropdownMenuRadioItem>
                                  </DropdownMenuRadioGroup>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </InputGroupAddon>
                          </InputGroup>
                          <InputGroup className="h-10 rounded-lg">
                            <InputGroupAddon>
                              <InputGroupText>{symbol}</InputGroupText>
                            </InputGroupAddon>
                            <InputGroupInput
                              type="number"
                              inputMode="decimal"
                              aria-label={
                                isHours
                                  ? `Item ${n} rate per hour`
                                  : `Item ${n} rate`
                              }
                              placeholder="0.00"
                              value={item.rate || ""}
                              onChange={(e) =>
                                handleItemChange(
                                  index,
                                  "rate",
                                  e.target.value === ""
                                    ? 0
                                    : parseFloat(e.target.value),
                                )
                              }
                              min="0"
                              step="0.01"
                              className="min-w-0 tabular-nums"
                            />
                          </InputGroup>
                          <span className="truncate text-right font-medium tabular-nums text-black dark:text-white">
                            {formatCurrency(
                              (item.quantity || 0) * (item.rate || 0),
                              formData.currency,
                            )}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="text-(--muted) hover:text-destructive"
                            onClick={() => removeItem(index)}
                            disabled={items.length <= 1}
                            aria-label={`Remove item ${n}`}
                            title="Remove"
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </div>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
              {errors.items && (
                <p role="alert" className="mt-3 text-sm text-destructive">
                  {errors.items}
                </p>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={addItem}
              >
                <Plus data-icon="inline-start" aria-hidden="true" />
                Add item
              </Button>
            </CardContent>
          </Card>

          {/* Notes and payment */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <IconTile icon={Landmark} tone="teal" />
                Notes and payment
              </CardTitle>
            </CardHeader>
            <CardContent className="-m-1 flex flex-col gap-3">
              {!isGuest && accounts.length > 0 && (
                <SelectField
                  label="Bank account shown on the invoice"
                  value={selectedAccountId}
                  onChange={setSelectedAccountId}
                  placeholder="No bank account"
                  options={[
                    { value: "none", label: "No bank account" },
                    ...accounts.map((acc) => ({
                      value: acc.id,
                      label: `${acc.bankName}, ${acc.accountNumber}${acc.isDefault ? " (default)" : ""}`,
                    })),
                  ]}
                />
              )}
              <Textarea
                label="Notes"
                name="notes"
                placeholder="Payment terms, a thank you, anything the customer should know"
                value={formData.notes}
                onChange={handleInputChange}
                rows={4}
              />
            </CardContent>
          </Card>
        </div>

        {/* Summary and actions: follows the page on wide screens */}
        <Card className="lg:sticky lg:top-[5.5rem]">
          <CardHeader>
            <CardTitle className="flex items-center gap-3">
              <IconTile icon={DollarSign} tone="amber" />
              Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-1.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-(--muted)">Subtotal</dt>
                <dd className="tabular-nums text-black dark:text-white">
                  {formatCurrency(summary.subtotal, formData.currency)}
                </dd>
              </div>
              {summary.itemDiscount > 0 && (
                <div className="flex justify-between gap-4">
                  <dt className="text-(--muted)">Item discount</dt>
                  <dd className="tabular-nums text-black dark:text-white">
                    -{formatCurrency(summary.itemDiscount, formData.currency)}
                  </dd>
                </div>
              )}
              {summary.globalDiscount > 0 && (
                <div className="flex justify-between gap-4">
                  <dt className="text-(--muted)">
                    Discount
                    {formData.discountType === "percentage"
                      ? ` (${formData.discountValue}%)`
                      : ""}
                  </dt>
                  <dd className="tabular-nums text-black dark:text-white">
                    -{formatCurrency(summary.globalDiscount, formData.currency)}
                  </dd>
                </div>
              )}
              {summary.taxAmount > 0 && (
                <div className="flex justify-between gap-4">
                  <dt className="text-(--muted)">Tax ({formData.taxRate}%)</dt>
                  <dd className="tabular-nums text-black dark:text-white">
                    {formatCurrency(summary.taxAmount, formData.currency)}
                  </dd>
                </div>
              )}
              <div className="mt-1.5 flex items-baseline justify-between gap-4 border-t border-(--border) pt-3">
                <dt className="font-medium text-black dark:text-white">
                  Total
                </dt>
                <dd className="text-[1.375rem] font-semibold tracking-[-0.02em] tabular-nums text-black dark:text-white">
                  {formatCurrency(summary.total, formData.currency)}
                </dd>
              </div>
            </dl>

            <div className="-mx-1 mt-3">
              <MoreDetails
                open={showTaxDiscount}
                onToggle={() => setShowTaxDiscount(!showTaxDiscount)}
                label="Tax and discount"
              >
                <Input
                  label="Tax rate (%)"
                  name="taxRate"
                  type="number"
                  inputMode="decimal"
                  value={formData.taxRate}
                  onChange={handleInputChange}
                  min="0"
                  max="100"
                  step="0.01"
                  placeholder="0"
                />
                <div className="p-1">
                  <label
                    htmlFor="invoice-discount"
                    className="text-sm font-medium text-black dark:text-white"
                  >
                    Discount
                  </label>
                  <div className="mt-2 flex gap-2">
                    <PlainInput
                      id="invoice-discount"
                      name="discountValue"
                      type="number"
                      inputMode="decimal"
                      value={formData.discountValue}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      placeholder="0"
                      className="min-w-0 flex-1 tabular-nums"
                    />
                    <Segmented
                      value={formData.discountType}
                      onChange={(value) =>
                        setFormData((prev) => ({
                          ...prev,
                          discountType: value,
                        }))
                      }
                      options={[
                        { value: "percentage", label: "%" },
                        { value: "fixed", label: symbol },
                      ]}
                      label="Discount as a percentage or a fixed amount"
                      className="h-10 items-center"
                    />
                  </div>
                </div>
              </MoreDetails>
            </div>

            {errors.submit && (
              <p role="alert" className="mt-4 text-sm text-destructive">
                {errors.submit}
              </p>
            )}

            <div className="mt-5 flex flex-col gap-2">
              <Button type="submit" isLoading={isLoading}>
                {initialData ? "Save changes" : "Create invoice"}
              </Button>
              {!isGuest && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowSaveTemplateModal(true)}
                >
                  <BookmarkPlus data-icon="inline-start" aria-hidden="true" />
                  Save as template
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                onClick={() => window.history.back()}
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Save Template Modal */}
        <Dialog
          open={showSaveTemplateModal}
          onOpenChange={setShowSaveTemplateModal}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Save as template</DialogTitle>
              <DialogDescription>
                Keeps the customer, items, notes and payment details for next
                time.
              </DialogDescription>
            </DialogHeader>
            <div className="-mx-1 flex flex-col gap-3">
              <Input
                label="Template name"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="Monthly retainer"
                autoFocus
              />
              <Textarea
                label="Description"
                value={templateDescription}
                onChange={(e) => setTemplateDescription(e.target.value)}
                placeholder="What this template is for"
                rows={3}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowSaveTemplateModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleSaveAsTemplate}
                isLoading={isSavingTemplate}
              >
                Save template
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </form>
    </MotionConfig>
  );
}

const QUIET_LINK =
  "text-sm text-(--muted) underline-offset-4 hover:text-black hover:underline dark:hover:text-white";

// One line item: description, quantity, rate, amount, remove. The headings
// use the same columns so they sit over their fields.
const ITEM_GRID =
  "grid items-center gap-2 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_84px_32px] sm:grid-cols-[minmax(0,1fr)_136px_116px_96px_32px]";

/** A row that opens to show fields most invoices do not need. */
function MoreDetails({
  open,
  onToggle,
  label,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="mx-1 inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-(--muted) transition-colors hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:hover:text-white"
      >
        <ChevronDown
          className={`size-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
        {label}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", bounce: 0, duration: 0.3 }}
            style={{ overflow: "hidden" }}
          >
            <div className="flex flex-col gap-3 pt-3">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
