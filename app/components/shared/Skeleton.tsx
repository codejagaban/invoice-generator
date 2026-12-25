import { cn } from "@/app/lib/utils";
import { Skeleton } from "@/app/components/ui/skeleton";

export { Skeleton };

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-(--border) bg-(--surface) p-6 space-y-3",
        className,
      )}
    >
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-8 w-20" />
    </div>
  );
}

export function SkeletonRow() {
  return (
    <div className="rounded-xl border border-(--border) bg-(--surface) p-5 flex items-center justify-between gap-4">
      <div className="flex-1 space-y-2">
        <div className="flex items-center gap-3">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-5 w-14 rounded-full" />
        </div>
        <div className="flex items-center gap-4">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
      <div className="text-right space-y-1">
        <Skeleton className="h-4 w-20 ml-auto" />
        <Skeleton className="h-3 w-24 ml-auto" />
      </div>
    </div>
  );
}

/** A card of rows, for any list page while it loads. */
export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div
      className="rounded-[22px] border border-(--border) bg-(--background)"
      aria-hidden="true"
    >
      <div className="flex gap-2 px-4 pt-4 sm:px-6 sm:pt-5">
        <Skeleton className="h-[38px] w-[240px] rounded-full max-sm:w-full" />
        <Skeleton className="h-[38px] w-[260px] rounded-full max-sm:hidden" />
      </div>
      <div className="mt-3 h-[41px] border-b border-(--border)" />
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 border-b border-(--border) px-4 py-3 last:border-b-0 sm:px-6"
        >
          <Skeleton className="size-[34px] shrink-0 rounded-[11px]" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-3.5 w-24 max-md:hidden" />
          <Skeleton className="h-6 w-16 rounded-full" />
          <Skeleton className="h-3.5 w-16" />
        </div>
      ))}
    </div>
  );
}

/** A grid of cards, for card pages while they load. */
export function CardGridSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      aria-hidden="true"
    >
      {Array.from({ length: cards }, (_, i) => (
        <div
          key={i}
          className="flex flex-col gap-4 rounded-[22px] border border-(--border) bg-(--background) p-5 sm:p-6"
        >
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="mt-2 h-9 w-full rounded-full" />
        </div>
      ))}
    </div>
  );
}
