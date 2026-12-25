"use client";

/**
 * Page frame shared by every page inside the app: one column width, one
 * header, one card surface.
 */

import Link from "next/link";
import { ArrowLeft } from "@/app/components/shared/icons";
import { Button } from "@/app/components/ui/button";
import { cn } from "@/app/lib/utils";

/** White rounded card, the same surface the dashboard uses. */
export const SURFACE =
  "min-w-0 rounded-[22px] border border-(--border) bg-(--background)";
export const SOFT_SHADOW =
  "shadow-[0_1px_2px_rgba(24,24,27,0.07)] dark:shadow-none";

const WIDTHS = {
  wide: "max-w-7xl",
  medium: "max-w-5xl",
  narrow: "max-w-3xl",
};

export function Page({
  children,
  size = "wide",
  className,
}: {
  children: React.ReactNode;
  size?: keyof typeof WIDTHS;
  className?: string;
}) {
  return (
    // The outer column always matches the top bar, so every page starts on
    // the same left edge; narrower pages only end sooner.
    <div className="mx-auto w-full max-w-7xl px-4 pb-10 pt-6 sm:px-7">
      <div className={cn(WIDTHS[size], className)}>{children}</div>
    </div>
  );
}

/** Goes up one level: an invoice to the list, the editor to its invoice. */
export function BackButton({
  href,
  label = "Back",
}: {
  href: string;
  label?: string;
}) {
  return (
    <Button asChild variant="outline" size="icon-sm" className={SOFT_SHADOW}>
      <Link href={href} aria-label={label} title={label}>
        <ArrowLeft aria-hidden="true" />
      </Link>
    </Button>
  );
}

export function PageHeader({
  title,
  description,
  back,
  backLabel,
  children,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** The page one level up; shows a back button that goes there. */
  back?: string;
  backLabel?: string;
  /** Buttons on the right. */
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        {back && <BackButton href={back} label={backLabel} />}
        <div className="min-w-0">
          <h1 className="truncate text-[1.375rem] font-semibold tracking-[-0.02em] text-black dark:text-white">
            {title}
          </h1>
          {description && (
            <p className="text-sm text-(--muted)">{description}</p>
          )}
        </div>
      </div>
      {children && (
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          {children}
        </div>
      )}
    </header>
  );
}

/** Label over value, for read-only details. */
export function Detail({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-[0.8125rem] text-(--muted)">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-black dark:text-white">
        {children}
      </dd>
    </div>
  );
}
