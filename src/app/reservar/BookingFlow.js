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

const STEPS = ["Servicios", "Día y hora", "Tus datos"];
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function Thumb({ image, size = "h-20 w-20" }) {
  return image ? (
    <img src={image} alt="" className={`${size} shrink-0 rounded-2xl object-cover`} />
  ) : (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary/60`}>
      <Sparkles className="h-5 w-5" />
    </span>
  );
}

export default function BookingFlow({
  services,
  salonName,
  logoImage,
  reschedule,
  rescheduleBlocked,
  preselected = [],
  maxServices = 5,
  cancelLimitHrs = 12,
  lateToleranceMin = 10,
}) {
  const router = useRouter();
  const lockedServices = !!reschedule?.serviceIds?.length; // al reprogramar se mantienen los mismos servicios
  const [step, setStep] = useState(lockedServices ? 2 : 1);
  const [selectedIds, setSelectedIds] = useState(reschedule?.serviceIds || preselected);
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
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Servicios elegidos (en el orden en que se marcaron) y totales
  const selected = useMemo(
    () => selectedIds.map((id) => services.find((s) => s.id === id)).filter(Boolean),
    [selectedIds, services]
  );
  const totalMin = selected.reduce((t, s) => t + s.durationMin, 0);
  const totalPrice = selected.reduce((t, s) => t + s.price, 0);
  const idsKey = selected.map((s) => s.id).join(",");

  function toggle(id) {
    setError("");
    setSelectedIds((cur) => {
      if (cur.includes(id)) return cur.filter((x) => x !== id);
      if (cur.length >= maxServices) {
        setError(`Puedes elegir hasta ${maxServices} servicios por cita.`);
        return cur;
      }
      return [...cur, id];
    });
  }

  // Disponibilidad con la duración total de los servicios elegidos.
  // Un fallo de conexión o del servidor NO se muestra como "no hay espacio": se ofrece reintentar.
  useEffect(() => {
    if (step !== 2 || !idsKey) return;
    let cancelled = false;
    setDays(null);
    setLoadError("");
    setDate(null);
    setMin(null);
    const q = new URLSearchParams({ serviceIds: idsKey });
    if (reschedule?.token) q.set("reagendar", reschedule.token);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    fetch(`/api/availability?${q}`, { cache: "no-store", signal: ctrl.signal })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.days) throw new Error(d.error || "No pudimos cargar los horarios.");
        if (!cancelled) setDays(d.days);
      })
      .catch((e) => {
        if (!cancelled) setLoadError(e.name === "AbortError" ? "La conexión está muy lenta." : e.message || "No pudimos cargar los horarios.");
      })
      .finally(() => clearTimeout(timer));
    return () => {
      cancelled = true;
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [step, idsKey, reschedule?.token, reloadKey]);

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
        serviceIds: selected.map((s) => s.id),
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

  const canGoBack = step > 1 && !(lockedServices && step === 2);
  const summary = `${plural(selected.length, "servicio", "servicios")} · ${formatDuration(totalMin)} · ${formatMoney(totalPrice)}`;

  return (
    <main className="mx-auto max-w-md px-5 pb-36 pt-5 md:max-w-xl md:pb-16 md:pt-10">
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

      {/* PASO 1: uno o varios servicios */}
      {step === 1 && (
        <section>
          <h1 className="font-serif text-3xl leading-tight">¿Qué te hacemos hoy?</h1>
          <p className="mt-1 text-sm text-ink/60">Elige uno o varios servicios. Los hacemos uno tras otro en la misma cita.</p>
          {services.length === 0 && <p className="card mt-5 text-center text-ink/60">Pronto publicaremos nuestros servicios.</p>}
          <div className="mt-5 space-y-3" role="group" aria-label="Servicios">
            {services.map((s) => {
              const on = selectedIds.includes(s.id);
              const order = selectedIds.indexOf(s.id) + 1;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => toggle(s.id)}
                  className={`card group flex w-full items-center gap-4 !p-3 text-left transition active:scale-[0.99] ${
                    on ? "!ring-2 !ring-primary" : "hover:ring-primary/30"
                  }`}
                >
                  <Thumb image={s.image} />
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
                  <span
                    aria-hidden="true"
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                      on ? "bg-primary text-white" : "ring-2 ring-primary/25"
                    }`}
                  >
                    {on ? (selectedIds.length > 1 ? order : <Check className="h-4 w-4" strokeWidth={3} />) : null}
                  </span>
                </button>
              );
            })}
          </div>
          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

          {/* Resumen y Continuar: fijo abajo en celular */}
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-primary/10 bg-cream/95 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.15)] backdrop-blur md:static md:mt-6 md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none">
            <div className="mx-auto max-w-md md:max-w-none">
              <p className="mb-2 text-center text-xs font-medium text-ink/60" aria-live="polite">
                {selected.length ? summary : "Elige al menos un servicio"}
              </p>
              <Button size="lg" className="w-full" disabled={!selected.length} onClick={() => setStep(2)}>
                Continuar
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* PASO 2: día y hora */}
      {step === 2 && selected.length > 0 && (
        <section>
          <h1 className="font-serif text-3xl leading-tight">Elige día y hora</h1>
          <button
            type="button"
            onClick={() => !lockedServices && setStep(1)}
            className="mt-2 flex w-full items-start justify-between gap-3 rounded-2xl bg-white px-4 py-2.5 text-left text-sm ring-1 ring-primary/15"
          >
            <span className="min-w-0">
              <span className="block font-semibold">{selected.map((s) => s.name).join(" + ")}</span>
              <span className="text-ink/60">
                Duración total: <span className="font-semibold text-ink/80">{formatDuration(totalMin)}</span>
              </span>
            </span>
            {!lockedServices && <span className="shrink-0 pt-0.5 text-xs font-semibold text-primary">Cambiar</span>}
          </button>

          {loadError && (
            <div className="card mt-6 text-center" role="alert">
              <CalendarCheck className="mx-auto h-8 w-8 text-primary/50" />
              <p className="mt-2 font-semibold text-ink/80">No pudimos cargar los horarios</p>
              <p className="mt-1 text-sm text-ink/60">{loadError} Revisa tu conexión e inténtalo de nuevo.</p>
              <Button className="mt-4" onClick={() => setReloadKey((k) => k + 1)}>
                Reintentar
              </Button>
            </div>
          )}
          {days === null && !loadError && (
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
              <p className="mt-2 text-ink/70">
                No encontramos un espacio de {formatDuration(totalMin)} seguidos en los próximos días.
              </p>
              <p className="mt-1 text-sm text-ink/50">
                {selected.length > 1
                  ? "Prueba con menos servicios o resérvalos en citas separadas. También puedes escribirnos por WhatsApp."
                  : "Escríbenos por WhatsApp y te ayudamos a encontrar un espacio."}
              </p>
              {selected.length > 1 && !lockedServices && (
                <Button variant="outline" className="mt-4" onClick={() => setStep(1)}>
                  Cambiar servicios
                </Button>
              )}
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
                  {min !== null && (
                    <p className="mt-3 text-center text-sm text-ink/60">
                      Tu cita sería de <span className="font-semibold text-ink/80">{formatTime(min)}</span> a{" "}
                      <span className="font-semibold text-ink/80">{formatTime(min + totalMin)}</span>
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-5 text-center text-sm text-ink/50">Elige un día para ver las horas disponibles.</p>
              )}
              {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

              {/* Continuar: fijo abajo en celular, normal en computador */}
              <div className="fixed inset-x-0 bottom-0 z-30 border-t border-primary/10 bg-cream/95 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.15)] backdrop-blur md:static md:mt-6 md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none">
                <div className="mx-auto max-w-md md:max-w-none">
                  {min !== null && (
                    <p className="mb-2 text-center text-xs font-medium text-ink/60 md:hidden">
                      {formatDateLong(date)} · {formatTime(min)} – {formatTime(min + totalMin)}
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
      {step === 3 && selected.length > 0 && date !== null && min !== null && (
        <form onSubmit={submit} className="space-y-5">
          <h1 className="font-serif text-3xl leading-tight">Tus datos</h1>

          {/* Resumen de la cita */}
          <div className="card !p-4">
            <p className="text-sm font-semibold">{formatDateLong(date)}</p>
            <p className="text-sm font-semibold text-primary">
              {formatTime(min)} – {formatTime(min + totalMin)}
            </p>
            <ul className="mt-3 space-y-2 border-t border-primary/10 pt-3">
              {selected.map((s) => (
                <li key={s.id} className="flex items-center gap-3 text-sm">
                  <Thumb image={s.image} size="h-11 w-11" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{s.name}</span>
                    <span className="text-xs text-ink/50">{formatDuration(s.durationMin)}</span>
                  </span>
                  <span className="shrink-0 text-ink/70">{formatMoney(s.price)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between border-t border-primary/10 pt-3 text-sm">
              <span className="text-ink/60">Total · {formatDuration(totalMin)}</span>
              <span className="text-base font-semibold text-primary">{formatMoney(totalPrice)}</span>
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
