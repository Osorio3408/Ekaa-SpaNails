import { prisma } from "./db";
import { holidayMap } from "./holidays";
import { releaseCoupon } from "./coupons";
import { addDays, hhmmToMin, localParts, toDate, weekdayOf } from "./time";

const ACTIVE = ["PENDING", "CONFIRMED"];
// Citas que ocupan su horario en la agenda. "Realizada" también: si se marca antes de tiempo
// (o por error en una cita futura) su horario NO debe quedar libre para otra reserva.
export const OCCUPYING = ["PENDING", "CONFIRMED", "DONE"];

// Términos, numeral 6: si el comprobante del abono no llega en `proofHours`, el horario se libera.
// Solo aplica a reservas en línea (las del panel quedan confirmadas) y cuando el estudio pide abono.
export async function expirePending(settings) {
  if (!settings?.autoExpirePending) return 0;
  if (!(settings.payInfo || settings.depositAmount > 0)) return 0;
  const cutoff = new Date(Date.now() - (settings.proofHours || 6) * 3600000);
  const where = { status: "PENDING", depositReceived: false, termsAcceptedAt: { not: null }, createdAt: { lt: cutoff } };
  const due = await prisma.appointment.findMany({ where, select: { id: true, couponCode: true } });
  if (!due.length) return 0;
  let n = 0;
  for (const a of due) {
    // Una por una: si justo la confirmaron, no se cancela ni se libera su cupón
    const r = await prisma.appointment.updateMany({
      where: { ...where, id: a.id },
      data: { status: "CANCELLED", cancelReason: "Vencida: no llegó el comprobante del abono a tiempo." },
    });
    if (r.count) {
      n++;
      await releaseCoupon(prisma, a).catch(() => {}); // el cupón vuelve a quedar disponible
    }
  }
  return n;
}

