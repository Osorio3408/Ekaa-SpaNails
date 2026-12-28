import { prisma } from "@/lib/db";
import { getSettings, waLink } from "@/lib/settings";
import { addDays, formatDateLong, formatTime, localParts, toDate, todayStr } from "@/lib/time";
import ReminderButton from "./ReminderButton";

export const dynamic = "force-dynamic";

export default async function RemindersPage() {
  const today = todayStr();
  const s = await getSettings();
  const appts = await prisma.appointment.findMany({
    where: {
      status: { in: ["PENDING", "CONFIRMED"] },
      start: { gte: new Date(), lt: toDate(addDays(today, 3), 0) },
    },
    orderBy: { start: "asc" },
  });
  const base = process.env.NEXT_PUBLIC_SITE_URL || "";

  return (
    <main className="px-5 pt-6">
      <h1 className="font-serif text-2xl text-primary">Recordatorios</h1>
      <p className="mt-1 text-sm text-ink/60">Citas de hoy y los próximos 2 días. Toca “Enviar” y se abre WhatsApp con el mensaje listo.</p>
      <div className="mt-4 space-y-3">
        {appts.length === 0 && <p className="card text-center text-ink/60">No hay citas próximas.</p>}
        {appts.map((a) => {
          const p = localParts(a.start);
          const when = p.dateStr === today ? "hoy" : p.dateStr === addDays(today, 1) ? "mañana" : `el ${formatDateLong(p.dateStr)}`;
          const text = `Hola ${a.clientName} 💅 Te recordamos tu cita en ${s.salonName} ${when} a las ${formatTime(p.min)} para ${a.serviceName}.${
            s.address ? ` Te esperamos en ${s.address}.` : ""
          } Si no puedes asistir, avísanos o cambia tu cita aquí: ${base}/cita/${a.token}`;
          return (
            <div key={a.id} className="card flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{a.clientName}</p>
                <p className="text-sm text-ink/70">
                  {formatDateLong(p.dateStr)} · {formatTime(p.min)}
                </p>
                <p className="text-xs text-ink/50">{a.serviceName}</p>
              </div>
              <ReminderButton id={a.id} url={waLink(a.phone, text)} sent={a.reminderSent} />
            </div>
          );
        })}
      </div>
    </main>
  );
}
