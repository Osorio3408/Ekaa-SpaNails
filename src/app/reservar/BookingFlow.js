"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const price = (s) => `${s.priceFrom ? "desde " : ""}${formatMoney(s.price)}`;

// Lista de espera: para cuando no hay la hora que la clienta quiere
function WaitlistForm({ serviceIds, date, onDone }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [preferredDate, setPreferredDate] = useState(date || "");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  async function send(e) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/espera", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone, preferredDate, notes, serviceIds }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg(d.error || "No se pudo enviar.");
    setOk(true);
    onDone?.();
  }
  if (ok) return <p className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">¡Listo! Te escribiremos por WhatsApp apenas se libere un espacio.</p>;
  return (
    <form onSubmit={send} className="card space-y-3 !p-4">
      <p className="font-semibold">Lista de espera</p>
      <p className="-mt-2 text-xs text-ink/60">Déjanos tus datos y te avisamos por WhatsApp si se libera un espacio.</p>
      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" required autoComplete="name" />
      <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Celular (WhatsApp)" type="tel" inputMode="tel" required autoComplete="tel" />
      <div>
        <Label>Día que prefieres (opcional)</Label>
        <Input type="date" value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)} />
      </div>
      <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej: en la tarde, después de las 4" />
      {msg && <p className="text-sm text-red-600">{msg}</p>}
      <Button className="w-full" disabled={busy}>
        {busy && <Loader2 className="animate-spin" />} Avísame
      </Button>
    </form>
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
  refCode = "",
  whatsappUrl = "",
  blockedToken = "",
  depositAmount = 0,
  hasPayInfo = false,
  noServicesWhatsapp = "",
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
  const [showWaitlist, setShowWaitlist] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState(null); // { code, discount, total }
  const [couponMsg, setCouponMsg] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [bDay, setBDay] = useState("");
  const [bMonth, setBMonth] = useState("");

  // Servicios elegidos (en el orden en que se marcaron) y totales
  const selected = useMemo(
    () => selectedIds.map((id) => services.find((s) => s.id === id)).filter(Boolean),
    [selectedIds, services]
  );
  const totalMin = selected.reduce((t, s) => t + s.durationMin, 0);
  const totalPrice = selected.reduce((t, s) => t + s.price, 0);
  const anyFrom = selected.some((s) => s.priceFrom);
  const idsKey = selected.map((s) => s.id).join(",");
  const hasMain = selected.some((s) => !s.isExtra);
  const mainServices = services.filter((s) => !s.isExtra);
  const extras = services.filter((s) => s.isExtra);

  // Si cambian los servicios, el cupón se vuelve a revisar
  useEffect(() => {
    setCoupon(null);
    setCouponMsg("");
  }, [idsKey]);

  async function applyCoupon() {
    if (!couponInput.trim()) return;
    setCouponBusy(true);
    setCouponMsg("");
    const res = await fetch("/api/cupon", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponInput, serviceIds: selected.map((s) => s.id), phone }),
    });
    const d = await res.json().catch(() => ({}));
    setCouponBusy(false);
    if (!res.ok) {
      setCoupon(null);
      return setCouponMsg(d.error || "Código no válido.");
    }
    setCoupon(d);
    setCouponMsg(`Código ${d.code} aplicado: −${formatMoney(d.discount)}`);
  }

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
  // Solo se vuelve a pedir si cambian los servicios o se pide reintentar: al tocar "Atrás" desde
  // el paso 3, el día y la hora elegidos se conservan.
  const loadedKey = useRef("");
  useEffect(() => {
    if (step !== 2 || !idsKey) return;
    const key = `${idsKey}|${reloadKey}`;
    if (loadedKey.current === key) return;
    loadedKey.current = key;
    let cancelled = false;
    let finished = false;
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
        finished = true;
        if (!cancelled) setDays(d.days);
      })
      .catch((e) => {
        if (cancelled) return;
        loadedKey.current = ""; // permite reintentar
        setLoadError(e.name === "AbortError" ? "La conexión está muy lenta." : e.message || "No pudimos cargar los horarios.");
      })
      .finally(() => clearTimeout(timer));
    return () => {
      cancelled = true;
      ctrl.abort();
      clearTimeout(timer);
      if (!finished && loadedKey.current === key) loadedKey.current = ""; // si se interrumpió, se vuelve a pedir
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
        couponCode: coupon?.code || "",
        ref: refCode,
        birthday: bDay && bMonth ? `${bMonth}-${bDay}` : "",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBusy(false);
      setError(data.error || "No se pudo agendar. Intenta de nuevo.");
      if (data.code === "SLOT_TAKEN") {
        // El horario se ocupó: se vuelven a pedir las horas libres
        setReloadKey((k) => k + 1);
        setStep(2);
      }
      return;
    }
    router.push(`/cita/${data.token}?nueva=1`);
  }

  // Reprogramación no permitida desde el enlace: solo se explica el motivo y se ofrece WhatsApp
  // (sin el asistente, para que no se cree por error una segunda cita).
  if (rescheduleBlocked) {
    const reason =
      rescheduleBlocked === "hours"
        ? `Tu cita es en menos de ${cancelLimitHrs} horas, así que ya no se puede cambiar desde aquí.`
        : rescheduleBlocked === "count"
        ? "Esta cita ya se reprogramó la cantidad de veces permitida desde el enlace."
        : rescheduleBlocked === "services"
        ? "Uno de los servicios de tu cita solo se puede reprogramar con nosotras."
        : "Esta cita ya no se puede cambiar desde el enlace.";
    return (
      <main className="mx-auto max-w-md px-5 pb-16 pt-10 text-center md:max-w-xl">
        <Link href="/" aria-label={salonName} className="inline-block">
          {logoImage ? <img src={logoImage} alt={salonName} className="mx-auto h-10 w-auto" /> : <span className="font-serif text-xl text-primary">{salonName}</span>}
        </Link>
        <h1 className="mt-8 font-serif text-3xl">Cambiemos tu cita por WhatsApp</h1>
        <p className="mt-3 text-sm text-ink/70">{reason} Escríbenos y te ayudamos a encontrar otro horario.</p>
        <div className="mt-6 flex flex-col gap-3">
          {whatsappUrl && (
            <Button asChild size="lg">
              <a href={whatsappUrl}>Escribir por WhatsApp</a>
            </Button>
          )}
          {reschedule?.token || blockedToken ? (
            <Button asChild variant="outline" size="lg">
              <Link href={`/cita/${reschedule?.token || blockedToken}`}>Volver a mi cita</Link>
            </Button>
          ) : null}
        </div>
      </main>
    );
  }

  const canGoBack = step > 1 && !(lockedServices && step === 2);
  const summary = `${plural(selected.length, "servicio", "servicios")} · ${formatDuration(totalMin)} · ${anyFrom ? "desde " : ""}${formatMoney(totalPrice)}`;
  const finalPrice = coupon ? coupon.total : totalPrice;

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
              <span className={`flex items-center gap-1 text-[11px] font-semibold ${current ? "text-primary" : done ? "text-ink/65" : "text-ink/55"}`}>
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


      {/* PASO 1: uno o varios servicios */}
      {step === 1 && (
        <section>
          <h1 className="font-serif text-3xl leading-tight">¿Qué te hacemos hoy?</h1>
          <p className="mt-1 text-sm text-ink/60">Elige uno o varios servicios. Los hacemos uno tras otro en la misma cita.</p>
          {services.length === 0 && (
            <div className="card mt-5 text-center text-ink/65">
              <p>Pronto publicaremos nuestros servicios en línea.</p>
              {noServicesWhatsapp && (
                <Button asChild className="mt-3">
                  <a href={noServicesWhatsapp}>Agendar por WhatsApp</a>
                </Button>
              )}
            </div>
          )}
          <div className="mt-5 space-y-3" role="group" aria-label="Servicios">
            {mainServices.map((s) => {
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
                      <span className="flex items-center gap-1 text-xs text-ink/60">
                        <Clock className="h-3.5 w-3.5" /> {formatDuration(s.durationMin)}
                      </span>
                      <span className="font-semibold text-primary">{price(s)}</span>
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

          {/* Extras: se suman a un servicio principal */}
          {extras.length > 0 && (
            <div className="mt-6">
              <h2 className="text-sm font-semibold text-ink/80">Agrega a tu cita (opcional)</h2>
              <div className="mt-2 grid gap-2 sm:grid-cols-2" role="group" aria-label="Extras">
                {extras.map((s) => {
                  const on = selectedIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => toggle(s.id)}
                      className={`flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left text-sm ring-1 transition active:scale-[0.99] ${
                        on ? "ring-2 ring-primary" : "ring-primary/15"
                      }`}
                    >
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${on ? "bg-primary text-white" : "ring-2 ring-primary/25"}`}>
                        {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{s.name}</span>
                        <span className="text-xs text-ink/55">
                          {s.durationMin ? `+${formatDuration(s.durationMin)} · ` : ""}+{price(s)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

          {/* Resumen y Continuar: fijo abajo en celular */}
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-primary/10 bg-cream/95 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.15)] backdrop-blur md:static md:mt-6 md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none">
            <div className="mx-auto max-w-md md:max-w-none">
              <p className="mb-2 text-center text-xs font-medium text-ink/60" aria-live="polite">
                {!selected.length ? "Elige al menos un servicio" : !hasMain ? "Los extras se suman a un servicio: elige también uno principal" : summary}
              </p>
              <Button size="lg" className="w-full" disabled={!hasMain} onClick={() => setStep(2)}>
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
              <p className="mt-1 text-sm text-ink/60">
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
          {days && dayKeys.length === 0 && (
            <div className="mt-4">
              <WaitlistForm serviceIds={selected.map((s) => s.id)} />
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
                <p className="mt-5 text-center text-sm text-ink/60">Elige un día para ver las horas disponibles.</p>
              )}
              {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

              {/* ¿Ninguna hora sirve? Lista de espera */}
              <div className="mt-6">
                {showWaitlist ? (
                  <WaitlistForm serviceIds={selected.map((s) => s.id)} date={date} />
                ) : (
                  <button type="button" onClick={() => setShowWaitlist(true)} className="w-full text-center text-sm font-semibold text-primary underline-offset-2 hover:underline">
                    ¿No te sirve ninguna hora? Únete a la lista de espera
                  </button>
                )}
              </div>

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
                    <span className="text-xs text-ink/60">{formatDuration(s.durationMin)}</span>
                  </span>
                  <span className="shrink-0 text-ink/70">{price(s)}</span>
                </li>
              ))}
            </ul>
            {coupon && (
              <div className="mt-3 flex items-center justify-between border-t border-primary/10 pt-3 text-sm text-emerald-700">
                <span>Descuento ({coupon.code})</span>
                <span>−{formatMoney(coupon.discount)}</span>
              </div>
            )}
            <div className="mt-3 flex items-center justify-between border-t border-primary/10 pt-3 text-sm">
              <span className="text-ink/60">Total · {formatDuration(totalMin)}</span>
              <span className="text-base font-semibold text-primary">
                {anyFrom ? "desde " : ""}
                {formatMoney(finalPrice)}
              </span>
            </div>
            {!reschedule && (depositAmount > 0 || hasPayInfo) && (
              <p className="mt-2 rounded-xl bg-white/70 px-3 py-2 text-xs text-ink/70">
                {depositAmount > 0 ? `Abono para confirmar: ${formatMoney(depositAmount)}.` : "Para confirmar se pide un abono."} Lo pagas por
                transferencia después de reservar; te mostramos los datos en el siguiente paso y se descuenta del total.
              </p>
            )}
          </div>

          {/* Código de descuento */}
          {!reschedule && (
            <div>
              <Label htmlFor="coupon">Código de descuento (opcional)</Label>
              <div className="flex gap-2">
                <Input
                  id="coupon"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Ej: PRIMERAVEZ"
                  autoCapitalize="characters"
                  className="uppercase"
                />
                <Button type="button" variant="outline" onClick={applyCoupon} disabled={couponBusy || !couponInput.trim()}>
                  {couponBusy ? <Loader2 className="animate-spin" /> : "Aplicar"}
                </Button>
              </div>
              {couponMsg && <p className={`mt-1 text-xs ${coupon ? "text-emerald-700" : "text-red-600"}`}>{couponMsg}</p>}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <Label htmlFor="name">Nombre</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" placeholder="Tu nombre y apellido" />
            </div>
            <div>
              <Label htmlFor="phone">Celular (WhatsApp)</Label>
              <Input id="phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required autoComplete="tel" placeholder="300 123 4567" />
              <p className="mt-1 text-xs text-ink/60">Te enviaremos la confirmación y el recordatorio por WhatsApp.</p>
            </div>
            <div>
              <Label htmlFor="notes">Notas (opcional)</Label>
              <Textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Diseño, color, retiro de uñas previo…" />
            </div>
            {!reschedule && (
              <div>
                <Label htmlFor="bday">Tu cumpleaños (opcional)</Label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    id="bday"
                    value={bDay}
                    onChange={(e) => setBDay(e.target.value)}
                    className="h-11 w-full rounded-xl border border-input bg-white px-3 text-sm"
                  >
                    <option value="">Día</option>
                    {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, "0")).map((d) => (
                      <option key={d} value={d}>{Number(d)}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Mes de cumpleaños"
                    value={bMonth}
                    onChange={(e) => setBMonth(e.target.value)}
                    className="h-11 w-full rounded-xl border border-input bg-white px-3 text-sm"
                  >
                    <option value="">Mes</option>
                    {MONTHS.map((m, i) => (
                      <option key={m} value={String(i + 1).padStart(2, "0")}>{m}</option>
                    ))}
                  </select>
                </div>
                <p className="mt-1 text-xs text-ink/55">Solo día y mes, para enviarte un detalle en tu cumpleaños.</p>
              </div>
            )}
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
          {!acceptTerms && <p className="-mt-2 text-center text-xs text-ink/60">Marca la casilla de términos para confirmar.</p>}
        </form>
      )}
    </main>
  );
}
