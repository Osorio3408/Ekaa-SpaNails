import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSettings, waLink } from "@/lib/settings";
import { formatDateLong, formatDuration, formatMoney, formatTime, localParts } from "@/lib/time";
import CancelButton from "./CancelButton";

export const dynamic = "force-dynamic";

const STATUS = {
  PENDING: ["Pendiente de confirmar", "bg-amber-100 text-amber-800"],
  CONFIRMED: ["Confirmada", "bg-emerald-100 text-emerald-800"],
  CANCELLED: ["Cancelada", "bg-red-100 text-red-700"],
  NOSHOW: ["No asistió", "bg-gray-200 text-gray-700"],
  DONE: ["Realizada", "bg-sky-100 text-sky-800"],
};

export default async function CitaPage({ params, searchParams }) {
  const a = await prisma.appointment.findUnique({ where: { token: params.token } });
  if (!a) notFound();
  const s = await getSettings();
  const { dateStr, min } = localParts(a.start);
  const active = ["PENDING", "CONFIRMED"].includes(a.status) && a.start > new Date();
  const [label, cls] = STATUS[a.status] || STATUS.PENDING;

  const msg = `Hola ${s.salonName}, soy ${a.clientName}. ${
    searchParams?.nueva ? "Agendé" : "Tengo"
  } una cita de ${a.serviceName} el ${formatDateLong(dateStr)} a las ${formatTime(min)}. ${
    s.payInfo ? "Te envío el comprobante del anticipo." : "Quedo atenta a la confirmación."
  }`;

  return (
    <main className="mx-auto max-w-md px-5 pb-16 pt-8 md:max-w-xl md:pt-16">
      {searchParams?.nueva && (
        <div className="mb-5 text-center">
          <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-2xl text-white shadow-soft">✓</div>
          <h1 className="font-serif text-2xl">¡Tu cita quedó agendada!</h1>
          <p className="mt-1 text-sm text-ink/70">Para confirmarla, escríbenos por WhatsApp.</p>
        </div>
      )}
      <div className="card space-y-2">
        <span className={`chip ${cls}`}>{label}</span>
        <p className="font-serif text-xl">{a.serviceName}</p>
        <p>{formatDateLong(dateStr)}</p>
        <p className="font-semibold text-primary">{formatTime(min)}</p>
        <p className="text-sm text-ink/70">
          {formatDuration(Math.round((a.end - a.start) / 60000))} · {formatMoney(a.price)}
        </p>
        <p className="text-sm text-ink/70">A nombre de {a.clientName}</p>
        {s.address && <p className="text-sm text-ink/70">📍 {s.address}</p>}
      </div>

      {s.payInfo && active && (
        <div className="card mt-4">
          <p className="font-semibold">Anticipo</p>
          <p className="mt-1 whitespace-pre-line text-sm text-ink/80">{s.payInfo}</p>
          <p className="mt-2 text-xs text-ink/60">Envía el comprobante por WhatsApp para confirmar tu cita.</p>
        </div>
      )}

      <div className="mt-5 space-y-3">
        {s.whatsapp && (
          <a href={waLink(s.whatsapp, msg)} className="btn w-full">
            Escribir por WhatsApp
          </a>
        )}
        {active && (
          <>
            <Link href={`/reservar?reagendar=${a.token}`} className="btn-ghost w-full">
              Cambiar fecha u hora
            </Link>
            <CancelButton token={a.token} />
          </>
        )}
        <Link href="/" className="block text-center text-sm text-ink/60 underline">
          Volver al inicio
        </Link>
      </div>
      <p className="mt-6 text-center text-xs text-ink/50">Guarda este enlace para consultar o cambiar tu cita.</p>
    </main>
  );
}
