"use client";

/**
 * Status chip that opens a menu to change an invoice's status.
 */

import { ChevronDown } from "@/app/components/shared/icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/app/components/ui/dropdown-menu";
import { STATUS, StatusChip } from "@/app/components/shared/StatusBadge";
import type { RowStatus } from "@/app/lib/invoice-display";
import type { InvoiceStatus } from "@/app/lib/types";
import { cn } from "@/app/lib/utils";

const CHOICES: InvoiceStatus[] = ["draft", "sent", "paid", "cancelled"];

export default function StatusMenu({
  status,
  shown,
  onChange,
  disabled = false,
}: {
  /** The saved status. */
  status: InvoiceStatus;
  /** What the chip shows; "overdue" for a sent invoice past its due date. */
  shown?: RowStatus;
  onChange: (status: InvoiceStatus) => void;
  disabled?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        aria-label={`Status: ${STATUS[shown ?? status].label}. Change status`}
        className="rounded-full outline-none transition-opacity focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
      >
        <StatusChip
          status={shown ?? status}
          className="cursor-pointer pr-[7px] transition-colors hover:bg-black/[0.08] dark:hover:bg-white/[0.12]"
        >
          <ChevronDown className="size-3! text-(--muted)" aria-hidden="true" />
        </StatusChip>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-44 min-w-0">
        <DropdownMenuGroup>
          <DropdownMenuRadioGroup
            value={status}
            onValueChange={(next) => onChange(next as InvoiceStatus)}
          >
            {CHOICES.map((choice) => (
              <DropdownMenuRadioItem key={choice} value={choice}>
                <span
                  className={cn("size-1.5 rounded-full", STATUS[choice].dot)}
                  aria-hidden="true"
                />
                {STATUS[choice].label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
