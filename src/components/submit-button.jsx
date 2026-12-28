"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// Botón para formularios con server actions: muestra un indicador mientras se procesa.
export function SubmitButton({ children, pendingText, variant, size, className, formAction, formNoValidate, ...props }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant={variant}
      size={size}
      className={className}
      disabled={pending}
      formAction={formAction}
      formNoValidate={formNoValidate}
      {...props}
    >
      {pending && <Loader2 className="animate-spin" />}
      {pending && pendingText ? pendingText : children}
    </Button>
  );
}
