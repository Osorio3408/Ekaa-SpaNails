import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, Check, Clock, MapPin, MessageCircle, Pencil, User, Wallet } from "lucide-react";
import { prisma } from "@/lib/db";
import { darkLogo, getSettings, waLink } from "@/lib/settings";
import { appointmentItems } from "@/lib/booking";
import { formatDateLong, formatDuration, formatMoney, formatTime, localParts } from "@/lib/time";
import { Button } from "@/components/ui/button";
import CancelButton from "./CancelButton";
import CopyButton from "./CopyButton";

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

export default async function CitaPage({ params, searchParams }) {
  const a = await prisma.appointment.findUnique({ where: { token: params.token } });
  if (!a) notFound();
  const s = await getSettings();
  const logo = darkLogo(s);
  const { dateStr, min } = localParts(a.start);
  const end = localParts(a.end);
  const active = ["PENDING", "CONFIRMED"].includes(a.status) && a.start > new Date();
  const [label, cls] = STATUS[a.status] || STATUS.PENDING;
  const isNew = !!searchParams?.nueva;
  const items = appointmentItems(a);

  const msg = `Hola ${s.salonName}, soy ${a.clientName}. ${isNew ? "Agendé" : "Tengo"} una cita de ${a.serviceName} el ${formatDateLong(
    dateStr
  )} a las ${formatTime(min)}. ${s.payInfo ? "Te envío el comprobante del anticipo." : "Quedo atenta a la confirmación."}`;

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
            {s.payInfo ? "Envía el comprobante del abono por WhatsApp para confirmarla." : "Te confirmaremos por WhatsApp."}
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
            <span>
              {formatMoney(a.price)}
              {items.length > 1 && <span className="text-ink/60"> en total</span>}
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
          <div className="border-t border-primary/10 px-5 py-3">
            <a
              href={calendarUrl(a, s)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 text-sm font-semibold text-primary"
            >
              <CalendarPlus className="h-4 w-4" /> Guardar en mi calendario
            </a>
          </div>
        )}
      </section>

      {/* Abono */}
      {s.payInfo && active && (
        <section className="card mt-4 !p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">
              Abono{s.depositAmount > 0 ? ` · ${formatMoney(s.depositAmount)}` : ""}
            </h2>
            <CopyButton text={s.payInfo} />
          </div>
          <p className="mt-2 whitespace-pre-line rounded-2xl bg-cream px-4 py-3 text-sm text-ink/80">{s.payInfo}</p>
          <p className="mt-2 text-xs text-ink/60">
            Envía el comprobante por WhatsApp{s.proofHours ? ` dentro de las ${s.proofHours} horas siguientes` : ""} para confirmar tu cita.
          </p>
        </section>
      )}

      {/* Acciones */}
      <div className="mt-5 space-y-3">
        {s.whatsapp && (
          <Button asChild size="lg" className="w-full">
            <a href={waLink(s.whatsapp, msg)}>
              <MessageCircle /> {isNew && s.payInfo ? "Enviar comprobante por WhatsApp" : "Escribir por WhatsApp"}
            </a>
          </Button>
        )}
        {active && (
          <div className="grid grid-cols-2 gap-3">
            <Button asChild variant="outline" className="w-full">
              <Link href={`/reservar?reagendar=${a.token}`}>
                <Pencil /> Cambiar
              </Link>
            </Button>
            <CancelButton token={a.token} />
          </div>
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

      <p className="mt-6 text-center text-xs text-ink/50">Guarda este enlace para consultar o cambiar tu cita.</p>
      <p className="mt-2 text-center">
        <Link href="/" className="text-sm font-semibold text-primary underline-offset-2 hover:underline">
          Volver al inicio
        </Link>
      </p>
    </main>
  );
}
