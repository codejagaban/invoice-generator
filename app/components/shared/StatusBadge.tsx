import { cn } from "@/app/lib/utils";
import { Badge } from "@/app/components/ui/badge";
import type { RowStatus } from "@/app/lib/invoice-display";

export const STATUS: Record<RowStatus, { label: string; dot: string }> = {
  paid: { label: "Paid", dot: "bg-green-600 dark:bg-green-400" },
  sent: { label: "Sent", dot: "bg-blue-600 dark:bg-blue-400" },
  draft: { label: "Draft", dot: "bg-gray-400 dark:bg-gray-500" },
  overdue: { label: "Overdue", dot: "bg-orange-600 dark:bg-orange-400" },
  cancelled: { label: "Cancelled", dot: "bg-red-600 dark:bg-red-400" },
};

/** Gray chip with a coloured dot: the one way a status is shown in the app. */
export function StatusChip({
  status,
  className,
  children,
}: {
  status: RowStatus;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        "h-auto gap-[7px] py-[3px] pr-[11px] pl-[9px] text-[0.8125rem]",
        className,
      )}
    >
      <span
        className={cn("size-1.5 rounded-full", STATUS[status].dot)}
        aria-hidden="true"
      />
      {STATUS[status].label}
      {children}
    </Badge>
  );
}

export default StatusChip;
