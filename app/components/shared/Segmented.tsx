"use client";

import { useId } from "react";
import { MotionConfig, motion } from "motion/react";
import { ToggleGroup, ToggleGroupItem } from "@/app/components/ui/toggle-group";
import { cn } from "@/app/lib/utils";

/** Pill tabs with a white marker that slides to the chosen option. */
export default function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
  stretch = false,
}: {
  /** null when none of the options is the current one. */
  value: T | null;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  label: string;
  className?: string;
  stretch?: boolean;
}) {
  const pillId = useId();
  return (
    <MotionConfig reducedMotion="user">
      <ToggleGroup
        type="single"
        value={value ?? ""}
        // Clicking the current option again keeps it selected
        onValueChange={(next) => {
          if (next) onChange(next as T);
        }}
        aria-label={label}
        spacing={0.5}
        className={cn(
          "rounded-full bg-black/[0.05] p-[3px] dark:bg-white/[0.07]",
          className,
        )}
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            className={cn(
              "relative h-[30px] min-w-0 px-3.5 text-muted-foreground transition-[color,scale] duration-150 hover:bg-transparent active:scale-[0.96] data-[state=on]:bg-transparent data-[state=on]:text-foreground",
              stretch && "max-sm:flex-1 max-sm:px-1 max-sm:text-[0.8125rem]",
            )}
          >
            {option.value === value && (
              <motion.span
                layoutId={pillId}
                aria-hidden="true"
                transition={{ type: "spring", bounce: 0, duration: 0.35 }}
                className="absolute inset-0 rounded-full border border-border bg-background shadow-[0_1px_2px_rgba(24,24,27,0.07)] dark:shadow-none"
              />
            )}
            <span className="relative">{option.label}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </MotionConfig>
  );
}
