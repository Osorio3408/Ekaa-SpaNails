import { prisma } from "./db";
import { holidayMap } from "./holidays";
import { addDays, hhmmToMin, localParts, toDate, weekdayOf } from "./time";

export async function loadContext(fromStr, toStr) {
  const [settings, workDays, breaks, closures, overrides, appts] = await Promise.all([
    prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } }),
    prisma.workDay.findMany(),
    prisma.break.findMany(),
    prisma.closure.findMany({ where: { startDate: { lte: toStr }, endDate: { gte: fromStr } } }),
    prisma.holidayOverride.findMany(),
    prisma.appointment.findMany({
      where: {
        status: { in: ["PENDING", "CONFIRMED"] },
        start: { lt: toDate(addDays(toStr, 1), 0) },
        end: { gt: toDate(fromStr, 0) },
      },
      select: { start: true, end: true },
    }),
  ]);
  const holidays = holidayMap(Number(fromStr.slice(0, 4)), Number(toStr.slice(0, 4)));
  return {
    settings,
    workDays,
    breaks,
    closures,
    openHolidays: new Set(overrides.map((o) => o.date)),
    holidays,
    appts,
  };
}

export function dayStatus(ctx, dateStr) {
  const wd = weekdayOf(dateStr);
  const day = ctx.workDays.find((w) => w.weekday === wd);
  if (!day || !day.isOpen) return { open: false, reason: "Cerrado" };
  const hol = ctx.holidays[dateStr];
  if (hol && ctx.settings.closeOnHolidays && !ctx.openHolidays.has(dateStr)) {
    return { open: false, reason: `Festivo: ${hol}` };
  }
  const full = ctx.closures.find((c) => c.startDate <= dateStr && c.endDate >= dateStr && c.startMin == null);
  if (full) return { open: false, reason: full.reason || "No disponible" };
  return { open: true, day };
}

export function slotsForDate(ctx, dateStr, durationMin, { ignoreNotice = false } = {}) {
  const st = dayStatus(ctx, dateStr);
  if (!st.open) return [];
  const { settings } = ctx;
  const wd = weekdayOf(dateStr);
  const dayStart = hhmmToMin(st.day.start);
  const dayEnd = hhmmToMin(st.day.end);

  const busy = [];
  for (const b of ctx.breaks) {
    if (b.weekday == null || b.weekday === wd) busy.push([hhmmToMin(b.start), hhmmToMin(b.end)]);
  }
  for (const c of ctx.closures) {
    if (c.startDate <= dateStr && c.endDate >= dateStr && c.startMin != null) {
      busy.push([c.startMin, c.endMin ?? 1440]);
    }
  }
  const base = toDate(dateStr, 0).getTime();
  for (const a of ctx.appts) {
    busy.push([(a.start.getTime() - base) / 60000, (a.end.getTime() - base) / 60000]);
  }

  const minStart = ignoreNotice ? 0 : Date.now() + settings.minNoticeHours * 3600000;
  const step = settings.slotStepMin || 30;
  const out = [];
  for (let t = dayStart; t + durationMin <= dayEnd; t += step) {
    if (toDate(dateStr, t).getTime() < minStart) continue;
    const end = t + durationMin;
    if (busy.some(([s, e]) => t < e && end > s)) continue;
    out.push(t);
  }
  return out;
}

// ¿Cabe una cita de `durationMin` minutos que empieza en `startMin` ese día?
// Revisa la cita completa (inicio a fin) contra el horario, los descansos, los bloqueos y las demás citas.
// Devuelve null si cabe, o { kind, message } con el primer motivo por el que no cabe.
// kind: "closed" | "hours" | "break" | "block" | "appointment"
export function conflictAt(ctx, dateStr, startMin, durationMin) {
  const endMin = startMin + durationMin;
  const st = dayStatus(ctx, dateStr);
  if (!st.open) return { kind: "closed", message: `Ese día no se atiende (${st.reason}).` };

  const dayStart = hhmmToMin(st.day.start);
  const dayEnd = hhmmToMin(st.day.end);
  if (startMin < dayStart || endMin > dayEnd) {
    return {
      kind: "hours",
      message: `Con ${durationLabel(durationMin)} de servicios, la cita iría de ${clock(startMin)} a ${clock(endMin)}, fuera del horario de atención (${clock(dayStart)} a ${clock(dayEnd)}).`,
    };
  }

  // Orden de revisión: primero otras citas (lo más importante), luego bloqueos y por último descansos
  const wd = weekdayOf(dateStr);
  const overlaps = (s, e) => startMin < e && endMin > s;
  const span = `La cita iría de ${clock(startMin)} a ${clock(endMin)}`;
  const base = toDate(dateStr, 0).getTime();
  for (const a of ctx.appts) {
    const s = (a.start.getTime() - base) / 60000;
    const e = (a.end.getTime() - base) / 60000;
    if (overlaps(s, e)) return { kind: "appointment", message: `${span} y se cruza con otra cita (de ${clock(s)} a ${clock(e)}).` };
  }
  for (const c of ctx.closures) {
    if (c.startDate > dateStr || c.endDate < dateStr || c.startMin == null) continue;
    const e = c.endMin ?? 1440;
    if (overlaps(c.startMin, e)) {
      return { kind: "block", message: `${span} y se cruza con un bloqueo (de ${clock(c.startMin)} a ${clock(e)}${c.reason ? `, ${c.reason}` : ""}).` };
    }
  }
  for (const b of ctx.breaks) {
    if (b.weekday != null && b.weekday !== wd) continue;
    const s = hhmmToMin(b.start);
    const e = hhmmToMin(b.end);
    if (overlaps(s, e)) return { kind: "break", message: `${span} y se cruza con el descanso "${b.label}" (de ${clock(s)} a ${clock(e)}).` };
  }
  return null;
}

function clock(min) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${h >= 12 && h < 24 ? "p. m." : "a. m."}`;
}
function durationLabel(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}

// Minutos en que el estudio atiende ese día: horario del día menos descansos y bloqueos por horas.
// 0 si está cerrado (día libre, festivo o bloqueo de día completo). Se usa para calcular la ocupación.
export function workMinutes(ctx, dateStr) {
  const st = dayStatus(ctx, dateStr);
  if (!st.open) return 0;
  const wd = weekdayOf(dateStr);
  const dayStart = hhmmToMin(st.day.start);
  const dayEnd = hhmmToMin(st.day.end);
  const off = [];
  for (const b of ctx.breaks) if (b.weekday == null || b.weekday === wd) off.push([hhmmToMin(b.start), hhmmToMin(b.end)]);
  for (const c of ctx.closures) {
    if (c.startDate <= dateStr && c.endDate >= dateStr && c.startMin != null) off.push([c.startMin, c.endMin ?? 1440]);
  }
  // Une los tramos que se cruzan y descuenta solo lo que cae dentro del horario
  off.sort((a, b) => a[0] - b[0]);
  let blocked = 0;
  let cur = null;
  for (const [s0, e0] of off) {
    const s = Math.max(s0, dayStart);
    const e = Math.min(e0, dayEnd);
    if (e <= s) continue;
    if (cur && s <= cur[1]) cur[1] = Math.max(cur[1], e);
    else {
      if (cur) blocked += cur[1] - cur[0];
      cur = [s, e];
    }
  }
  if (cur) blocked += cur[1] - cur[0];
  return Math.max(0, dayEnd - dayStart - blocked);
}

export function maxDate(settings, today) {
  return addDays(today, settings.maxAdvanceDays);
}

export { localParts };
