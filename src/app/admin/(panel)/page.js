import { guardPage } from "@/lib/auth";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarDays, CalendarRange, ChevronLeft, ChevronRight, Clock, List, Lock, Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings, waLink } from "@/lib/settings";
import { siteUrl } from "@/lib/site";
import { loadContext } from "@/lib/availability";
import {
  addDays, formatDateLong, formatDateShort, formatMoney, formatTime, isDateStr, localParts, toDate, todayStr, weekdayOf,
} from "@/lib/time";
import { holidayMap } from "@/lib/holidays";
import { setStatus } from "../actions";
import ClosureForm from "./horario/ClosureForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { SubmitButton } from "@/components/submit-button";
import { AppointmentCard } from "./_agenda/AppointmentCard";
import { TimeGrid } from "./_agenda/TimeGrid";
import WaActionButton from "./_agenda/WaActionButton";

export const dynamic = "force-dynamic";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const VIEWS = [
  ["lista", "Día", List],
  ["horas", "Horas", Clock],
  ["semana", "Semana", CalendarRange],
  ["mes", "Mes", CalendarDays],
];
const href = (vista, fecha) => `/admin?vista=${vista}&fecha=${fecha}`;
const monday = (d) => addDays(d, -((weekdayOf(d) + 6) % 7));

function ListSkeleton() {
  return (
    <div className="mt-4 space-y-3">
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
    </div>
  );
}

export default async function AgendaPage({ searchParams }) {
  await guardPage();
  const today = todayStr();
  const date = isDateStr(searchParams?.fecha) ? searchParams.fecha : today;
  const vista = VIEWS.some(([v]) => v === searchParams?.vista) ? searchParams.vista : "lista";

  return (
    <main className="px-5 pt-6">
      <div className="flex items-center justify-between">
        <h1 className="font-serif text-2xl text-primary">Agenda</h1>
        <Button asChild size="sm">
          <Link href={`/admin/citas/nueva?fecha=${date}`}>
            <Plus /> Nueva cita
          </Link>
        </Button>
      </div>

      <nav className="mt-4 grid grid-cols-4 rounded-2xl bg-primary/10 p-1 text-sm font-semibold" aria-label="Vista de la agenda">
        {VIEWS.map(([v, label, Icon]) => (
          <Link
            key={v}
            href={href(v, date)}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-xl transition ${vista === v ? "bg-white text-primary shadow" : "text-ink/60"}`}
          >
            <Icon className="h-4 w-4" /> <span className="text-xs sm:text-sm">{label}</span>
          </Link>
        ))}
      </nav>

      <Suspense fallback={<Skeleton className="mt-3 h-14 w-full" />}>
        <PendingBox vista={vista} />
      </Suspense>
      <Suspense fallback={null}>
        <ToCloseBox />
      </Suspense>

      {vista === "mes" && (
        <>
          <Suspense key={`m-${date.slice(0, 7)}`} fallback={<Skeleton className="mt-4 h-72 w-full" />}>
            <MonthGrid date={date} today={today} />
          </Suspense>
          <Suspense key={`d-${date}`} fallback={<ListSkeleton />}>
            <DayList date={date} />
          </Suspense>
        </>
      )}

      {vista === "semana" && (
        <Suspense key={`w-${monday(date)}`} fallback={<Skeleton className="mt-4 h-96 w-full" />}>
          <WeekView date={date} today={today} />
        </Suspense>
      )}

      {(vista === "lista" || vista === "horas") && (
        <>
          <DayNav date={date} today={today} vista={vista} />
          <Suspense key={`d-${date}-${vista}`} fallback={<ListSkeleton />}>
            {vista === "horas" ? <DayHours date={date} today={today} /> : <DayList date={date} />}
          </Suspense>
          <QuickBlock date={date} />
        </>
      )}
    </main>
  );
}

function DayNav({ date, today, vista }) {
  return (
    <div className="mt-4 flex items-center justify-between rounded-2xl bg-white p-2 ring-1 ring-primary/10">
      <Button asChild variant="outline" size="icon">
        <Link href={href(vista, addDays(date, -1))} aria-label="Día anterior"><ChevronLeft /></Link>
      </Button>
      <div className="text-center">
        <p className="font-semibold">{formatDateLong(date)}</p>
        {date !== today && (
          <Link href={href(vista, today)} className="text-xs font-semibold text-primary underline">Ir a hoy</Link>
        )}
      </div>
      <Button asChild variant="outline" size="icon">
        <Link href={href(vista, addDays(date, 1))} aria-label="Día siguiente"><ChevronRight /></Link>
      </Button>
    </div>
  );
}

// Bloquear un rato del día sin ir a Horario (cita médica, diligencia, etc.)
async function QuickBlock({ date }) {
  const { salonName } = await getSettings();
  const base = siteUrl();
  return (
    <details className="mt-4 rounded-2xl bg-white ring-1 ring-primary/10">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-ink/70">
        <Lock className="h-4 w-4 text-primary" /> Bloquear un rato este día
      </summary>
      <div className="px-4 pb-4">
        <ClosureForm quickDate={date} salonName={salonName} base={base} />
        <p className="mt-2 text-xs text-ink/55">Las clientas no podrán reservar en ese rato. Lo quitas en Horario → Bloqueos.</p>
      </div>
    </details>
  );
}

// Citas que ya pasaron y siguen como pendientes o confirmadas: hay que marcarlas
// (Realizada, No asistió o Cancelada) para que Análisis y la ficha de la clienta sean exactos.
async function ToCloseBox() {
  const where = { status: { in: ["PENDING", "CONFIRMED"] }, end: { lt: new Date(), gte: new Date(Date.now() - 90 * 86400000) } };
  const [count, list] = await Promise.all([
    prisma.appointment.count({ where }),
    prisma.appointment.findMany({ where, orderBy: { start: "desc" }, take: 8, select: { id: true, start: true, clientName: true } }),
  ]);
  if (!count) return null;
  return (
    <details className="mt-3 rounded-2xl bg-sky-50 ring-1 ring-sky-200">
      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-sky-900">
        {count === 1 ? "1 cita pasada por cerrar" : `${count} citas pasadas por cerrar`}
        <span className="float-right text-sky-700">▾</span>
      </summary>
      <p className="px-4 text-xs text-sky-900/80">Márcalas como Realizada, No asistió o Cancelada para que los ingresos cuadren.</p>
      <ul className="divide-y divide-sky-200/70 px-4 pb-2">
        {list.map((a) => {
          const p = localParts(a.start);
          return (
            <li key={a.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <span className="min-w-0 truncate">
                <b>{a.clientName}</b> · {formatDateShort(p.dateStr)} {formatTime(p.min)}
              </span>
              <Button asChild size="xs" variant="outline">
                <Link href={`${href("lista", p.dateStr)}#cita-${a.id}`}>Ver</Link>
              </Button>
            </li>
          );
        })}
        {count > list.length && <li className="py-2 text-xs text-sky-900/70">y {count - list.length} más…</li>}
      </ul>
    </details>
  );
}

