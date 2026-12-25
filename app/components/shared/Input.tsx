/**
 * App text field: the shadcn Field, Input and InputGroup behind one prop list.
 */

import * as React from "react";
import { cn } from "cn";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/app/components/ui/field";
import { Input as UIInput } from "@/app/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/app/components/ui/input-group";

interface InputProps extends React.ComponentProps<"input"> {
  label?: string;
  error?: string;
  helperText?: string;
  leadingIcon?: React.ReactNode;
  /** Same shape, height and width as a large button, for sign-in style forms. */
  pill?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, leadingIcon, pill, className, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const control = {
      ...props,
      ref,
      id: inputId,
      "aria-invalid": error ? true : props["aria-invalid"],
    };

    return (
      <Field data-invalid={error ? true : undefined} className={cn("gap-2", !pill && "p-1")}>
        {label && <FieldLabel htmlFor={inputId}>{label}</FieldLabel>}
        {leadingIcon ? (
          <InputGroup className={cn(pill && "h-11 rounded-full")}>
            <InputGroupAddon className={cn(pill && "pl-4")}>
              {leadingIcon}
            </InputGroupAddon>
            {/* The long transition keeps the browser's autofill colour from
                painting a square block inside the pill. */}
            <InputGroupInput
              {...control}
              className={cn(
                pill &&
                  "rounded-r-full pr-4 autofill:[-webkit-text-fill-color:var(--foreground)] autofill:[transition:background-color_99999s]",
                className,
              )}
            />
          </InputGroup>
        ) : (
          <UIInput
            {...control}
            className={cn(pill && "h-11 rounded-full px-4", className)}
          />
        )}
        {error ? (
          <FieldError>{error}</FieldError>
        ) : (
          helperText && <FieldDescription>{helperText}</FieldDescription>
        )}
      </Field>
    );
  },
);
Input.displayName = "Input";

export default Input;
export const InputWithRef = Input;
