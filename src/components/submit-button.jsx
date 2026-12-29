"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// Botón para formularios con server actions: muestra un indicador mientras se procesa.
// `confirm`: texto de confirmación antes de enviar (para borrar cosas sin poder deshacer).
export function SubmitButton({ children, pendingText, variant, size, className, formAction, formNoValidate, disabled, confirm, onClick, ...props }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant={variant}
      size={size}
      className={className}
      formAction={formAction}
      formNoValidate={formNoValidate}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
      {...props}
      disabled={pending || disabled}
    >
      {pending && <Loader2 className="animate-spin" />}
      {pending && pendingText ? pendingText : children}
    </Button>
  );
}
