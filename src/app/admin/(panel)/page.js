import Link from "next/link";
import { Suspense } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, List, Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings, waLink } from "@/lib/settings";
import {
  addDays, formatDateLong, formatDateShort, formatDuration, formatMoney, formatTime, isDateStr, localParts, toDate, todayStr, weekdayOf,
} from "@/lib/time";
import { holidayMap } from "@/lib/holidays";
import { setStatus } from "../actions";
import { canReview } from "@/lib/reviews";
import ReviewLink from "./ReviewLink";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SubmitButton } from "@/components/submit-button";

export const dynamic = "force-dynamic";

const STATUS = {
  PENDING: ["Pendiente", "bg-amber-100 text-amber-800"],
  CONFIRMED: ["Confirmada", "bg-emerald-100 text-emerald-800"],
  CANCELLED: ["Cancelada", "bg-red-100 text-red-700"],
  NOSHOW: ["No asistió", "bg-gray-200 text-gray-700"],
  DONE: ["Realizada", "bg-sky-100 text-sky-800"],
};
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const href = (vista, fecha) => `/admin?vista=${vista}&fecha=${fecha}`;

function StatusBtn({ id, status, children, variant = "outline" }) {
  return (
    <form action={setStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton size="xs" variant={variant}>{children}</SubmitButton>
    </form>
  );
}

function ListSkeleton() {
  return (
    <div className="mt-4 space-y-3">
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
    </div>
  );
}

export default function AgendaPage({ searchParams }) {
  const today = todayStr();
  const date = isDateStr(searchParams?.fecha) ? searchParams.fecha : today;
  const vista = searchParams?.vista === "mes" ? "mes" : "lista";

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

      <div className="mt-4 grid grid-cols-2 rounded-2xl bg-primary/10 p-1 text-sm font-semibold">
        {[
          ["lista", "Día", List],
          ["mes", "Calendario", CalendarDays],
        ].map(([v, label, Icon]) => (
          <Link
            key={v}
            href={href(v, date)}
            className={`flex h-10 items-center justify-center gap-2 rounded-xl transition ${vista === v ? "bg-white text-primary shadow" : "text-ink/60"}`}
          >
            <Icon className="h-4 w-4" /> {label}
          </Link>
        ))}
      </div>

      <Suspense fallback={<Skeleton className="mt-3 h-14 w-full" />}>
        <PendingBox vista={vista} />
      </Suspense>

      {vista === "mes" ? (
        <Suspense key={`m-${date.slice(0, 7)}`} fallback={<Skeleton className="mt-4 h-72 w-full" />}>
          <MonthGrid date={date} today={today} />
        </Suspense>
      ) : (
        <DayNav date={date} today={today} />
      )}

      <Suspense key={`d-${date}-${vista}`} fallback={<ListSkeleton />}>
        <DayList date={date} />
      </Suspense>
    </main>
  );
}

function DayNav({ date, today }) {
  return (
    <div className="mt-4 flex items-center justify-between rounded-2xl bg-white p-2 ring-1 ring-primary/10">
      <Button asChild variant="outline" size="icon">
        <Link href={href("lista", addDays(date, -1))} aria-label="Día anterior"><ChevronLeft /></Link>
      </Button>
      <div className="text-center">
        <p className="font-semibold">{formatDateLong(date)}</p>
        {date !== today && (
          <Link href={href("lista", today)} className="text-xs font-semibold text-primary underline">Ir a hoy</Link>
        )}
      </div>
      <Button asChild variant="outline" size="icon">
        <Link href={href("lista", addDays(date, 1))} aria-label="Día siguiente"><ChevronRight /></Link>
      </Button>
    </div>
  );
}

