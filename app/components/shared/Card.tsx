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
      className={cn("block overflow-visible p-6 text-base", className)}
      {...props}
    />
  );
}

function CardHeader({
  className,
  ...props
}: React.ComponentProps<typeof UICardHeader>) {
  return (
    <UICardHeader className={cn("mb-6 border-b px-0", className)} {...props} />
  );
}

function CardTitle({
  className,
  ...props
}: React.ComponentProps<typeof UICardTitle>) {
  return (
    <UICardTitle
      className={cn("text-lg leading-none font-semibold", className)}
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
