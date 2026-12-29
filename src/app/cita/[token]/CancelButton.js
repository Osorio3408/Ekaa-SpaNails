"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const REASONS = ["Tengo un imprevisto", "Me enfermé", "Encontré otra fecha mejor", "Otro"];

// Solo se muestra cuando aún se puede cancelar desde el enlace (con la anticipación mínima).
export default function CancelButton({ token, depositReceived = false, cancelLimitHrs = 12 }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");

  async function cancel() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/appointments/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, reason }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || "No se pudo cancelar.");
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && setOpen(v)}>
      <DialogTrigger asChild>
        <Button variant="danger" className="w-full">
          <X /> Cancelar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>¿Cancelar tu cita?</DialogTitle>
          <DialogDescription>
            Estás cancelando con más de {cancelLimitHrs} horas de anticipación.{" "}
            {depositReceived
              ? "No pierdes tu abono: escríbenos por WhatsApp para pedir la devolución. Si prefieres otra fecha, usa “Cambiar” y el abono pasa a la nueva cita."
              : "Si prefieres otra fecha, usa “Cambiar” en lugar de cancelar."}
          </DialogDescription>
        </DialogHeader>
        <div>
          <p className="mb-2 text-sm font-semibold">¿Nos cuentas por qué? (opcional)</p>
          <div className="flex flex-wrap gap-2">
            {REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(reason === r ? "" : r)}
                className={`rounded-full px-3 py-1.5 text-sm ring-1 transition ${reason === r ? "bg-primary text-white ring-primary" : "bg-white text-ink/70 ring-primary/20"}`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        {error && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">{error}</p>}
        <div className="mt-2 grid gap-3 pb-[env(safe-area-inset-bottom)]">
          <Button variant="destructive" size="lg" onClick={cancel} disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            {busy ? "Cancelando…" : "Sí, cancelar cita"}
          </Button>
          <Button variant="outline" size="lg" onClick={() => setOpen(false)} disabled={busy}>
            No, mantener mi cita
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
