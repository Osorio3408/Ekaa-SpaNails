"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { formatDateLong, formatDuration, formatMoney, formatTime } from "@/lib/time";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function BookingFlow({ services, salonName, reschedule }) {
  const router = useRouter();
  const [step, setStep] = useState(reschedule?.serviceId ? 2 : 1);
  const [service, setService] = useState(services.find((s) => s.id === reschedule?.serviceId) || null);
  const [days, setDays] = useState(null);
  const [date, setDate] = useState(null);
  const [min, setMin] = useState(null);
  const [name, setName] = useState(reschedule?.name || "");
  const [phone, setPhone] = useState(reschedule?.phone || "");
  const [notes, setNotes] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!service) return;
    setDays(null);
    setDate(null);
    setMin(null);
    fetch(`/api/availability?serviceId=${service.id}`)
      .then((r) => r.json())
      .then((d) => setDays(d.days || {}))
      .catch(() => setDays({}));
  }, [service]);

  const dayKeys = useMemo(() => (days ? Object.keys(days).sort() : []), [days]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceId: service.id,
        date,
        min,
        name,
        phone,
        notes,
        website,
        rescheduleToken: reschedule?.token,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "No se pudo agendar. Intenta de nuevo.");
      if (data.error?.includes("horario")) setStep(2);
      return;
    }
    router.push(`/cita/${data.token}?nueva=1`);
  }

  const Steps = () => (
    <div className="mb-6 flex items-center gap-2">
      {[1, 2, 3].map((n) => (
        <div key={n} className={`h-1.5 flex-1 rounded-full ${n <= step ? "bg-primary" : "bg-primary/15"}`} />
      ))}
    </div>
  );

  return (
    <main className="mx-auto max-w-md px-5 pb-16 pt-6 md:max-w-xl md:pt-12">
      <div className="mb-4 flex items-center justify-between">
        {step > 1 && !(reschedule?.serviceId && step === 2) ? (
          <button onClick={() => setStep(step - 1)} className="text-sm font-semibold text-primary">
            ← Atrás
          </button>
        ) : (
          <Link href="/" className="text-sm font-semibold text-primary">
            ← Inicio
          </Link>
        )}
        <span className="font-serif text-lg text-primary">{salonName}</span>
      </div>
      <Steps />
      {reschedule && <p className="mb-4 rounded-2xl bg-gold/15 p-3 text-sm">Elige el nuevo horario para tu cita. La anterior se cancelará al confirmar.</p>}

      {step === 1 && (
        <section className="space-y-3">
          <h1 className="font-serif text-2xl">¿Qué te hacemos hoy?</h1>
          {services.map((s) => (
            <button
              key={s.id}
              onClick={() => {
                setService(s);
                setStep(2);
              }}
              className="card w-full text-left transition active:scale-[0.99]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{s.name}</p>
                  {s.description && <p className="mt-0.5 text-sm text-ink/60">{s.description}</p>}
                  <p className="mt-1 text-xs text-ink/50">{formatDuration(s.durationMin)}</p>
                </div>
                <p className="whitespace-nowrap font-semibold text-primary">{formatMoney(s.price)}</p>
              </div>
            </button>
          ))}
        </section>
      )}

      {step === 2 && service && (
        <section>
          <h1 className="font-serif text-2xl">Elige día y hora</h1>
          <p className="mt-1 text-sm text-ink/60">
            {service.name} · {formatDuration(service.durationMin)}
          </p>

          {days === null && (
            <div className="mt-5" aria-busy="true">
              <div className="flex gap-2">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-[84px] w-16 shrink-0" />
                ))}
              </div>
              <div className="mt-6 grid grid-cols-3 gap-2">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-12" />
                ))}
              </div>
            </div>
          )}
          {days && dayKeys.length === 0 && (
            <p className="card mt-6 text-center text-ink/70">No hay horarios disponibles por ahora. Escríbenos por WhatsApp.</p>
          )}

          {days && dayKeys.length > 0 && (
            <>
              <div className="-mx-5 mt-5 flex gap-2 overflow-x-auto px-5 pb-2">
                {dayKeys.map((d) => {
                  const dt = new Date(d + "T12:00:00Z");
                  const active = d === date;
                  return (
                    <button
                      key={d}
                      onClick={() => {
                        setDate(d);
                        setMin(null);
                      }}
                      className={`flex min-w-[64px] flex-col items-center rounded-2xl px-3 py-3 ring-1 transition ${
                        active ? "bg-primary text-white ring-primary shadow-soft" : "bg-white ring-primary/20"
                      }`}
                    >
                      <span className="text-xs uppercase">
                        {dt.toLocaleDateString("es-CO", { weekday: "short", timeZone: "UTC" }).replace(".", "")}
                      </span>
                      <span className="text-xl font-semibold">{dt.getUTCDate()}</span>
                      <span className="text-xs">
                        {dt.toLocaleDateString("es-CO", { month: "short", timeZone: "UTC" }).replace(".", "")}
                      </span>
                    </button>
                  );
                })}
              </div>

              {date && (
                <div className="mt-5">
                  <p className="mb-2 text-sm font-medium">{formatDateLong(date)}</p>
                  <div className="grid grid-cols-3 gap-2 md:grid-cols-4">
                    {days[date].map((m) => (
                      <button
                        key={m}
                        onClick={() => setMin(m)}
                        className={`min-h-[48px] rounded-2xl text-sm font-semibold ring-1 transition ${
                          m === min ? "bg-primary text-white ring-primary shadow-soft" : "bg-white ring-primary/20"
                        }`}
                      >
                        {formatTime(m)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
              <button className="btn mt-6 w-full" disabled={min === null} onClick={() => setStep(3)}>
                Continuar
              </button>
            </>
          )}
        </section>
      )}

      {step === 3 && service && date !== null && min !== null && (
        <form onSubmit={submit} className="space-y-4">
          <h1 className="font-serif text-2xl">Tus datos</h1>
          <div className="card text-sm">
            <p className="font-semibold">{service.name}</p>
            <p className="text-ink/70">
              {formatDateLong(date)} · {formatTime(min)}
            </p>
            <p className="text-ink/70">
              {formatDuration(service.durationMin)} · {formatMoney(service.price)}
            </p>
          </div>
          <div>
            <label className="label" htmlFor="name">Nombre</label>
            <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
          </div>
          <div>
            <label className="label" htmlFor="phone">Celular (WhatsApp)</label>
            <input id="phone" className="input" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required autoComplete="tel" placeholder="300 123 4567" />
          </div>
          <div>
            <label className="label" htmlFor="notes">Notas (opcional)</label>
            <textarea id="notes" className="input py-3" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Diseño, color, retiro de uñas previo…" />
          </div>
          <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button className="w-full" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            {busy ? "Agendando…" : "Confirmar cita"}
          </Button>
        </form>
      )}
    </main>
  );
}
