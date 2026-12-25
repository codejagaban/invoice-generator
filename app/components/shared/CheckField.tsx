"use client";

import { useId } from "react";
import { Checkbox } from "@/app/components/ui/checkbox";

/** A checkbox with its label, sized to sit in a form column. */
export default function CheckField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2.5 p-1">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(value) => onChange(value === true)}
      />
      <label htmlFor={id} className="text-sm text-black dark:text-white">
        {label}
      </label>
    </div>
  );
}
