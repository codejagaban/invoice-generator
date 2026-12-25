import { cn } from "@/app/lib/utils";
import type { AppIcon } from "@/app/components/shared/icons";
import { FileX2 } from "@/app/components/shared/icons";
import IconTile, { type TileTone } from "@/app/components/shared/IconTile";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/app/components/ui/empty";

interface EmptyStateProps {
  icon?: AppIcon;
  /** Colour of the icon tile; each section of the app keeps its own. */
  tone?: TileTone;
  title: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
}

export default function EmptyState({
  icon = FileX2,
  tone = "blue",
  title,
  description,
  children,
  className,
}: EmptyStateProps) {
  return (
    <Empty className={cn("px-6 py-16", className)}>
      <EmptyHeader>
        <IconTile icon={icon} tone={tone} size="lg" className="mb-2" />
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {children && <EmptyContent>{children}</EmptyContent>}
    </Empty>
  );
}
