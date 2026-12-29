"use client";

import { useState } from "react";
import { useFormState } from "react-dom";
import { createManualAppointment } from "../../../actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/submit-button";

const fmtDur = (m) => {
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h ? (r ? `${h} h ${r} min` : `${h} h`) : `${r} min`;
};

export default function ManualForm({ services, date }) {
  const [state, action] = useFormState(createManualAppointment, null);
  const [ids, setIds] = useState([]);
  const total = ids.reduce((t, id) => t + (services.find((s) => s.id === id)?.durationMin || 0), 0);

  return (
    <form action={action} className="card mt-4 space-y-4">
      <fieldset>
        <legend className="mb-1.5 block text-sm font-medium text-ink/75">Servicios (uno o varios)</legend>
        <div className="space-y-2">
          {services.map((s) => {
            const on = ids.includes(s.id);
            return (
              <label
                key={s.id}
                className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition ${
                  on ? "border-primary bg-primary/5" : "border-input bg-white"
                }`}
              >
                <input
                  type="checkbox"
                  name="serviceIds"
                  value={s.id}
                  checked={on}
                  onChange={() => setIds((cur) => (on ? cur.filter((x) => x !== s.id) : [...cur, s.id]))}
                  className="h-5 w-5 shrink-0 accent-primary"
                />
                <span className="min-w-0 flex-1 font-medium">{s.name}</span>
                <span className="shrink-0 text-xs text-ink/50">{fmtDur(s.durationMin)}</span>
              </label>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-ink/60">
          {ids.length ? (
            <>
              Duración total: <span className="font-semibold text-ink/80">{fmtDur(total)}</span>
            </>
          ) : (
            "Marca al menos un servicio."
          )}
        </p>
      </fieldset>
      <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0">
        <div>
          <Label>Fecha</Label>
          <Input type="date" name="date" defaultValue={date} required />
        </div>
        <div>
          <Label>Hora</Label>
          <Input type="time" name="time" defaultValue="09:00" step={900} required />
        </div>
      </div>
      <div>
        <Label>Nombre</Label>
        <Input name="name" required />
      </div>
      <div>
        <Label>Celular</Label>
        <Input name="phone" type="tel" inputMode="tel" required />
      </div>
      <div>
        <Label>Notas</Label>
        <Input name="notes" />
      </div>
      {state?.error && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">{state.error}</p>}
      <SubmitButton className="w-full" pendingText="Guardando…" disabled={!ids.length}>
        Guardar cita
      </SubmitButton>
    </form>
  );
}
