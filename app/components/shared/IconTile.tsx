import type { CSSProperties } from "react";
import type { AppIcon } from "@/app/components/shared/icons";
import { cn } from "@/app/lib/utils";

/** One hue per kind of thing, so a colour means the same on every page. */
const HUES = {
  blue: 222,
  green: 152,
  pink: 338,
  orange: 22,
  teal: 188,
  amber: 40,
  purple: 265,
  gray: 240,
} as const;

export type TileTone = keyof typeof HUES;

/**
 * Soft tinted square with a line icon in the same colour. Shares its
 * colours with the customer letter tile, so both sit together.
 */
export default function IconTile({
  icon: Icon,
  tone = "blue",
  size = "md",
  className,
}: {
  icon: AppIcon;
  tone?: TileTone;
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      style={
        {
          "--tile-hue": HUES[tone],
          "--tile-tint": tone === "gray" ? 0.1 : 1,
        } as CSSProperties
      }
      className={cn(
        "customer-tile grid shrink-0 place-items-center",
        size === "lg"
          ? "size-11 rounded-[14px] [&_svg]:size-5"
          : "size-[34px] rounded-[11px] [&_svg]:size-[18px]",
        className,
      )}
    >
      <Icon />
    </span>
  );
}