async function PendingBox({ vista }) {
  const pending = await prisma.appointment.findMany({
    where: { status: "PENDING", start: { gte: new Date() } },
    orderBy: { start: "asc" },
    take: 15,
  });
  if (pending.length === 0) return null;
  return (
    <details className="mt-3 rounded-2xl bg-amber-50 ring-1 ring-amber-200" open={pending.length <= 3}>
      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-amber-900">
        {pending.length === 1 ? "1 cita pendiente por confirmar" : `${pending.length} citas pendientes por confirmar`}
        <span className="float-right text-amber-700">▾</span>
      </summary>
      <ul className="divide-y divide-amber-200/70 px-4 pb-2">
        {pending.map((a) => {
          const p = localParts(a.start);
          return (
            <li key={a.id} className="flex items-center justify-between gap-2 py-2.5">
              <div className="min-w-0 text-sm">
                <p className="truncate font-semibold">{a.clientName}</p>
                <p className="text-amber-900/80">
                  {formatDateShort(p.dateStr)} · {formatTime(p.min)}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button asChild size="xs" variant="outline">
                  <Link href={`${href(vista, p.dateStr)}#cita-${a.id}`}>Ver</Link>
                </Button>
                <StatusBtn id={a.id} status="CONFIRMED" variant="default">Confirmar</StatusBtn>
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
      <div className="grid grid-cols-7 text-center text-[11px] font-semibold uppercase text-ink/40">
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
      <p className="mt-3 flex items-center gap-3 text-[11px] text-ink/50">
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary" /> Citas</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-400" /> Pendientes</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-gold/40" /> Festivo</span>
      </p>
    </div>
  );
}

async function DayList({ date }) {
  const s = await getSettings();
  const appts = await prisma.appointment.findMany({
    where: { start: { gte: toDate(date, 0), lt: toDate(addDays(date, 1), 0) }, status: { not: "CANCELLED" } },
    orderBy: { start: "asc" },
  });
  const holiday = holidayMap(Number(date.slice(0, 4)), Number(date.slice(0, 4)))[date];
  const total = appts.filter((a) => a.status !== "NOSHOW").reduce((t, a) => t + a.price, 0);
  const reviewList = await prisma.testimonial.findMany({
    where: { appointmentId: { in: appts.map((a) => a.id) } },
    select: { appointmentId: true, rating: true, text: true, active: true },
  });
  const reviews = Object.fromEntries(reviewList.map((r) => [r.appointmentId, r]));

  return (
    <>
      {holiday && <p className="mt-3 rounded-2xl bg-gold/15 p-3 text-sm">🎉 Festivo: {holiday}</p>}
      <p className="mt-4 text-sm text-ink/60">
        {formatDateLong(date)} · {appts.length} cita(s) · {formatMoney(total)}
      </p>

      <div className="mt-3 space-y-3">
        {appts.length === 0 && <p className="card text-center text-ink/60">Sin citas este día.</p>}
        {appts.map((a) => {
          const p = localParts(a.start);
          const e = localParts(a.end);
          const [label, cls] = STATUS[a.status];
          const open = ["PENDING", "CONFIRMED"].includes(a.status);
          return (
            <div key={a.id} id={`cita-${a.id}`} className="card scroll-mt-4 space-y-2 target:ring-2 target:ring-primary">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-primary">
                    {formatTime(p.min)} – {formatTime(e.min)}
                  </p>
                  <p className="font-semibold">{a.clientName}</p>
                  <p className="text-sm text-ink/70">
                    {a.serviceName} · {formatDuration(Math.round((a.end - a.start) / 60000))} · {formatMoney(a.price)}
                  </p>
                  {a.notes && <p className="mt-1 text-sm italic text-ink/60">“{a.notes}”</p>}
                  {a.photoConsent && <p className="mt-1 text-xs font-medium text-emerald-700">📷 Autorizó fotos de manos/uñas</p>}
                </div>
                <span className={`chip ${cls}`}>{label}</span>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button asChild size="xs" variant="outline">
                  <a href={waLink(a.phone, `Hola ${a.clientName}, te escribimos de ${s.salonName}.`)}>WhatsApp</a>
                </Button>
                {a.status === "PENDING" && <StatusBtn id={a.id} status="CONFIRMED" variant="default">Confirmar</StatusBtn>}
                {open && <StatusBtn id={a.id} status="DONE">Realizada</StatusBtn>}
                {open && <StatusBtn id={a.id} status="NOSHOW">No asistió</StatusBtn>}
                {open && <StatusBtn id={a.id} status="CANCELLED" variant="danger">Cancelar</StatusBtn>}
                {!open && <StatusBtn id={a.id} status="CONFIRMED">Reactivar</StatusBtn>}
              </div>
              {reviews[a.id] ? (
                <Link
                  href="/admin/pagina?tab=opiniones"
                  className="flex items-center gap-2 rounded-2xl bg-gold/10 p-2.5 text-xs text-ink/70"
                >
                  <span className="font-semibold text-gold">{"★".repeat(reviews[a.id].rating)}</span>
                  <span className="min-w-0 flex-1 truncate">“{reviews[a.id].text}”</span>
                  <span className="shrink-0 font-semibold text-primary">{reviews[a.id].active ? "Publicada" : "Revisar"}</span>
                </Link>
              ) : (
                canReview(a) && <ReviewLink reviewToken={a.reviewToken} phone={a.phone} clientName={a.clientName} salonName={s.salonName} />
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
