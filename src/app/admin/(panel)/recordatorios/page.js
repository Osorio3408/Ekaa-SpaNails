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

  const groups = [];
  for (const a of appts) {
    const p = localParts(a.start);
    let g = groups.find((x) => x.date === p.dateStr);
    if (!g) groups.push((g = { date: p.dateStr, items: [] }));
    g.items.push({ a, p });
  }
  const label = (d) => (d === today ? "Hoy" : d === addDays(today, 1) ? "Mañana" : formatDateLong(d));
  const pending = appts.filter((a) => !a.reminderSent).length;

  return (
    <main className="px-5 pt-6">
      <div className="flex items-end justify-between gap-3">
        <h1 className="font-serif text-2xl text-primary">Recordatorios</h1>
        {appts.length > 0 && (
          <span className={`chip ${pending ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
            {pending ? `${pending} por enviar` : "Todos enviados ✓"}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-ink/60">Citas de hoy y los próximos 2 días. Toca “Enviar” y se abre WhatsApp con el mensaje listo.</p>

      {appts.length === 0 && <p className="card mt-4 text-center text-ink/60">No hay citas próximas.</p>}
      <div className="mt-4 space-y-6">
        {groups.map((g) => (
          <section key={g.date}>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-ink/50">{label(g.date)}</h2>
            <div className="space-y-3">
              {g.items.map(({ a, p }) => {
                const when = p.dateStr === today ? "hoy" : p.dateStr === addDays(today, 1) ? "mañana" : `el ${formatDateLong(p.dateStr)}`;
                const text = `Hola ${a.clientName} 💅 Te recordamos tu cita en ${s.salonName} ${when} a las ${formatTime(p.min)} para ${a.serviceName}.${
                  s.address ? ` Te esperamos en ${s.address}.` : ""
                } Recuerda que tenemos ${s.lateToleranceMin} minutos de tolerancia. Si no puedes asistir, avísanos o cambia tu cita aquí: ${base}/cita/${a.token}`;
                return (
                  <div key={a.id} className={`card flex items-center gap-3 !p-4 ${a.reminderSent ? "opacity-70" : ""}`}>
                    <div className="w-16 shrink-0 text-center">
                      <p className="font-semibold text-primary">{formatTime(p.min).replace(" ", "\u00a0")}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{a.clientName}</p>
                      <p className="truncate text-xs text-ink/60">{a.serviceName}</p>
                      {a.status === "PENDING" && <span className="chip mt-1 inline-block bg-amber-100 text-amber-800">Sin confirmar</span>}
                    </div>
                    <ReminderButton id={a.id} url={waLink(a.phone, text)} sent={a.reminderSent} />
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
