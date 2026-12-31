"use client";

import { useEffect, useState } from "react";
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
  const [date, setDate] = useState(initial.date || "");
  const [free, setFree] = useState(null); // horas en que caben los servicios elegidos ese día
  const [freeBusy, setFreeBusy] = useState(false);

  // Cada vez que cambian los servicios o el día, se consultan las horas en que caben TODOS seguidos
  // (sin cruzar otras citas, bloqueos ni descansos). Así sabes qué ofrecerle a la clienta.
  useEffect(() => {
    if (!ids.length || !date) return setFree(null);
    const ctrl = new AbortController();
    setFreeBusy(true);
    const q = new URLSearchParams({ fecha: date, serviceIds: ids.join(",") });
    if (initial.id) q.set("excluir", String(initial.id));
    fetch(`/api/admin/horas?${q}`, { signal: ctrl.signal, cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setFree(Array.isArray(d.starts) ? d.starts : null))
      .catch(() => {})
      .finally(() => setFreeBusy(false));
    return () => ctrl.abort();
  }, [ids.join(","), date, initial.id]);

  // Si el servidor rechazó la hora, trae sus sugerencias
  useEffect(() => {
    if (state?.suggestions) setFree(state.suggestions);
  }, [state?.nonce]);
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
          <Input type="date" name="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>
        <div>
          <Label>Hora</Label>
          <Input type="time" name="time" value={time} onChange={(e) => setTime(e.target.value)} step={900} required />
        </div>
      </div>
      {ids.length > 0 && startMin != null && (
        <p
          className={`-mt-2 rounded-2xl px-4 py-2.5 text-sm ${
            free && !free.includes(startMin) ? "bg-amber-50 text-amber-900 ring-1 ring-amber-200" : "bg-primary/5 text-ink/70"
          }`}
        >
          La cita iría de <span className="font-semibold">{clock(startMin)}</span> a <span className="font-semibold">{clock(startMin + total)}</span> (
          {fmtDur(total)}).{" "}
          {free && !free.includes(startMin)
            ? "A esa hora no caben estos servicios juntos: se cruzaría con otra cita, un bloqueo, un descanso o el cierre. Elige una de las horas libres."
            : free
            ? "Esa hora está libre ✓"
            : "Se revisa contra la agenda al guardar."}
        </p>
      )}
      {ids.length > 0 && date && (
        <div className="-mt-1">
          <p className="mb-1.5 text-xs font-semibold text-ink/70">
            {freeBusy ? "Buscando horas libres…" : free?.length ? `Horas en que caben estos servicios (${fmtDur(total)}):` : free ? "Ese día no hay ninguna hora en la que quepan estos servicios juntos." : ""}
          </p>
          {free?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {free.map((m) => {
                const hhmm = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
                const on = startMin === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTime(hhmm)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${on ? "bg-primary text-white ring-primary" : "bg-white text-primary ring-primary/30"}`}
                  >
                    {clock(m)}
                  </button>
                );
              })}
            </div>
          )}
        </div>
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
                <span className="block text-xs text-ink/60">
                  Solo para atender fuera de tu horario o en un día libre. Nunca se permite cruzar otra cita, un bloqueo ni un descanso.
                </span>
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
