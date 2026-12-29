"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

// Pantalla amable cuando algo falla. El error se guarda en Ajustes → Errores recientes.
export default function Error({ error, reset }) {
  useEffect(() => {
    fetch("/api/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: error?.message || "Error", stack: error?.stack, digest: error?.digest, path: location.pathname }),
      keepalive: true,
    }).catch(() => {});
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[70svh] max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="font-serif text-3xl">Algo salió mal</h1>
      <p className="mt-2 text-sm text-ink/65">Fue un error de nuestra parte. Intenta de nuevo; si sigue pasando, escríbenos por WhatsApp.</p>
      <div className="mt-6 flex w-full flex-col gap-3">
        <Button size="lg" onClick={() => reset()}>
          <RotateCcw /> Intentar de nuevo
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/">Ir al inicio</Link>
        </Button>
      </div>
    </main>
  );
}
