"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export default function CancelButton({ token }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function cancel() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/appointments/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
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
            Si cancelas con la anticipación permitida, puedes pedir la devolución de tu abono por WhatsApp. Si prefieres otra fecha, usa “Cambiar” y
            tu abono pasa a la nueva cita.
          </DialogDescription>
        </DialogHeader>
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
