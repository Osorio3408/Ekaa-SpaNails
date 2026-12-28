"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CancelButton({ token }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function cancel() {
    if (!confirm("¿Seguro que quieres cancelar tu cita?")) return;
    setBusy(true);
    const res = await fetch("/api/appointments/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || "No se pudo cancelar.");
    router.refresh();
  }

  return (
    <div>
      <Button onClick={cancel} disabled={busy} variant="danger" className="w-full">
        {busy && <Loader2 className="animate-spin" />}
        {busy ? "Cancelando…" : "Cancelar cita"}
      </Button>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
