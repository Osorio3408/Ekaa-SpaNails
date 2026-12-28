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

export function maxDate(settings, today) {
  return addDays(today, settings.maxAdvanceDays);
}

export { localParts };