async function PendingBox({ vista }) {
  const where = { status: "PENDING", start: { gte: new Date() } };
  const [pending, total, s] = await Promise.all([
    prisma.appointment.findMany({ where, orderBy: { start: "asc" }, take: 15 }),
    prisma.appointment.count({ where }),
    getSettings(),
  ]);
  if (pending.length === 0) return null;
  const base = siteUrl();
  return (
    <details className="mt-3 rounded-2xl bg-amber-50 ring-1 ring-amber-200" open={pending.length <= 3}>
      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-amber-900">
        {total === 1 ? "1 cita pendiente por confirmar" : `${total} citas pendientes por confirmar`}
        <span className="float-right text-amber-700">▾</span>
      </summary>
      {total > pending.length && <p className="px-4 text-xs text-amber-900/80">Se muestran las {pending.length} más próximas.</p>}
      <ul className="divide-y divide-amber-200/70 px-4 pb-2">
        {pending.map((a) => {
          const p = localParts(a.start);
          const first = a.clientName.trim().split(/\s+/)[0];
          return (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0 text-sm">
                <p className="truncate font-semibold">{a.clientName}</p>
                <p className="text-amber-900/80">
                  {formatDateShort(p.dateStr)} · {formatTime(p.min)}
                  {a.depositReceived ? " · abono ✓" : a.proofImage ? " · comprobante subido" : ""}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button asChild size="xs" variant="outline">
                  <Link href={`${href(vista === "mes" ? "mes" : "lista", p.dateStr)}#cita-${a.id}`}>Ver</Link>
                </Button>
                <WaActionButton
                  variant="default"
                  url={waLink(a.phone, `Hola ${first} 💅 Tu cita en ${s.salonName} quedó confirmada: ${a.serviceName}, ${formatDateLong(p.dateStr).toLowerCase()} a las ${formatTime(p.min)}. Aquí puedes verla o cambiarla: ${base}/cita/${a.token}`)}
                  action={setStatus}
                  fields={{ id: a.id, status: "CONFIRMED" }}
                >
                  Confirmar
                </WaActionButton>
              </div>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

async function MonthGrid({ date, today }) {
  const [y, m] = date.split("-").map(Number);
  const first = `${y}-${String(m).padStart(2, "0")}-01`;
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lastStr = `${y}-${String(m).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;
  const prevMonth = addDays(first, -1).slice(0, 7) + "-01";
  const nextMonth = addDays(lastStr, 1);

  const appts = await prisma.appointment.findMany({
    where: { start: { gte: toDate(first, 0), lt: toDate(nextMonth, 0) }, status: { in: ["PENDING", "CONFIRMED", "DONE"] } },
    select: { start: true, status: true },
  });
  const counts = {};
  for (const a of appts) {
    const d = localParts(a.start).dateStr;
    const c = (counts[d] ||= { total: 0, pending: 0 });
    c.total++;
    if (a.status === "PENDING") c.pending++;
  }
  const holidays = holidayMap(y, y);
  const offset = (weekdayOf(first) + 6) % 7; // semana desde lunes
  const cells = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  return (
    <div className="mt-4 rounded-3xl bg-white p-3 shadow-soft ring-1 ring-primary/10">
      <div className="mb-2 flex items-center justify-between">
        <Button asChild variant="ghost" size="icon">
          <Link href={href("mes", prevMonth)} aria-label="Mes anterior"><ChevronLeft /></Link>
        </Button>
        <p className="font-serif text-lg capitalize">{MONTHS[m - 1]} {y}</p>
        <Button asChild variant="ghost" size="icon">
          <Link href={href("mes", nextMonth)} aria-label="Mes siguiente"><ChevronRight /></Link>
        </Button>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] font-semibold uppercase text-ink/55">
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
          <span key={i} className="py-1">{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (!day) return <span key={`e${i}`} />;
          const ds = `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const c = counts[ds];
          const selected = ds === date;
          const isHoliday = !!holidays[ds];
          return (
            <Link
              key={ds}
              href={href("mes", ds)}
              title={holidays[ds] || undefined}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition active:scale-95 ${
                selected ? "bg-primary font-bold text-white shadow-soft" : ds === today ? "bg-primary/10 font-bold text-primary" : isHoliday ? "bg-gold/15 text-ink/70" : "hover:bg-primary/5"
              }`}
            >
              {day}
              {c && (
                <span className="mt-0.5 flex items-center gap-0.5">
                  <span className={`h-1.5 w-1.5 rounded-full ${selected ? "bg-white" : "bg-primary"}`} />
                  <span className={`text-[10px] font-semibold leading-none ${selected ? "text-white" : "text-primary"}`}>{c.total}</span>
                  {c.pending > 0 && <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />}
                </span>
              )}
            </Link>
          );
        })}
      </div>
      <p className="mt-3 flex items-center gap-3 text-[11px] text-ink/60">
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary" /> Citas</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-400" /> Pendientes</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-gold/40" /> Festivo</span>
      </p>
    </div>
  );
}

async function WeekView({ date, today }) {
  const mon = monday(date);
  const sun = addDays(mon, 6);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const [ctx, appts] = await Promise.all([
    loadContext(mon, sun),
    prisma.appointment.findMany({
      where: { start: { gte: toDate(mon, 0), lt: toDate(addDays(sun, 1), 0) }, status: { not: "CANCELLED" } },
      orderBy: { start: "asc" },
    }),
  ]);
  const revenue = appts.filter((a) => a.status !== "NOSHOW").reduce((t, a) => t + a.price, 0);
  return (
    <>
      <div className="mt-4 flex items-center justify-between rounded-2xl bg-white p-2 ring-1 ring-primary/10">
        <Button asChild variant="outline" size="icon">
          <Link href={href("semana", addDays(mon, -7))} aria-label="Semana anterior"><ChevronLeft /></Link>
        </Button>
        <div className="text-center">
          <p className="font-semibold">
            {formatDateShort(mon)} – {formatDateShort(sun)}
          </p>
          <p className="text-xs text-ink/60">
            {appts.length} cita(s) · {formatMoney(revenue)}
          </p>
        </div>
        <Button asChild variant="outline" size="icon">
          <Link href={href("semana", addDays(mon, 7))} aria-label="Semana siguiente"><ChevronRight /></Link>
        </Button>
      </div>
      <TimeGrid ctx={ctx} dates={dates} appts={appts} today={today} />
    </>
  );
}

async function DayHours({ date, today }) {
  const [ctx, appts] = await Promise.all([
    loadContext(date, date),
    prisma.appointment.findMany({
      where: { start: { gte: toDate(date, 0), lt: toDate(addDays(date, 1), 0) }, status: { not: "CANCELLED" } },
      orderBy: { start: "asc" },
    }),
  ]);
  return <TimeGrid ctx={ctx} dates={[date]} appts={appts} today={today} />;
}

async function DayList({ date }) {
  const [s, all] = await Promise.all([
    getSettings(),
    prisma.appointment.findMany({
      where: { start: { gte: toDate(date, 0), lt: toDate(addDays(date, 1), 0) } },
      orderBy: { start: "asc" },
    }),
  ]);
  const appts = all.filter((a) => a.status !== "CANCELLED");
  const cancelled = all.filter((a) => a.status === "CANCELLED");
  const holiday = holidayMap(Number(date.slice(0, 4)), Number(date.slice(0, 4)))[date];
  const total = appts.filter((a) => a.status !== "NOSHOW").reduce((t, a) => t + a.price, 0);
  const phones = [...new Set(appts.map((a) => a.phone))];
  const [reviewList, doneCounts, waiting] = await Promise.all([
    prisma.testimonial.findMany({
      where: { appointmentId: { in: appts.map((a) => a.id) } },
      select: { appointmentId: true, rating: true, text: true, active: true },
    }),
    prisma.appointment.groupBy({ by: ["phone"], where: { phone: { in: phones }, status: "DONE" }, _count: { _all: true } }),
    prisma.waitlistEntry.count({ where: { status: "ESPERANDO", OR: [{ preferredDate: date }, { preferredDate: "" }] } }),
  ]);
  const reviews = Object.fromEntries(reviewList.map((r) => [r.appointmentId, r]));
  const visits = Object.fromEntries(doneCounts.map((r) => [r.phone, r._count._all]));
  const base = siteUrl();

  return (
    <>
      {holiday && <p className="mt-3 rounded-2xl bg-gold/15 p-3 text-sm">🎉 Festivo: {holiday}</p>}
      {waiting > 0 && (
        <Link href="/admin/recordatorios#espera" className="mt-3 block rounded-2xl bg-primary/5 p-3 text-sm text-ink/80 ring-1 ring-primary/15">
          {waiting} clienta(s) en lista de espera para este día o cualquier día →
        </Link>
      )}
      <p className="mt-4 text-sm text-ink/60">
        {formatDateLong(date)} · {appts.length} cita(s) · {formatMoney(total)}
      </p>

      <div className="mt-3 space-y-3">
        {appts.length === 0 && (
          <div className="card text-center text-ink/60">
            <p>Sin citas este día.</p>
            <Link href={`/admin/citas/nueva?fecha=${date}`} className="mt-2 inline-block text-sm font-semibold text-primary underline">
              Agendar una cita
            </Link>
          </div>
        )}
        {appts.map((a) => (
          <AppointmentCard
            key={a.id}
            a={a}
            s={s}
            review={reviews[a.id]}
            visitsDone={a.status === "DONE" ? (visits[a.phone] || 1) - 1 : visits[a.phone] || 0}
            base={base}
          />
        ))}
      </div>

      {/* Canceladas del día: para ver el motivo o reactivarlas */}
      {cancelled.length > 0 && (
        <details className="mt-4 rounded-2xl bg-white ring-1 ring-primary/10">
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-ink/70">
            {cancelled.length === 1 ? "1 cita cancelada este día" : `${cancelled.length} citas canceladas este día`}
            <span className="float-right text-ink/50">▾</span>
          </summary>
          <div className="space-y-3 p-3 pt-0">
            {cancelled.map((a) => (
              <AppointmentCard key={a.id} a={a} s={s} visitsDone={visits[a.phone] || 0} base={base} />
            ))}
          </div>
        </details>
      )}
    </>
  );
}
