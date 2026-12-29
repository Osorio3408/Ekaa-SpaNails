"use client";

import { useState } from "react";
import { useFormState } from "react-dom";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/submit-button";

const fmtDur = (m) => {
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h ? (r ? `${h} h ${r} min` : `${h} h`) : `${r} min`;
};
const clock = (m) => {
  const h = Math.floor(m / 60) % 24;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m % 60).padStart(2, "0")} ${h >= 12 ? "p. m." : "a. m."}`;
};

// Formulario de cita del panel: sirve para crear (createManualAppointment) y para editar (editAppointment).
export default function ManualForm({ services, action, initial = {}, submitLabel = "Guardar cita", clients = [] }) {
  const [state, formAction] = useFormState(action, null);
  const [name, setName] = useState(initial.name || "");
  const [phone, setPhone] = useState(initial.phone || "");
  const [ids, setIds] = useState(initial.serviceIds || []);
  const [time, setTime] = useState(initial.time || "09:00");
  const total = ids.reduce((t, id) => t + (services.find((s) => s.id === id)?.durationMin || 0), 0);
  const [hh, mm] = time.split(":").map(Number);
  const startMin = Number.isFinite(hh) ? hh * 60 + (mm || 0) : null;

  const toggle = (id) => setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  return (
    <form action={formAction} className="card mt-4 space-y-4">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <fieldset>
        <legend className="mb-1.5 block text-sm font-medium text-ink/75">Servicios (uno o varios)</legend>
        <div className="space-y-2">
          {services.map((s) => {
            const on = ids.includes(s.id);
            return (
              <label
                key={s.id}
                className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition ${on ? "border-primary bg-primary/5" : "border-input bg-white"}`}
              >
                <input type="checkbox" name="serviceIds" value={s.id} checked={on} onChange={() => toggle(s.id)} className="h-5 w-5 shrink-0 accent-primary" />
                <span className="min-w-0 flex-1 font-medium">
                  {s.name}
                  {s.isExtra && <span className="ml-1 text-xs font-normal text-ink/55">(extra)</span>}
                  {!s.active && <span className="ml-1 text-xs font-normal text-ink/55">(oculto)</span>}
                </span>
                <span className="shrink-0 text-xs text-ink/55">{fmtDur(s.durationMin)}</span>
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
          <Input type="date" name="date" defaultValue={initial.date} required />
        </div>
        <div>
          <Label>Hora</Label>
          <Input type="time" name="time" value={time} onChange={(e) => setTime(e.target.value)} step={900} required />
        </div>
      </div>
      {ids.length > 0 && startMin != null && (
        <p className="-mt-2 rounded-2xl bg-primary/5 px-4 py-2.5 text-sm text-ink/70">
          La cita iría de <span className="font-semibold text-ink">{clock(startMin)}</span> a{" "}
          <span className="font-semibold text-ink">{clock(startMin + total)}</span> ({fmtDur(total)}). Se revisa contra la agenda al guardar.
        </p>
      )}
      <div>
        <Label>Nombre</Label>
        <Input
          name="name"
          value={name}
          onChange={(e) => {
            const v = e.target.value;
            setName(v);
            // Si coincide con una clienta conocida, se llena su celular
            const c = clients.find((x) => x.name.toLowerCase() === v.trim().toLowerCase());
            if (c && !phone) setPhone(c.phone);
          }}
          list={clients.length ? "clientas-conocidas" : undefined}
          autoComplete="off"
          required
        />
        {clients.length > 0 && (
          <datalist id="clientas-conocidas">
            {clients.map((c) => (
              <option key={c.phone} value={c.name}>
                {c.phone}
              </option>
            ))}
          </datalist>
        )}
      </div>
      <div>
        <Label>Celular</Label>
        <Input name="phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
      </div>
      <div>
        <Label>Notas</Label>
        <Input name="notes" defaultValue={initial.notes} />
      </div>
      {state?.error && (
        <div className="space-y-3 rounded-2xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200" role="alert">
          <p>{state.error}</p>
          {state.needsForce && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-white p-3 text-ink/80 ring-1 ring-red-200">
              <input type="checkbox" name="force" className="mt-0.5 h-5 w-5 shrink-0 accent-primary" />
              <span>
                <span className="font-semibold">Agendar de todas formas</span>
                <span className="block text-xs text-ink/60">Solo si vas a atender en ese horario. Las citas que se cruzan con otra cita nunca se permiten.</span>
              </span>
            </label>
          )}
        </div>
      )}
      <SubmitButton className="w-full" pendingText="Guardando…" disabled={!ids.length}>
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
