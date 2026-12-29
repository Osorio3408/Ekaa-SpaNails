"use client";

import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// Abre WhatsApp con un mensaje listo y, al mismo tiempo, guarda una acción en el panel
// (por ejemplo: confirmar la cita y avisarle a la clienta, o registrar que se le enviaron los términos).
// WhatsApp se abre primero porque los navegadores bloquean ventanas abiertas después de esperar al servidor.
export default function WaActionButton({ url, action, fields = {}, children, variant = "outline", size = "xs" }) {
  const [pending, start] = useTransition();
  function onClick() {
    if (url) window.open(url, "_blank");
    const fd = new FormData();
    for (const [k, v] of Object.entries(fields)) fd.set(k, String(v));
    start(() => action(fd));
  }
  return (
    <Button type="button" size={size} variant={variant} onClick={onClick} disabled={pending}>
      {pending && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  );
}
