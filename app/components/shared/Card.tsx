/**
 * App card: the shadcn Card with the padding on the card itself, so pages can
 * put content straight inside it.
 */

import * as React from "react";
import { cn } from "@/app/lib/utils";
import {
  Card as UICard,
  CardContent as UICardContent,
  CardFooter as UICardFooter,
  CardHeader as UICardHeader,
  CardTitle as UICardTitle,
} from "@/app/components/ui/card";

function Card({ className, ...props }: React.ComponentProps<typeof UICard>) {
  return (
    <UICard
      className={cn(
        "block min-w-0 overflow-visible rounded-[22px] border border-(--border) bg-(--background) p-5 text-base ring-0 sm:p-6",
        className,
      )}
      {...props}
    />
  );
}

function CardHeader({
  className,
  ...props
}: React.ComponentProps<typeof UICardHeader>) {
  return <UICardHeader className={cn("mb-5 px-0", className)} {...props} />;
}

function CardTitle({
  className,
  ...props
}: React.ComponentProps<typeof UICardTitle>) {
  return (
    <UICardTitle
      className={cn(
        "text-base leading-snug font-medium text-black dark:text-white",
        className,
      )}
      {...props}
    />
  );
}

function CardContent({
  className,
  ...props
}: React.ComponentProps<typeof UICardContent>) {
  return <UICardContent className={cn("px-0", className)} {...props} />;
}

function CardFooter({
  className,
  ...props
}: React.ComponentProps<typeof UICardFooter>) {
  return (
    <UICardFooter
      className={cn("mt-6 justify-between border-t px-0", className)}
      {...props}
    />
  );
}

export default Card;
export { CardHeader, CardTitle, CardContent, CardFooter };
