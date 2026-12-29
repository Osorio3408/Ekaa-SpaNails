import { guardPage } from "@/lib/auth";
import { Cake, Hourglass, RotateCcw } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings, waLink } from "@/lib/settings";
import { siteUrl } from "@/lib/site";
import { appointmentItems } from "@/lib/booking";
import { isAnon } from "@/lib/clients";
import { addDays, formatDateLong, formatDateShort, formatTime, localParts, toDate, todayStr } from "@/lib/time";
import { markInvited, setWaitlistStatus } from "../../actions";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/submit-button";
import ReminderButton from "./ReminderButton";
import WaActionButton from "../_agenda/WaActionButton";

export const dynamic = "force-dynamic";

const first = (n) => n.trim().split(/\s+/)[0];

export default async function RemindersPage() {
  await guardPage();
  const today = todayStr();
  const s = await getSettings();
  const base = siteUrl();
  const [appts, doneAll, futureActive, profiles, waitlist, services] = await Promise.all([
    prisma.appointment.findMany({
      where: { status: { in: ["PENDING", "CONFIRMED"] }, start: { gte: new Date(), lt: toDate(addDays(today, 3), 0) } },
      orderBy: { start: "asc" },
    }),
    prisma.appointment.findMany({ where: { status: "DONE" }, orderBy: { start: "desc" }, take: 2000 }),
    prisma.appointment.findMany({ where: { status: { in: ["PENDING", "CONFIRMED"] }, start: { gte: new Date() } }, select: { phone: true } }),
    prisma.clientProfile.findMany(),
    prisma.waitlistEntry.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.service.findMany({ where: { rebookWeeks: { gt: 0 } }, select: { id: true, name: true, rebookWeeks: true } }),
  ]);

  // ---- Recordatorios de citas por día ----
  const groups = [];
  for (const a of appts) {
    const p = localParts(a.start);
    let g = groups.find((x) => x.date === p.dateStr);
    if (!g) groups.push((g = { date: p.dateStr, items: [] }));
    g.items.push({ a, p });
  }
  const label = (d) => (d === today ? "Hoy" : d === addDays(today, 1) ? "Mañana" : formatDateLong(d));
  const pending = appts.filter((a) => !a.reminderSent).length;

  // ---- Invitar a volver: último servicio realizado con "volver en X semanas" ya cumplido ----
  const profileBy = new Map(profiles.map((p) => [p.phone, p]));
  const withFuture = new Set(futureActive.map((a) => a.phone));
  const rebookBy = new Map(services.map((x) => [x.id, x]));
  const seen = new Set();
  const invite = [];
  for (const a of doneAll) {
    if (seen.has(a.phone) || isAnon(a.phone)) continue;
    seen.add(a.phone); // solo la cita realizada más reciente de cada clienta
    if (withFuture.has(a.phone)) continue;
    const svc = appointmentItems(a).map((i) => rebookBy.get(i.id)).filter(Boolean).sort((x, y) => x.rebookWeeks - y.rebookWeeks)[0];
    if (!svc) continue;
    const due = new Date(a.start.getTime() + svc.rebookWeeks * 7 * 86400000);
    if (due > new Date(Date.now() + 3 * 86400000)) continue;
    const prof = profileBy.get(a.phone);
    if (prof?.lastInvitedAt && prof.lastInvitedAt > due) continue; // ya se invitó para este retoque
    invite.push({ a, svc, due });
  }
  invite.sort((x, y) => x.due - y.due);

  // ---- Cumpleaños en los próximos 7 días ----
  const nextDays = Array.from({ length: 7 }, (_, i) => addDays(today, i).slice(5));
  const bdayProfiles = profiles.filter((p) => p.birthday && nextDays.includes(p.birthday));
  // Nombre de la cita más reciente de cada cumpleañera (aunque aún no tenga citas realizadas)
  const nameRows = bdayProfiles.length
    ? await prisma.appointment.findMany({
        where: { phone: { in: bdayProfiles.map((p) => p.phone) } },
        orderBy: { start: "desc" },
        distinct: ["phone"],
        select: { phone: true, clientName: true },
      })
    : [];
  const lastName = new Map(nameRows.map((r) => [r.phone, r.clientName]));
  const birthdays = bdayProfiles
    .map((p) => ({ p, name: lastName.get(p.phone) || "", inDays: nextDays.indexOf(p.birthday) }))
    .filter((x) => x.name)
    .sort((x, y) => x.inDays - y.inDays);

  // Las solicitudes para un día que ya pasó no se muestran (la tarea diaria las borra)
  const waiting = waitlist.filter((w) => w.status === "ESPERANDO" && (!w.preferredDate || w.preferredDate >= today));
  const contacted = waitlist.filter((w) => w.status === "CONTACTADA");

  return (
    <main className="space-y-8 px-5 pt-6">
      {/* Recordatorios */}
      <section>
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
            <div key={g.date}>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-ink/55">{label(g.date)}</h2>
              <div className="space-y-3">
                {g.items.map(({ a, p }) => {
                  const when = p.dateStr === today ? "hoy" : p.dateStr === addDays(today, 1) ? "mañana" : `el ${formatDateLong(p.dateStr)}`;
                  const text = `Hola ${first(a.clientName)} 💅 Te recordamos tu cita en ${s.salonName} ${when} a las ${formatTime(p.min)} para ${a.serviceName}.${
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
                        {a.status === "PENDING" && <span className="chip mt-1 bg-amber-100 text-amber-800">Sin confirmar</span>}
                      </div>
                      <ReminderButton id={a.id} url={waLink(a.phone, text)} sent={a.reminderSent} />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Invitar a volver */}
      <section>
        <h2 className="flex items-center gap-2 font-serif text-xl text-primary">
          <RotateCcw className="h-5 w-5" /> Invitar a volver
        </h2>
        <p className="mt-1 text-sm text-ink/60">
          Clientas a las que ya les toca el retoque y no tienen cita. Se calcula con “Volver en X semanas” de cada servicio (en Servicios).
        </p>
        {services.length === 0 && (
          <p className="card mt-3 text-sm text-ink/60">Para usar esta lista, pon “Sugerir volver en” en tus servicios (por ejemplo, 3 semanas para el semipermanente).</p>
        )}
        {services.length > 0 && invite.length === 0 && <p className="card mt-3 text-center text-sm text-ink/60">Nadie pendiente por ahora.</p>}
        <div className="mt-3 space-y-3">
          {invite.map(({ a, svc, due }) => {
            const ids = appointmentItems(a).map((i) => i.id).filter(Boolean).join(",");
            const text = `Hola ${first(a.clientName)} 💅 ¿Cómo van tus uñas? Ya es tiempo de tu retoque de ${svc.name}. Reserva tu cita aquí en un minuto: ${base}/reservar?servicio=${ids}`;
            return (
              <div key={a.phone} className="card flex items-center gap-3 !p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{a.clientName}</p>
                  <p className="truncate text-xs text-ink/60">
                    {svc.name} el {formatDateShort(localParts(a.start).dateStr)} · retoque desde el {formatDateShort(localParts(due).dateStr)}
                  </p>
                </div>
                <WaActionButton url={waLink(a.phone, text)} action={markInvited} fields={{ phone: a.phone }} variant="default" size="sm">
                  Invitar
                </WaActionButton>
              </div>
            );
          })}
        </div>
      </section>

      {/* Cumpleaños */}
      <section>
        <h2 className="flex items-center gap-2 font-serif text-xl text-primary">
          <Cake className="h-5 w-5" /> Cumpleaños de la semana
        </h2>
        {birthdays.length === 0 ? (
          <p className="mt-2 text-sm text-ink/60">Nadie cumple años esta semana. Los cumpleaños se anotan en la ficha de cada clienta o al reservar.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {birthdays.map(({ p, name, inDays }) => {
              const msg =
                s.birthdayMessage ||
                `¡Feliz cumpleaños, ${first(name)}! 🎉 En ${s.salonName} queremos celebrarte. Reserva tu cita aquí: ${base}/reservar`;
              return (
                <div key={p.phone} className="card flex items-center gap-3 !p-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{name}</p>
                    <p className="text-xs text-ink/60">{inDays === 0 ? "¡Hoy!" : inDays === 1 ? "Mañana" : `En ${inDays} días`}</p>
                  </div>
                  <Button asChild size="sm">
                    <a href={waLink(p.phone, msg.replace("{nombre}", first(name)))}>Felicitar</a>
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Lista de espera */}
      <section id="espera" className="scroll-mt-6">
        <h2 className="flex items-center gap-2 font-serif text-xl text-primary">
          <Hourglass className="h-5 w-5" /> Lista de espera
        </h2>
        <p className="mt-1 text-sm text-ink/60">Clientas que no encontraron la hora que querían. Escríbeles cuando se libere un espacio.</p>
        {waiting.length === 0 && <p className="card mt-3 text-center text-sm text-ink/60">No hay nadie esperando.</p>}
        <div className="mt-3 space-y-3">
          {[...waiting, ...contacted].map((w) => {
            const text = `Hola ${first(w.name)} 💅 Se liberó un espacio en ${s.salonName}${
              w.preferredDate ? ` para el ${formatDateLong(w.preferredDate).toLowerCase()}` : ""
            }. Reserva aquí antes de que lo tome otra persona: ${base}/reservar${w.serviceIds ? `?servicio=${w.serviceIds}` : ""}`;
            return (
              <div key={w.id} className={`card space-y-2 !p-4 ${w.status === "CONTACTADA" ? "opacity-70" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{w.name}</p>
                    <p className="text-xs text-ink/60">
                      {w.serviceNames || "Sin servicio"} · {w.preferredDate ? `prefiere el ${formatDateShort(w.preferredDate)}` : "cualquier día"}
                    </p>
                    {w.notes && <p className="mt-1 text-xs italic text-ink/60">“{w.notes}”</p>}
                  </div>
                  {w.status === "CONTACTADA" && <span className="chip shrink-0 bg-emerald-100 text-emerald-800">Contactada</span>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <WaActionButton url={waLink(w.phone, text)} action={setWaitlistStatus} fields={{ id: w.id, status: "CONTACTADA" }} variant="default">
                    Avisar que hay espacio
                  </WaActionButton>
                  <form action={setWaitlistStatus}>
                    <input type="hidden" name="id" value={w.id} />
                    <input type="hidden" name="status" value="BORRAR" />
                    <SubmitButton size="xs" variant="ghost">Quitar</SubmitButton>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
