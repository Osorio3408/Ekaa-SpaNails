"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarCheck, Check, Clock, Loader2, Sparkles } from "lucide-react";
import { formatDateLong, formatDuration, formatMoney, formatTime } from "@/lib/time";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import DayPicker from "./DayPicker";

const STEPS = ["Servicio", "Día y hora", "Tus datos"];

export default function BookingFlow({
  services,
  salonName,
  logoImage,
  reschedule,
  rescheduleBlocked,
  cancelLimitHrs = 12,
  lateToleranceMin = 10,
}) {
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
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [photoConsent, setPhotoConsent] = useState(false);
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

  // Al cambiar de paso, vuelve arriba (en celular el paso anterior queda abajo)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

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
        acceptTerms,
        photoConsent,
        rescheduleToken: reschedule?.token,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBusy(false);
      setError(data.error || "No se pudo agendar. Intenta de nuevo.");
      if (data.error?.includes("horario")) setStep(2);
      return;
    }
    router.push(`/cita/${data.token}?nueva=1`);
  }

  const canGoBack = step > 1 && !(reschedule?.serviceId && step === 2);

  return (
    <main className="mx-auto max-w-md px-5 pb-32 pt-5 md:max-w-xl md:pb-16 md:pt-10">
      {/* Encabezado: volver + logo */}
      <header className="mb-5 flex items-center justify-between">
        {canGoBack ? (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            className="flex h-10 items-center gap-1.5 rounded-full pr-3 text-sm font-semibold text-primary"
          >
            <ArrowLeft className="h-4 w-4" /> Atrás
          </button>
        ) : (
          <Link href="/" className="flex h-10 items-center gap-1.5 rounded-full pr-3 text-sm font-semibold text-primary">
            <ArrowLeft className="h-4 w-4" /> Inicio
          </Link>
        )}
        <Link href="/" aria-label={salonName}>
          {logoImage ? (
            <img src={logoImage} alt={salonName} className="h-9 w-auto" />
          ) : (
            <span className="font-serif text-lg text-primary">{salonName}</span>
          )}
        </Link>
      </header>

      {/* Pasos */}
      <ol className="mb-6 grid grid-cols-3 gap-2" aria-label="Pasos de la reserva">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const done = n < step;
          const current = n === step;
          return (
            <li key={label} className="flex flex-col gap-1.5" aria-current={current ? "step" : undefined}>
              <span className={`h-1.5 rounded-full transition-colors ${n <= step ? "bg-primary" : "bg-primary/15"}`} />
              <span className={`flex items-center gap-1 text-[11px] font-semibold ${current ? "text-primary" : done ? "text-ink/60" : "text-ink/35"}`}>
                {done && <Check className="h-3 w-3" />}
                {label}
              </span>
            </li>
          );
        })}
      </ol>

      {reschedule && (
        <p className="mb-4 rounded-2xl bg-gold/15 p-3 text-sm">
          Elige el nuevo horario para tu cita. La anterior se cancelará al confirmar y tu abono pasará a la nueva cita.
        </p>
      )}
      {rescheduleBlocked && (
        <p className="mb-4 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
          Tu cita es en menos de {cancelLimitHrs} horas, así que ya no se puede reprogramar desde aquí. Escríbenos por WhatsApp. Si reservas una cita
          nueva, se tratará como una reserva aparte.
        </p>
      )}

      {/* PASO 1: servicio */}
      {step === 1 && (
        <section>
          <h1 className="font-serif text-3xl leading-tight">¿Qué te hacemos hoy?</h1>
          <p className="mt-1 text-sm text-ink/60">Elige el servicio que quieres reservar.</p>
          {services.length === 0 && <p className="card mt-5 text-center text-ink/60">Pronto publicaremos nuestros servicios.</p>}
          <div className="mt-5 space-y-3">
            {services.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setService(s);
                  setStep(2);
                }}
                className="card group flex w-full items-center gap-4 !p-3 text-left transition hover:ring-primary/30 active:scale-[0.99]"
              >
                {s.image ? (
                  <img src={s.image} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
                ) : (
                  <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary/60">
                    <Sparkles className="h-6 w-6" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-snug">{s.name}</span>
                  {s.description && <span className="mt-0.5 line-clamp-2 block text-sm text-ink/60">{s.description}</span>}
                  <span className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1 text-xs text-ink/50">
                      <Clock className="h-3.5 w-3.5" /> {formatDuration(s.durationMin)}
                    </span>
                    <span className="font-semibold text-primary">{formatMoney(s.price)}</span>
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* PASO 2: día y hora */}
      {step === 2 && service && (
        <section>
          <h1 className="font-serif text-3xl leading-tight">Elige día y hora</h1>
          <button
            type="button"
            onClick={() => !reschedule?.serviceId && setStep(1)}
            className="mt-2 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm ring-1 ring-primary/15"
          >
            <span className="font-semibold">{service.name}</span>
            <span className="text-ink/50">· {formatDuration(service.durationMin)}</span>
            {!reschedule?.serviceId && <span className="text-xs font-semibold text-primary">Cambiar</span>}
          </button>

          {days === null && (
            <div className="mt-5" aria-busy="true">
              <Skeleton className="mb-4 h-11 w-full" />
              <div className="flex gap-2 overflow-hidden">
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
            <div className="card mt-6 text-center">
              <CalendarCheck className="mx-auto h-8 w-8 text-primary/50" />
              <p className="mt-2 text-ink/70">No hay horarios disponibles por ahora para este servicio.</p>
              <p className="mt-1 text-sm text-ink/50">Escríbenos por WhatsApp y te ayudamos a encontrar un espacio.</p>
            </div>
          )}

          {days && dayKeys.length > 0 && (
            <>
              <DayPicker
                dayKeys={dayKeys}
                date={date}
                onSelect={(d) => {
                  setDate(d);
                  setMin(null);
                  setTimeout(() => document.getElementById("horas")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
                }}
              />

              {date ? (
                <div id="horas" className="mt-6 scroll-mt-4">
                  <p className="mb-2 text-sm font-semibold">{formatDateLong(date)}</p>
                  <div className="grid grid-cols-3 gap-2 md:grid-cols-4">
                    {days[date].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMin(m)}
                        aria-pressed={m === min}
                        className={`min-h-[48px] rounded-2xl text-sm font-semibold ring-1 transition active:scale-95 ${
                          m === min ? "bg-primary text-white shadow-soft ring-primary" : "bg-white ring-primary/20 hover:ring-primary/40"
                        }`}
                      >
                        {formatTime(m)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="mt-5 text-center text-sm text-ink/50">Elige un día para ver las horas disponibles.</p>
              )}
              {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

              {/* Continuar: fijo abajo en celular, normal en computador */}
              <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-cream via-cream/95 to-transparent px-5 pb-5 pt-6 md:static md:mt-6 md:bg-none md:p-0">
                <div className="mx-auto max-w-md md:max-w-none">
                  {min !== null && (
                    <p className="mb-2 text-center text-xs font-medium text-ink/60 md:hidden">
                      {formatDateLong(date)} · {formatTime(min)}
                    </p>
                  )}
                  <Button size="lg" className="w-full" disabled={min === null} onClick={() => setStep(3)}>
                    Continuar
                  </Button>
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* PASO 3: datos y confirmación */}
      {step === 3 && service && date !== null && min !== null && (
        <form onSubmit={submit} className="space-y-5">
          <h1 className="font-serif text-3xl leading-tight">Tus datos</h1>

          <div className="card flex items-center gap-4 !p-4">
            {service.image ? (
              <img src={service.image} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary/60">
                <Sparkles className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0 text-sm">
              <p className="font-semibold">{service.name}</p>
              <p className="text-ink/70">{formatDateLong(date)}</p>
              <p className="font-semibold text-primary">
                {formatTime(min)} · <span className="font-normal text-ink/60">{formatDuration(service.durationMin)} · {formatMoney(service.price)}</span>
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="name">Nombre</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" placeholder="Tu nombre y apellido" />
            </div>
            <div>
              <Label htmlFor="phone">Celular (WhatsApp)</Label>
              <Input id="phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required autoComplete="tel" placeholder="300 123 4567" />
              <p className="mt-1 text-xs text-ink/50">Te enviaremos la confirmación y el recordatorio por WhatsApp.</p>
            </div>
            <div>
              <Label htmlFor="notes">Notas (opcional)</Label>
              <Textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Diseño, color, retiro de uñas previo…" />
            </div>
          </div>
          <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" />

          {/* Aceptación de términos (obligatoria) y autorización de fotos (opcional y separada) */}
          <div className="card space-y-3 !p-4 text-sm">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                required
                className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
              />
              <span className="text-ink/80">
                Leí y acepto los{" "}
                <a href="/terminos" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">
                  Términos y condiciones
                </a>{" "}
                y autorizo el tratamiento de mis datos según la{" "}
                <a href="/privacidad" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">
                  Política de datos personales
                </a>
                .
              </span>
            </label>
            <ul className="ml-8 list-disc space-y-1 text-xs text-ink/60 marker:text-primary">
              <li>Puedes cancelar o reprogramar con {cancelLimitHrs} horas de anticipación sin perder tu abono.</li>
              <li>Si no asistes o cancelas después, el abono no se devuelve ni se traslada.</li>
              <li>Tolerancia de {lateToleranceMin} minutos. Si llegas más tarde, el servicio se ajusta al tiempo que quede.</li>
            </ul>
            <label className="flex cursor-pointer items-start gap-3 border-t border-primary/10 pt-3">
              <input
                type="checkbox"
                checked={photoConsent}
                onChange={(e) => setPhotoConsent(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
              />
              <span className="text-ink/70">
                <span className="font-medium text-ink/80">Opcional:</span> autorizo publicar fotos de mis manos o uñas (sin mi rostro) en las redes del
                estudio. Puedo retirar esta autorización cuando quiera.
              </span>
            </label>
          </div>

          {error && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">{error}</p>}
          <Button size="lg" className="w-full" disabled={busy || !acceptTerms}>
            {busy && <Loader2 className="animate-spin" />}
            {busy ? "Agendando…" : "Confirmar cita"}
          </Button>
          {!acceptTerms && <p className="-mt-2 text-center text-xs text-ink/50">Marca la casilla de términos para confirmar.</p>}
        </form>
      )}
    </main>
  );
}
