import Link from "next/link";
import { hhmmToMin, localParts, minToHhmm, toDate, weekdayOf } from "@/lib/time";
import { dayStatus } from "@/lib/availability";
import { STATUS } from "./AppointmentCard";

const PX = 1.4; // píxeles por minuto (30 min ≈ 42 px, fácil de tocar)
const WD = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const COLORS = {
  PENDING: "bg-amber-100 text-amber-900 ring-amber-300",
  CONFIRMED: "bg-primary/15 text-ink ring-primary/40",
  DONE: "bg-sky-100 text-sky-900 ring-sky-300",
  NOSHOW: "bg-gray-200 text-gray-600 ring-gray-300",
};

// Vista por horas de uno o varios días (día o semana).
// Cada espacio libre de media hora es un enlace a "Nueva cita" con fecha y hora ya puestas.
export function TimeGrid({ ctx, dates, appts, today }) {
  const days = dates.map((d) => {
    const st = dayStatus(ctx, d);
    const wd = weekdayOf(d);
    const start = st.open ? hhmmToMin(st.day.start) : null;
    const end = st.open ? hhmmToMin(st.day.end) : null;
    const base = toDate(d, 0).getTime();
    const blocks = [];
    for (const b of ctx.breaks) {
      if (b.weekday == null || b.weekday === wd) blocks.push({ s: hhmmToMin(b.start), e: hhmmToMin(b.end), label: b.label, kind: "break" });
    }
    for (const c of ctx.closures) {
      if (c.startDate <= d && c.endDate >= d && c.startMin != null) blocks.push({ s: c.startMin, e: c.endMin ?? 1440, label: c.reason || "Bloqueo", kind: "block" });
    }
    const dayAppts = appts
      .filter((a) => localParts(a.start).dateStr === d && a.status !== "CANCELLED")
      .map((a) => ({ a, s: (a.start.getTime() - base) / 60000, e: (a.end.getTime() - base) / 60000 }));
    return { d, st, start, end, blocks, dayAppts };
  });

  const openDays = days.filter((x) => x.st.open);
  const startMin = Math.min(...openDays.map((x) => x.start), ...days.flatMap((x) => x.dayAppts.map((y) => y.s)), 9 * 60);
  const endMin = Math.max(...openDays.map((x) => x.end), ...days.flatMap((x) => x.dayAppts.map((y) => y.e)), 18 * 60);
  const from = Math.floor(startMin / 60) * 60;
  const to = Math.ceil(endMin / 60) * 60;
  const height = (to - from) * PX;
  const hours = [];
  for (let h = from; h <= to; h += 60) hours.push(h);
  // Mismo intervalo que usan las clientas al reservar (Ajustes → intervalo de horas); mínimo 15 min para que se pueda tocar
  const step = Math.max(15, ctx.settings?.slotStepMin || 30);
  const many = dates.length > 1;

  return (
    <div className="mt-4 overflow-x-auto rounded-3xl bg-white p-3 shadow-soft ring-1 ring-primary/10">
      <div className={`flex ${many ? "min-w-[44rem]" : ""}`}>
        {/* Horas */}
        <div className="relative w-12 shrink-0" style={{ height: height + 28 }}>
          {hours.map((h) => (
            <span key={h} className="absolute right-2 -translate-y-1/2 text-[10px] text-ink/55" style={{ top: 28 + (h - from) * PX }}>
              {minToHhmm(h)}
            </span>
          ))}
        </div>
        {days.map(({ d, st, start, end, blocks, dayAppts }) => (
          <div key={d} className="min-w-0 flex-1 border-l border-primary/10">
            <Link
              href={`/admin?vista=lista&fecha=${d}`}
              className={`block h-7 truncate text-center text-xs font-semibold ${d === today ? "text-primary" : "text-ink/70"}`}
            >
              {many ? `${WD[weekdayOf(d)]} ${Number(d.slice(8))}` : st.open ? "" : st.reason}
            </Link>
            <div className="relative" style={{ height }}>
              {hours.map((h) => (
                <div key={h} className="absolute inset-x-0 border-t border-primary/5" style={{ top: (h - from) * PX }} />
              ))}
              {!st.open && (
                <div className="absolute inset-0 flex items-center justify-center bg-ink/5 text-[11px] text-ink/50">
                  <span className="-rotate-90 whitespace-nowrap">{st.reason}</span>
                </div>
              )}
              {/* Espacios libres: tocar para agendar */}
              {st.open &&
                Array.from({ length: Math.max(0, (end - start) / step) }, (_, i) => start + i * step).map((t) => {
                  const busy =
                    blocks.some((b) => t < b.e && t + step > b.s) || dayAppts.some((y) => t < y.e && t + step > y.s);
                  if (busy) return null;
                  return (
                    <Link
                      key={t}
                      href={`/admin/citas/nueva?fecha=${d}&hora=${minToHhmm(t)}`}
                      title={`Agendar a las ${minToHhmm(t)}`}
                      className="group absolute inset-x-0.5 flex items-center justify-center rounded-md text-[10px] text-primary/25 transition hover:bg-primary/5 hover:text-primary active:bg-primary/10"
                      style={{ top: (t - from) * PX + 1, height: step * PX - 2 }}
                    >
                      {many ? "+" : `+ ${minToHhmm(t)}`}
                    </Link>
                  );
                })}
              {/* Descansos y bloqueos */}
              {blocks.map((b, i) => (
                <div
                  key={`b${i}`}
                  className={`absolute inset-x-0.5 overflow-hidden rounded-lg px-1.5 py-0.5 text-[10px] ${
                    b.kind === "block" ? "bg-ink/10 text-ink/70" : "bg-[repeating-linear-gradient(45deg,rgba(0,0,0,0.04)_0_6px,transparent_6px_12px)] text-ink/55"
                  }`}
                  style={{ top: (b.s - from) * PX, height: Math.max(14, (b.e - b.s) * PX) }}
                >
                  {b.label}
                </div>
              ))}
              {/* Citas */}
              {dayAppts.map(({ a, s, e }) => (
                <Link
                  key={a.id}
                  href={`/admin?vista=lista&fecha=${d}#cita-${a.id}`}
                  className={`absolute inset-x-1 overflow-hidden rounded-xl px-2 py-1 text-[11px] leading-tight ring-1 ${COLORS[a.status] || COLORS.CONFIRMED}`}
                  style={{ top: (s - from) * PX + 1, height: Math.max(22, (e - s) * PX - 2) }}
                  title={`${a.clientName} · ${a.serviceName} · ${STATUS[a.status]?.[0] || ""}`}
                >
                  <span className="block font-semibold">{minToHhmm(s)} {a.clientName}</span>
                  {!many && <span className="block truncate opacity-80">{a.serviceName}</span>}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-center text-[11px] text-ink/55">Toca un espacio libre para agendar a esa hora.</p>
    </div>
  );
}
