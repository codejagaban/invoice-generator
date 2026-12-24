/**
 * App text field: the shadcn Field, Input and InputGroup behind one prop list.
 */

import * as React from "react";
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
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, leadingIcon, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const control = {
      ...props,
      ref,
      id: inputId,
      "aria-invalid": error ? true : props["aria-invalid"],
    };

    return (
      <Field data-invalid={error ? true : undefined} className="gap-2 p-1">
        {label && <FieldLabel htmlFor={inputId}>{label}</FieldLabel>}
        {leadingIcon ? (
          <InputGroup>
            <InputGroupAddon>{leadingIcon}</InputGroupAddon>
            <InputGroupInput {...control} />
          </InputGroup>
        ) : (
          <UIInput {...control} />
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
