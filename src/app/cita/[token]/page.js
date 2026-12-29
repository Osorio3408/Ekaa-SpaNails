import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CalendarPlus, Check, Clock, Gift, MapPin, MessageCircle, Pencil, RotateCcw, User, Wallet } from "lucide-react";
import { prisma } from "@/lib/db";
import { darkLogo, getSettings, waLink } from "@/lib/settings";
import { appointmentCharges, appointmentItems } from "@/lib/booking";
import { formatDateLong, formatDuration, formatMoney, formatTime, localParts } from "@/lib/time";
import { Button } from "@/components/ui/button";
import CancelButton from "./CancelButton";
import CopyButton from "./CopyButton";
import UploadBox from "./UploadBox";

export const dynamic = "force-dynamic";

const STATUS = {
  PENDING: ["Pendiente de confirmar", "bg-amber-100 text-amber-800"],
  CONFIRMED: ["Confirmada", "bg-emerald-100 text-emerald-800"],
  CANCELLED: ["Cancelada", "bg-red-100 text-red-700"],
  NOSHOW: ["No asistió", "bg-gray-200 text-gray-700"],
  DONE: ["Realizada", "bg-sky-100 text-sky-800"],
};

// Enlace para que la clienta guarde la cita en Google Calendar (también lo abre el calendario del iPhone vía web).
function calendarUrl(a, s) {
  const f = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: `${a.serviceName} · ${s.salonName}`,
    dates: `${f(a.start)}/${f(a.end)}`,
    details: `Tu cita en ${s.salonName}. Recuerda llegar puntual.`,
    location: s.address || "",
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

// Una sola consulta por solicitud (la comparten generateMetadata y la página).
const getAppointment = cache((token) => prisma.appointment.findUnique({ where: { token } }));

// Con loading.js la página se transmite por partes y un notFound() dentro de ella respondería 200.
// generateMetadata se resuelve antes de enviar la respuesta, así un enlace inválido devuelve 404 de verdad.
export async function generateMetadata({ params }) {
  if (!(await getAppointment(params.token))) notFound();
  return {};
}

export default async function CitaPage({ params, searchParams }) {
  const a = await getAppointment(params.token);
  if (!a) notFound();
  const s = await getSettings();
  const logo = darkLogo(s);
  const { dateStr, min } = localParts(a.start);
  const end = localParts(a.end);
  const active = ["PENDING", "CONFIRMED"].includes(a.status) && a.start > new Date();
  const [label, cls] = STATUS[a.status] || STATUS.PENDING;
  const isNew = !!searchParams?.nueva;
  const items = appointmentItems(a);
  const charges = appointmentCharges(a);
  const canReschedule = (a.rescheduleCount ?? 0) < (s.maxReschedules ?? 1);
  const payLines = (s.payInfo || "").split("\n").map((l) => l.trim()).filter(Boolean);

  // Plan de fidelidad: la visita número N (múltiplo de loyaltyEvery) lleva el premio
  let loyalty = null;
  if (s.loyaltyEvery > 0 && s.loyaltyReward && a.status !== "CANCELLED") {
    const doneBefore = await prisma.appointment.count({
      where: { phone: a.phone, status: "DONE", start: { lt: a.start }, NOT: { id: a.id } },
    });
    const visit = doneBefore + 1;
    const pos = ((visit - 1) % s.loyaltyEvery) + 1;
    loyalty = { pos, every: s.loyaltyEvery, reward: s.loyaltyReward, prize: pos === s.loyaltyEvery };
  }

  const needsDeposit = !!s.payInfo && a.status === "PENDING" && !a.depositReceived;
  const tail = needsDeposit
    ? a.proofImage
      ? "Ya subí el comprobante del abono en el enlace de mi cita."
      : "Te envío el comprobante del abono."
    : a.status === "PENDING"
    ? "Quedo atenta a la confirmación."
    : "";
  const msg = `Hola ${s.salonName}, soy ${a.clientName}. ${isNew ? "Agendé" : "Tengo"} una cita de ${a.serviceName} el ${formatDateLong(
    dateStr
  )} a las ${formatTime(min)}. ${tail}`.trim();
  // Términos, numeral 7: cambiar o cancelar desde el enlace solo con la anticipación mínima
  const hoursLeft = (a.start.getTime() - Date.now()) / 3600000;
  const inTime = hoursLeft >= s.cancelLimitHrs;

  return (
    <main className="mx-auto max-w-md px-5 pb-16 pt-5 md:max-w-xl md:pt-10">
      <header className="mb-6 flex justify-center">
        <Link href="/" aria-label={s.salonName}>
          {logo ? <img src={logo} alt={s.salonName} className="h-10 w-auto" /> : <span className="font-serif text-xl text-primary">{s.salonName}</span>}
        </Link>
      </header>

      {isNew && (
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-primary text-white shadow-soft">
            <Check className="h-8 w-8" strokeWidth={2.5} />
          </div>
          <h1 className="font-serif text-3xl">¡Tu cita quedó agendada!</h1>
          <p className="mt-1 text-sm text-ink/70">
            {s.payInfo ? "Sube aquí el comprobante del abono (o envíalo por WhatsApp) para confirmarla." : "Te confirmaremos por WhatsApp."}
          </p>
        </div>
      )}

      {/* Detalle de la cita */}
      <section className="card overflow-hidden !p-0">
        <div className="bg-primary/10 px-5 py-4">
          <span className={`chip ${cls}`}>{label}</span>
          <h2 className="mt-2 font-serif text-2xl leading-tight">{items.length > 1 ? `${items.length} servicios` : a.serviceName}</h2>
          {items.length > 1 && (
            <ul className="mt-2 space-y-1 text-sm">
              {items.map((it, i) => (
                <li key={`${it.id}-${i}`} className="flex justify-between gap-3">
                  <span className="text-ink/80">{it.name}</span>
                  <span className="shrink-0 text-ink/60">
                    {formatDuration(it.durationMin)} · {formatMoney(it.price)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <ul className="space-y-3 px-5 py-4 text-sm">
          <li className="flex items-start gap-3">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>
              <span className="block font-semibold">{formatDateLong(dateStr)}</span>
              <span className="text-ink/70">
                {formatTime(min)} – {formatTime(end.min)} · {formatDuration(Math.round((a.end - a.start) / 60000))}
              </span>
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1">
              {formatMoney(a.price)}
              {(items.length > 1 || charges.length > 0) && <span className="text-ink/60"> en total</span>}
              {charges.length > 0 && (
                <span className="mt-1 block space-y-0.5 text-xs text-ink/60">
                  {charges.map((c) => (
                    <span key={c.id} className="flex justify-between gap-3">
                      <span>{c.label}</span>
                      <span>
                        {c.amount < 0 ? "−" : "+"}
                        {formatMoney(Math.abs(c.amount))}
                      </span>
                    </span>
                  ))}
                </span>
              )}
            </span>
          </li>
          <li className="flex items-start gap-3">
            <User className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>A nombre de {a.clientName}</span>
          </li>
          {s.address && (
            <li className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                {s.address}
                {s.mapsUrl && (
                  <a href={s.mapsUrl} target="_blank" rel="noopener noreferrer" className="ml-2 font-semibold text-primary underline">
                    Cómo llegar
                  </a>
                )}
              </span>
            </li>
          )}
        </ul>
        {active && (
          <div className="grid grid-cols-2 divide-x divide-primary/10 border-t border-primary/10 text-sm font-semibold text-primary">
            <a
              href={calendarUrl(a, s)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 px-3 py-3"
            >
              <CalendarPlus className="h-4 w-4" /> Google Calendar
            </a>
            <a href={`/api/cita/${a.token}/ics`} className="flex items-center justify-center gap-2 px-3 py-3">
              <CalendarPlus className="h-4 w-4" /> iPhone / otro
            </a>
          </div>
        )}
      </section>

      {/* Fidelidad */}
      {loyalty && (
        <section className="card mt-4 !p-5">
          <div className="flex items-center gap-2">
            <Gift className="h-4 w-4 text-primary" />
            <h2 className="font-semibold">
              {loyalty.prize ? "¡Esta visita tiene premio!" : `Visita ${loyalty.pos} de ${loyalty.every}`}
            </h2>
          </div>
          <div className="mt-3 flex gap-1.5" aria-hidden>
            {Array.from({ length: loyalty.every }, (_, i) => (
              <span key={i} className={`h-2 flex-1 rounded-full ${i < loyalty.pos ? "bg-primary" : "bg-primary/15"}`} />
            ))}
          </div>
          <p className="mt-2 text-xs text-ink/60">
            {loyalty.prize
              ? `En esta cita recibes: ${loyalty.reward}.`
              : `Cada ${loyalty.every} visitas recibes: ${loyalty.reward}. Te faltan ${loyalty.every - loyalty.pos}.`}
          </p>
        </section>
      )}

      {/* Abono recibido: ya no se piden datos de pago */}
      {active && a.depositReceived && (
        <p className="card mt-4 flex items-center gap-2 !p-4 text-sm text-emerald-800">
          <Check className="h-4 w-4 shrink-0" /> Recibimos tu abono de {formatMoney(a.depositAmount)}. Se descuenta del total el día de tu cita.
        </p>
      )}

      {/* Abono pendiente: datos de pago y subida del comprobante */}
      {active && needsDeposit && (
        <section className="card mt-4 !p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">
              Abono{s.depositAmount > 0 ? ` · ${formatMoney(s.depositAmount)}` : ""}
            </h2>
            <CopyButton text={s.payInfo} />
          </div>
          <ul className="mt-2 divide-y divide-primary/10 rounded-2xl bg-cream text-sm text-ink/80">
            {payLines.map((line, i) => (
              <li key={i} className="flex items-center justify-between gap-2 px-4 py-2">
                <span className="min-w-0 break-words">{line}</span>
                {payLines.length > 1 && <CopyButton text={line.includes(":") ? line.split(":").slice(1).join(":").trim() : line} small />}
              </li>
            ))}
          </ul>
          {s.payQrImage && (
            <img src={s.payQrImage} alt="Código QR para pagar el abono" className="mx-auto mt-3 w-48 rounded-2xl ring-1 ring-primary/10" />
          )}
          <p className="mt-2 text-xs text-ink/60">
            Sube el comprobante aquí o envíalo por WhatsApp{s.proofHours ? ` dentro de las ${s.proofHours} horas siguientes` : ""} para confirmar tu cita.
          </p>
          <div className="mt-3">
            <UploadBox token={a.token} tipo="comprobante" label="Subir comprobante" hint="Foto o captura de la transferencia" done={!!a.proofImage} />
          </div>
        </section>
      )}

      {active && (
        <section className="card mt-4 !p-5">
          <h2 className="font-semibold">¿Tienes un diseño en mente?</h2>
          <p className="mt-1 text-xs text-ink/60">Comparte una foto de referencia. Solo la ve tu manicurista.</p>
          <div className="mt-3">
            <UploadBox token={a.token} tipo="referencia" label="Subir foto de referencia" hint="JPG, PNG o HEIC, hasta 4 MB" done={!!a.referenceImage} />
          </div>
        </section>
      )}

      {/* Acciones */}
      <div className="mt-5 space-y-3">
        {s.whatsapp && (
          <Button asChild size="lg" className="w-full">
            <a href={waLink(s.whatsapp, msg)}>
              <MessageCircle /> {needsDeposit && !a.proofImage ? "Enviar comprobante por WhatsApp" : "Escribir por WhatsApp"}
            </a>
          </Button>
        )}
        {active && inTime && (
          <div className={`grid gap-3 ${canReschedule ? "grid-cols-2" : "grid-cols-1"}`}>
            {canReschedule && (
              <Button asChild variant="outline" className="w-full">
                <Link href={`/reservar?reagendar=${a.token}`}>
                  <Pencil /> Cambiar
                </Link>
              </Button>
            )}
            <CancelButton token={a.token} depositReceived={a.depositReceived} cancelLimitHrs={s.cancelLimitHrs} />
          </div>
        )}
        {active && inTime && !canReschedule && (
          <p className="text-center text-xs text-ink/60">Ya usaste el cambio de fecha permitido. Para otro cambio, escríbenos por WhatsApp.</p>
        )}
        {active && !inTime && (
          <p className="rounded-2xl bg-amber-50 p-3 text-center text-xs text-amber-900 ring-1 ring-amber-200">
            Faltan menos de {s.cancelLimitHrs} horas para tu cita, así que ya no se puede cambiar ni cancelar desde aquí. Si tienes un imprevisto,
            escríbenos por WhatsApp. Según los términos, una cancelación a esta altura no devuelve el abono.
          </p>
        )}
        {!active && items.length > 0 && (
          <Button asChild variant={a.status === "DONE" ? "default" : "outline"} size="lg" className="w-full">
            <Link href={`/reservar?servicio=${items.map((i) => i.id).join(",")}`}>
              <RotateCcw /> Reservar otra vez
            </Link>
          </Button>
        )}
      </div>

      <section className="mt-6 space-y-1.5 rounded-3xl bg-white/60 p-4 text-xs text-ink/60 ring-1 ring-primary/10">
        <p className="font-semibold text-ink/80">Recuerda</p>
        <p>• Puedes cancelar o reprogramar con {s.cancelLimitHrs} horas de anticipación sin perder tu abono.</p>
        <p>• Si no asistes o cancelas después, el abono no se devuelve ni se traslada a otra cita.</p>
        <p>• Tolerancia de {s.lateToleranceMin} minutos. Si llegas más tarde, el servicio se ajusta al tiempo que quede.</p>
        <p className="pt-1">
          <a href="/terminos" className="font-semibold text-primary underline">Términos y condiciones</a>
          {a.termsAcceptedAt && (
            <span>
              {" "}· aceptados el {formatDateLong(localParts(a.termsAcceptedAt).dateStr)} (versión {a.termsVersion})
            </span>
          )}
        </p>
      </section>

      <p className="mt-6 text-center text-xs text-ink/60">Guarda este enlace para consultar o cambiar tu cita.</p>
      <p className="mt-2 text-center">
        <Link href="/" className="text-sm font-semibold text-primary underline-offset-2 hover:underline">
          Volver al inicio
        </Link>
      </p>
    </main>
  );
}
