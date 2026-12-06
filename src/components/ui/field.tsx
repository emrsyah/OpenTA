import type * as React from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * Field anatomy (board 05a): label 13/500 ink-11, 6px, control, 6px, hint or error 12/16.
 * "(opsional)" sits on the label in 12 ink-10. No asterisks.
 * Error: the control gets `aria-invalid` (1px danger ring) and the message replaces the hint.
 * Validate on blur and on submit.
 */
function Field({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="field"
      className={cn("flex flex-col gap-1.5", className)}
      {...props}
    />
  );
}

function FieldLabel({
  optional,
  children,
  ...props
}: React.ComponentProps<typeof Label> & { optional?: boolean }) {
  return (
    <Label {...props}>
      {children}
      {optional && (
        <span className="text-tag font-normal text-ink-10">(opsional)</span>
      )}
    </Label>
  );
}

function FieldHint({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="field-hint"
      className={cn("text-tag text-ink-10", className)}
      {...props}
    />
  );
}

function FieldError({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="field-error"
      role="alert"
      className={cn("text-tag text-danger-ink", className)}
      {...props}
    />
  );
}

export { Field, FieldError, FieldHint, FieldLabel };
