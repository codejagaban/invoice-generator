import { cn } from "@/app/lib/utils";
import type { AppIcon } from "@/app/components/shared/icons";
import { FileX2 } from "@/app/components/shared/icons";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/app/components/ui/empty";

interface EmptyStateProps {
  icon?: AppIcon;
  title: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
}

export default function EmptyState({
  icon: Icon = FileX2,
  title,
  description,
  children,
  className,
}: EmptyStateProps) {
  return (
    <Empty className={cn("px-6 py-16", className)}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {children && <EmptyContent>{children}</EmptyContent>}
    </Empty>
  );
}
