"use client";

import { useEffect, useRef } from "react";
import { useFormState } from "react-dom";
import { addClosure } from "../../actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/submit-button";
import { formatDateShort, formatTime } from "@/lib/time";

const wa = (phone, text) => `https://wa.me/${String(phone).replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;

// Formulario de bloqueo (día completo o unas horas). Valida las horas y, si ya había citas
// en ese rango, las muestra con un botón para avisarle a cada clienta por WhatsApp.
// `quickDate`: versión corta para la agenda (un solo día, horas obligatorias).
export default function ClosureForm({ today, quickDate = null, salonName = "", base = "" }) {
  const [state, action] = useFormState(addClosure, null);
  const form = useRef(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);

  return (
    <div className="space-y-3">
      <form ref={form} action={action} className={quickDate ? "space-y-3" : "card space-y-3"}>
        {quickDate ? (
          <>
            <input type="hidden" name="startDate" value={quickDate} />
            <input type="hidden" name="endDate" value={quickDate} />
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              <Input type="time" name="startTime" defaultValue="12:00" required aria-label="Desde" />
              <span className="text-ink/55">–</span>
              <Input type="time" name="endTime" defaultValue="13:00" required aria-label="Hasta" />
            </div>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0">
            <div>
              <Label>Desde</Label>
              <Input type="date" name="startDate" min={today} required />
            </div>
            <div>
              <Label>Hasta (opcional)</Label>
              <Input type="date" name="endDate" min={today} />
            </div>
            <div>
              <Label>Hora inicio</Label>
              <Input type="time" name="startTime" />
            </div>
            <div>
              <Label>Hora fin</Label>
              <Input type="time" name="endTime" />
            </div>
            <p className="col-span-2 text-xs text-ink/60">Deja las horas vacías para bloquear el día completo.</p>
          </div>
        )}
        <Input name="reason" placeholder="Motivo (opcional)" />
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state?.ok && !state.affected?.length && <p className="text-sm text-emerald-700">Bloqueo agregado ✓</p>}
        <SubmitButton size={quickDate ? "sm" : "default"} className="w-full" pendingText="Bloqueando…">
          {quickDate ? "Bloquear" : "Agregar bloqueo"}
        </SubmitButton>
      </form>

      {state?.affected?.length > 0 && (
        <div className="rounded-2xl bg-amber-50 p-3 text-sm ring-1 ring-amber-200">
          <p className="font-semibold text-amber-900">Bloqueo agregado, pero hay {state.affected.length} cita(s) en ese horario:</p>
          <p className="text-xs text-amber-900/80">El bloqueo no las cancela. Avísale a cada clienta para reprogramar.</p>
          <ul className="mt-2 space-y-2">
            {state.affected.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <b>{a.name}</b> · {formatDateShort(a.date)} {formatTime(a.min)}
                </span>
                <a
                  href={wa(
                    a.phone,
                    `Hola ${a.name.split(" ")[0]}, te escribimos de ${salonName}. Tuvimos un imprevisto y necesitamos mover tu cita del ${formatDateShort(a.date)} a las ${formatTime(a.min)}. Puedes elegir otra hora aquí: ${base}/reservar?reagendar=${a.token} o responder este mensaje.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-primary/30"
                >
                  Avisar por WhatsApp
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