export async function loadContext(fromStr, toStr) {
  const settings = await prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  await expirePending(settings);
  const [workDays, breaks, closures, overrides, appts] = await Promise.all([
    prisma.workDay.findMany(),
    prisma.break.findMany(),
    prisma.closure.findMany({ where: { startDate: { lte: toStr }, endDate: { gte: fromStr } } }),
    prisma.holidayOverride.findMany(),
    prisma.appointment.findMany({
      where: {
        status: { in: OCCUPYING },
        start: { lt: toDate(addDays(toStr, 1), 0) },
        end: { gt: toDate(fromStr, 0) },
      },
      select: { id: true, start: true, end: true, items: true, serviceId: true },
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
    buffer: Math.max(0, settings.bufferMin || 0),
  };
}

// Quita una cita del contexto (al reprogramar o editar, la cita no debe chocar consigo misma)
export function withoutAppointment(ctx, id) {
  return { ...ctx, appts: ctx.appts.filter((a) => a.id !== id) };
}

export function dayStatus(ctx, dateStr) {
  const wd = weekdayOf(dateStr);
  const day = ctx.workDays.find((w) => w.weekday === wd);
  if (!day || !day.isOpen) return { open: false, reason: "Cerrado", kind: "off" };
  const hol = ctx.holidays[dateStr];
  if (hol && ctx.settings.closeOnHolidays && !ctx.openHolidays.has(dateStr)) {
    return { open: false, reason: `Festivo: ${hol}`, kind: "holiday" };
  }
  const full = ctx.closures.find((c) => c.startDate <= dateStr && c.endDate >= dateStr && c.startMin == null);
  if (full) return { open: false, reason: full.reason || "No disponible", kind: "block" };
  return { open: true, day };
}

// Tramos ocupados del día en minutos: descansos, bloqueos por horas y citas
// (las citas se amplían con el tiempo de limpieza a cada lado).
function busyIntervals(ctx, dateStr) {
  const wd = weekdayOf(dateStr);
  const busy = [];
  for (const b of ctx.breaks) if (b.weekday == null || b.weekday === wd) busy.push([hhmmToMin(b.start), hhmmToMin(b.end)]);
  for (const c of ctx.closures) {
    if (c.startDate <= dateStr && c.endDate >= dateStr && c.startMin != null) busy.push([c.startMin, c.endMin ?? 1440]);
  }
  const base = toDate(dateStr, 0).getTime();
  const buf = ctx.buffer || 0;
  for (const a of ctx.appts) {
    busy.push([(a.start.getTime() - base) / 60000 - buf, (a.end.getTime() - base) / 60000 + buf]);
  }
  return busy;
}

export function slotsForDate(ctx, dateStr, durationMin, { ignoreNotice = false } = {}) {
  const st = dayStatus(ctx, dateStr);
  if (!st.open) return [];
  const dayStart = hhmmToMin(st.day.start);
  const dayEnd = hhmmToMin(st.day.end);
  const busy = busyIntervals(ctx, dateStr);
  const minStart = ignoreNotice ? 0 : Date.now() + ctx.settings.minNoticeHours * 3600000;
  const step = ctx.settings.slotStepMin || 30;
  const out = [];
  for (let t = dayStart; t + durationMin <= dayEnd; t += step) {
    if (toDate(dateStr, t).getTime() < minStart) continue;
    const end = t + durationMin;
    if (busy.some(([s, e]) => t < e && end > s)) continue;
    out.push(t);
  }
  return out;
}

// Ids de servicios de una cita guardada (las antiguas solo tienen serviceId)
const itemIds = (a) => (Array.isArray(a.items) && a.items.length ? a.items.map((i) => i.id) : [a.serviceId]);

// Reglas de cada servicio: hora mínima/máxima de inicio y máximo de veces por día.
// Devuelve { from, to } (minutos) o null si ese día ya no se puede por el máximo diario.
export function serviceWindow(ctx, dateStr, services) {
  let from = 0;
  let to = 24 * 60;
  for (const s of services) {
    if (s.startFrom) from = Math.max(from, hhmmToMin(s.startFrom));
    if (s.startTo) to = Math.min(to, hhmmToMin(s.startTo));
    if (s.maxPerDay > 0) {
      const used = ctx.appts.filter((a) => localParts(a.start).dateStr === dateStr && itemIds(a).includes(s.id)).length;
      if (used >= s.maxPerDay) return null;
    }
  }
  return { from, to };
}

// Horas de inicio posibles para una selección de servicios (duración total + reglas de cada servicio)
export function slotsForSelection(ctx, dateStr, sel, opts) {
  const win = serviceWindow(ctx, dateStr, sel.services);
  if (!win) return [];
  return slotsForDate(ctx, dateStr, sel.durationMin, opts).filter((t) => t >= win.from && t <= win.to);
}

// ¿Cabe una cita de `durationMin` minutos que empieza en `startMin` ese día?
// Revisa la cita completa (inicio a fin) contra el horario, las demás citas (con limpieza), los bloqueos y los descansos.
// Devuelve null si cabe, o { kind, message } con el primer motivo por el que no cabe.
// kind: "closed" | "hours" | "appointment" | "block" | "break" | "rule"
export function conflictAt(ctx, dateStr, startMin, durationMin, services = []) {
  const endMin = startMin + durationMin;
  const st = dayStatus(ctx, dateStr);
  if (!st.open) {
    // Un bloqueo de día completo (vacaciones, cita médica…) es un bloqueo, no un simple día libre
    if (st.kind === "block") return { kind: "block", message: `Ese día está bloqueado (${st.reason}).` };
    return { kind: "closed", message: `Ese día no se atiende (${st.reason}).` };
  }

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
  const buf = ctx.buffer || 0;
  for (const a of ctx.appts) {
    const s = (a.start.getTime() - base) / 60000;
    const e = (a.end.getTime() - base) / 60000;
    if (overlaps(s - buf, e + buf)) {
      return {
        kind: "appointment",
        message: `${span} y se cruza con otra cita (de ${clock(s)} a ${clock(e)}${buf ? `, más ${buf} min de limpieza` : ""}).`,
      };
    }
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
  if (services.length) {
    const win = serviceWindow(ctx, dateStr, services);
    if (!win) return { kind: "rule", message: "Ese día ya se completó el máximo de uno de los servicios elegidos." };
    if (startMin < win.from || startMin > win.to) {
      return { kind: "rule", message: `Uno de los servicios solo se agenda con inicio entre ${clock(win.from)} y ${clock(win.to)}.` };
    }
  }
  return null;
}

// Cruces que NUNCA se permiten, ni desde el panel: otra cita, un bloqueo o un descanso.
// (Atender fuera del horario, en un día libre o saltarse una regla de servicio sí se puede confirmar.)
export const HARD_CONFLICTS = ["appointment", "block", "break"];

// Horas de inicio en las que sí caben estos servicios ese día (para sugerirlas).
// Desde el panel no aplica la anticipación mínima, pero hoy no se sugieren horas que ya pasaron.
export function freeStarts(ctx, dateStr, sel) {
  const now = localParts(new Date());
  return slotsForSelection(ctx, dateStr, sel, { ignoreNotice: true }).filter((t) => dateStr !== now.dateStr || t > now.min);
}

export function clock(min) {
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
