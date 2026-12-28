"use client";

import { useState } from "react";
import { Check, Link2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";

// Botones para pedir la reseña después de la cita: copiar el enlace o enviarlo por WhatsApp.
export default function ReviewLink({ reviewToken, phone, clientName, salonName }) {
  const [copied, setCopied] = useState(false);
  const url = () => `${window.location.origin}/resena/${reviewToken}`;
  const firstName = clientName.trim().split(/\s+/)[0];

  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
    } catch {
      // Respaldo para navegadores que bloquean el portapapeles
      window.prompt("Copia este enlace:", url());
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function whatsapp() {
    const text = `Hola ${firstName} 💅 ¡Gracias por visitarnos en ${salonName}! Si quieres, nos encantaría saber cómo te fue. Dejar tu reseña toma menos de un minuto: ${url()}`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, "_blank");
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-gold/10 p-2">
      <span className="flex items-center gap-1 pl-1 text-xs font-semibold text-ink/70">
        <Star className="h-3.5 w-3.5 fill-gold text-gold" /> Reseña
      </span>
      <Button type="button" size="xs" variant="outline" onClick={copy}>
        {copied ? <Check /> : <Link2 />} {copied ? "Copiado" : "Copiar enlace"}
      </Button>
      <Button type="button" size="xs" onClick={whatsapp}>
        Enviar por WhatsApp
      </Button>
    </div>
  );
}
