/**
 * App text area: the shadcn Field and Textarea behind one prop list.
 */

import * as React from "react";
import { Field, FieldLabel } from "@/app/components/ui/field";
import { Textarea as UITextarea } from "@/app/components/ui/textarea";

export interface TextareaProps extends React.ComponentProps<"textarea"> {
  label?: string;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, id, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id ?? generatedId;

    return (
      <Field className="gap-2 p-1">
        {label && <FieldLabel htmlFor={textareaId}>{label}</FieldLabel>}
        <UITextarea ref={ref} id={textareaId} {...props} />
      </Field>
    );
  },
);
Textarea.displayName = "Textarea";

export default Textarea;
