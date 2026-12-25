"use client";

/**
 * Company Form Component
 * Form for creating and editing company/freelancer details
 */

import { useRef, useState } from "react";
import { InputWithRef as Input } from "@/app/components/shared/Input";
import LogoField from "@/app/components/shared/LogoField";
import CheckField from "@/app/components/shared/CheckField";
import type { CompanyDetails } from "@/app/lib/types";

interface CompanyFormProps {
  initialData?: CompanyDetails;
  onSubmit: (data: CompanyDetails) => Promise<void>;
  /** Lets a submit button outside the form send it. */
  formId: string;
  /** Told when saving starts and ends, for that outside button. */
  onSavingChange?: (saving: boolean) => void;
}

export default function CompanyForm({
  initialData,
  onSubmit,
  formId,
  onSavingChange,
}: CompanyFormProps) {
  const [nameError, setNameError] = useState<string | undefined>();
  const [logoError, setLogoError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [logo, setLogo] = useState<string | undefined>(initialData?.logo);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    name: initialData?.name || "",
    email: initialData?.email || "",
    phone: initialData?.phone || "",
    address: initialData?.address || "",
    city: initialData?.city || "",
    state: initialData?.state || "",
    zipCode: initialData?.zipCode || "",
    country: initialData?.country || "US",
    website: initialData?.website || "",
    taxId: initialData?.taxId || "",
    isDefault: initialData?.isDefault || false,
  });

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setLogoError("Choose an image file");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoError("The image must be smaller than 2MB");
      return;
    }
    setLogoError(undefined);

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
        };
        img.src = dataUrl;
      } else {
        setLogo(dataUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  const removeLogo = () => {
    setLogo(undefined);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    const type = (e.target as HTMLInputElement).type;
    setFormData((prev) => ({
      ...prev,
      [name]:
        type === "checkbox" ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setNameError("Name is required");
      return;
    }
    onSavingChange?.(true);
    setSubmitError(null);

    try {
      const company: CompanyDetails = {
        id: initialData?.id || String(Date.now()),
        ...formData,
        logo,
        createdAt: initialData?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await onSubmit(company);
    } catch (error) {
      console.error("[CompanyForm]", error);
      setSubmitError("Could not save the company. Try again.");
    } finally {
      onSavingChange?.(false);
    }
  };

  return (
    <form
      id={formId}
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
        label="Company or freelance name"
        name="name"
        value={formData.name}
        onChange={(e) => {
          setNameError(undefined);
          handleInputChange(e);
        }}
        error={nameError}
        required
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Email"
          name="email"
          type="email"
          value={formData.email}
          onChange={handleInputChange}
        />
        <Input
          label="Phone"
          name="phone"
          type="tel"
          value={formData.phone}
          onChange={handleInputChange}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Website"
          name="website"
          type="url"
          value={formData.website}
          onChange={handleInputChange}
        />
        <Input
          label="Tax ID"
          name="taxId"
          value={formData.taxId}
          onChange={handleInputChange}
        />
      </div>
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
        <Input
          label="Country"
          name="country"
          value={formData.country}
          onChange={handleInputChange}
        />
      </div>
      <CheckField
        label="Use as my default company"
        checked={formData.isDefault}
        onChange={(isDefault) =>
          setFormData((prev) => ({ ...prev, isDefault }))
        }
      />
      {submitError && (
        <p role="alert" className="px-1 text-sm text-destructive">
          {submitError}
        </p>
      )}
    </form>
  );
}
