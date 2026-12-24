/**
 * App button: the shadcn Button plus a loading state.
 */

import * as React from "react";
import { Button as UIButton, buttonVariants } from "@/app/components/ui/button";
import { Spinner } from "@/app/components/ui/spinner";

export interface ButtonProps extends React.ComponentProps<typeof UIButton> {
  isLoading?: boolean;
}

export default function Button({
  isLoading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <UIButton disabled={disabled || isLoading} {...props}>
      {isLoading ? (
        <>
          <Spinner data-icon="inline-start" />
          Loading...
        </>
      ) : (
        children
      )}
    </UIButton>
  );
}

export { buttonVariants };
