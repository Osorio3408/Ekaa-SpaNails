"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { setStatus } from "../../actions";
import { Button } from "@/components/ui/button";

const REASONS = ["La clienta lo pidió", "Imprevisto del estudio", "No llegó el abono", "Otro"];

// Botones de estado de una cita: piden confirmación para no marcar algo por error,
// y al cancelar preguntan el motivo y permiten avisarle a la clienta por WhatsApp.
export default function StatusActions({ id, open, waCancelUrl }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [other, setOther] = useState("");

  function run(status, { confirmText, extra = {}, wa } = {}) {
    if (confirmText && !window.confirm(confirmText)) return;
    if (wa) window.open(wa, "_blank"); // antes de esperar al servidor, o el navegador lo bloquea
    setError("");
    const fd = new FormData();
    fd.set("id", String(id));
    fd.set("status", status);
    for (const [k, v] of Object.entries(extra)) fd.set(k, v);
    start(async () => {
      const r = await setStatus(fd);
      if (r?.error) setError(r.error);
      else setCancelling(false);
    });
  }

  const finalReason = reason === "Otro" ? other.trim() || "Otro" : reason;

  if (!open) {
    return (
      <>
        <Button type="button" size="xs" variant="outline" disabled={pending} onClick={() => run("CONFIRMED", { confirmText: "¿Reactivar esta cita? Volverá a ocupar su horario." })}>
          {pending && <Loader2 className="animate-spin" />} Reactivar
        </Button>
        {error && <p className="basis-full text-xs text-red-600">{error}</p>}
      </>
    );
  }

  return (
    <>
      <Button type="button" size="xs" variant="outline" disabled={pending} onClick={() => run("DONE", { confirmText: "¿Marcar la cita como realizada?" })}>
        Realizada
      </Button>
      <Button
        type="button"
        size="xs"
        variant="outline"
        disabled={pending}
        onClick={() => run("NOSHOW", { confirmText: "¿Marcar que la clienta no asistió? Según los términos, pierde el abono." })}
      >
        No asistió
      </Button>
      <Button type="button" size="xs" variant="danger" disabled={pending} onClick={() => setCancelling((v) => !v)}>
        Cancelar
      </Button>
      {pending && <Loader2 className="h-4 w-4 animate-spin self-center text-primary" />}

      {cancelling && (
        <div className="basis-full space-y-2 rounded-2xl bg-red-50 p-3 text-sm ring-1 ring-red-200">
          <p className="font-semibold text-red-800">¿Por qué se cancela?</p>
          <div className="flex flex-wrap gap-1.5">
            {REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={`rounded-full px-2.5 py-1 text-xs ring-1 ${reason === r ? "bg-red-600 text-white ring-red-600" : "bg-white text-ink/70 ring-red-200"}`}
              >
                {r}
              </button>
            ))}
          </div>
          {reason === "Otro" && (
            <input
              value={other}
              onChange={(e) => setOther(e.target.value)}
              maxLength={120}
              placeholder="Escribe el motivo"
              className="h-9 w-full rounded-xl border border-red-200 bg-white px-3 text-sm"
            />
          )}
          <div className="flex flex-wrap gap-2">
            {waCancelUrl && (
              <Button
                type="button"
                size="xs"
                variant="danger"
                disabled={pending}
                onClick={() => run("CANCELLED", { extra: { reason: finalReason }, wa: waCancelUrl })}
              >
                Cancelar y avisar por WhatsApp
              </Button>
            )}
            <Button type="button" size="xs" variant="outline" disabled={pending} onClick={() => run("CANCELLED", { extra: { reason: finalReason } })}>
              Solo cancelar
            </Button>
            <button type="button" onClick={() => setCancelling(false)} className="text-xs text-ink/60">
              No cancelar
            </button>
          </div>
        </div>
      )}
      {error && <p className="basis-full text-xs text-red-600">{error}</p>}
    </>
  );
}
