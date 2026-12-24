import type { CSSProperties } from "react";
import { cn } from "@/app/lib/utils";

/** Stable hue from a name, so a customer keeps one colour everywhere. */
function hueFor(name: string): number {
  let sum = 0;
  for (const ch of name) sum += ch.charCodeAt(0);
  return (sum * 47) % 360;
}

/**
 * Small letter tile that stands in for a customer.
 */
export default function CustomerTile({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const trimmed = name.trim();
  return (
    <span
      aria-hidden="true"
      style={{ "--tile-hue": hueFor(trimmed) } as CSSProperties}
      className={cn(
        "customer-tile grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[11px] text-sm font-semibold leading-none",
        className,
      )}
    >
      {(trimmed[0] ?? "?").toUpperCase()}
    </span>
  );
}
