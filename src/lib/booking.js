import { randomBytes } from "crypto";
import { prisma } from "./db";
import { HARD_CONFLICTS, OCCUPYING, conflictAt, freeStarts, loadContext, slotsForSelection, withoutAppointment } from "./availability";
import { isDateStr, localParts, toDate, todayStr, addDays } from "./time";
import { normalizePhone } from "./settings";
import { TERMS_VERSION } from "./legal";
import { evaluateCoupon, normalizeCode, reclaimCoupon, releaseCoupon } from "./coupons";
import { ensureProfile } from "./clients";

export const MAX_SERVICES = 5;

export class SlotTaken extends Error {}
class BookingRule extends Error {}

// Convierte "1,2" / [1, "2"] / 3 en una lista de ids únicos y válidos (máximo MAX_SERVICES).
export function parseServiceIds(raw) {
  const list = Array.isArray(raw) ? raw : String(raw ?? "").split(",");
  const ids = [];
  for (const x of list) {
    const n = Number(x);
    if (Number.isInteger(n) && n > 0 && !ids.includes(n)) ids.push(n);
  }
  return ids.slice(0, MAX_SERVICES);
}

// Busca los servicios en el orden elegido y calcula duración y precio totales.
// Los servicios se hacen uno tras otro, así que la duración total es la suma.
export async function resolveServices(ids, { includeInactive = false, online = false } = {}) {
  if (!ids.length) return { error: "Elige al menos un servicio." };
  const rows = await prisma.service.findMany({ where: { id: { in: ids } } });
  const byId = new Map(rows.map((s) => [s.id, s]));
  const services = ids.map((id) => byId.get(id));
  if (services.some((s) => !s || (!includeInactive && !s.active))) return { error: "Uno de los servicios ya no está disponible." };
  if (online) {
    if (services.some((s) => !s.onlineBooking)) return { error: "Uno de los servicios solo se agenda por WhatsApp." };
    if (services.every((s) => s.isExtra)) return { error: "Elige al menos un servicio principal; los extras se suman a un servicio." };
  }
  return {
    services,
    durationMin: services.reduce((t, s) => t + s.durationMin, 0),
    price: services.reduce((t, s) => t + s.price, 0),
    name: services.map((s) => s.name).join(" + "),
    items: services.map((s) => ({ id: s.id, name: s.name, price: s.price, durationMin: s.durationMin })),
  };
}

// Servicios de una cita guardada (las citas anteriores a esta función solo tienen serviceId)
export function appointmentItems(a) {
  if (Array.isArray(a.items) && a.items.length) return a.items;
  return [{ id: a.serviceId, name: a.serviceName, price: a.price, durationMin: Math.round((a.end - a.start) / 60000) }];
}

// Cobros adicionales de una cita (pegar uñas, decoración extra…). Ya están sumados en `price`.
export function appointmentCharges(a) {
  return Array.isArray(a?.charges) ? a.charges.filter((c) => c && typeof c.amount === "number") : [];
}
export const chargesTotal = (a) => appointmentCharges(a).reduce((t, c) => t + c.amount, 0);

// Dentro de una transacción: bloquea la agenda de ese día (dos reservas al mismo tiempo esperan una a la otra)
// y vuelve a revisar que no haya otra cita en ese horario. Así nunca se cruzan dos citas.
async function lockAndCheck(tx, date, start, end, buffer, excludeId) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${"agenda-" + date}))::text`;
  const bufMs = buffer * 60000;
  const clash = await tx.appointment.findFirst({
    where: {
      status: { in: OCCUPYING },
      start: { lt: new Date(end.getTime() + bufMs) },
      end: { gt: new Date(start.getTime() - bufMs) },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });
  if (clash) throw new SlotTaken();
}

// Respuesta cuando la cita completa se cruza con otra cita, un bloqueo o un descanso:
// explica el motivo y sugiere las horas de ese día en que sí caben esos servicios.
function hardStop(c, ctx, date, sel) {
  const suggestions = freeStarts(ctx, date, sel);
  const hint =
    c.kind === "appointment"
      ? "Elige otra hora."
      : c.kind === "break"
      ? "Tus descansos no se pueden ocupar. Elige otra hora o cambia el descanso en Horario."
      : "Los bloqueos no se pueden ocupar. Elige otra hora o quita el bloqueo en Horario.";
  return {
    error: `${c.message} ${hint}${suggestions.length ? "" : " Ese día no hay ninguna hora en la que quepan estos servicios juntos."}`,
    suggestions,
  };
}

function validateBasics({ name, phone, date, min }) {
  if (name.length < 2) return "Escribe tu nombre.";
  if (phone.length < 10 || phone.length > 15) return "Escribe un celular válido.";
  if (!isDateStr(date) || !Number.isInteger(min) || min < 0 || min >= 1440) return "Fecha u hora inválida.";
  return null;
}

const validBirthday = (b) => (/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(b || "")) ? b : "");

// Crea una cita. Siempre revisa la cita completa (inicio + suma de duraciones) contra la agenda.
// En línea (admin = false) exige aceptar los Términos, aplica las reglas de reserva y guarda la prueba de aceptación.
// Desde el panel (admin = true) no aplica la anticipación mínima, y puede saltarse horario/descansos/bloqueos con force.
export async function createAppointment({
  serviceIds,
  serviceId, // compatibilidad: un solo servicio
  date,
  min,
  name,
  phone,
  notes = "",
  admin = false,
  rescheduleToken,
  acceptTerms = false,
  photoConsent = false,
  force = false,
  couponCode = "",
  ref = "",
  birthday = "",
}) {
  name = String(name || "").trim().slice(0, 80);
  notes = String(notes || "").trim().slice(0, 300);
  phone = normalizePhone(phone);
  min = Number(min);
  const basic = validateBasics({ name, phone, date, min });
  if (basic) return { error: basic };
  if (!admin && acceptTerms !== true) return { error: "Debes aceptar los Términos y condiciones para reservar." };

  const sel = await resolveServices(parseServiceIds(serviceIds ?? serviceId), { includeInactive: admin, online: !admin });
  if (sel.error) return { error: sel.error };

  let ctx = await loadContext(date, date);
  const st = ctx.settings;
  let old = null;

  if (!admin) {
    if (date > addDays(todayStr(), st.maxAdvanceDays)) return { error: "Esa fecha aún no está disponible." };

    // Términos, numeral 8: con varias inasistencias se pide agendar por WhatsApp
    if (st.noShowBlockCount > 0) {
      const noShows = await prisma.appointment.count({ where: { phone, status: "NOSHOW" } });
      if (noShows >= st.noShowBlockCount) {
        return { error: "Para agendar tu próxima cita, escríbenos por WhatsApp y te ayudamos a encontrar un espacio." };
      }
    }

    if (rescheduleToken) {
      old = await prisma.appointment.findUnique({ where: { token: String(rescheduleToken) } });
      if (!old || !["PENDING", "CONFIRMED"].includes(old.status)) return { error: "Esta cita ya no se puede reprogramar." };
      // Términos, numeral 7: reprogramar solo con la anticipación mínima y una cantidad limitada de veces
      if ((old.start.getTime() - Date.now()) / 3600000 < st.cancelLimitHrs) {
        return { error: `Solo puedes reprogramar con ${st.cancelLimitHrs} horas de anticipación. Escríbenos por WhatsApp.` };
      }
      if (old.rescheduleCount >= st.maxReschedules) {
        return { error: "Esta cita ya se reprogramó. Para cambiarla de nuevo, escríbenos por WhatsApp." };
      }
      ctx = withoutAppointment(ctx, old.id);
    }

    // (El límite de citas sin confirmar por celular se revisa dentro de la transacción, con la agenda bloqueada)

    // La cita completa (con la suma de todos los servicios y sus reglas) debe caber en la agenda
    if (!slotsForSelection(ctx, date, sel).includes(min)) {
      const c = conflictAt(ctx, date, min, sel.durationMin, sel.services);
      return {
        error: c ? `Ese horario no está disponible. ${c.message} Elige otra hora.` : "Ese horario ya no está disponible. Elige otro.",
        code: "SLOT_TAKEN",
      };
    }
  } else {
    // Panel: cruzar otra cita, un bloqueo o un descanso NUNCA se permite (la cita completa, con la suma
    // de todos los servicios). Atender fuera del horario o en un día libre solo con confirmación.
    const c = conflictAt(ctx, date, min, sel.durationMin, sel.services);
    if (c && HARD_CONFLICTS.includes(c.kind)) return hardStop(c, ctx, date, sel);
    if (c && !force) return { error: c.message, needsForce: true, suggestions: freeStarts(ctx, date, sel) };
  }

  // Cupón (solo en línea). Al reprogramar, la cita conserva el cupón y el descuento que ya tenía.
  let coupon = null;
  let discount = 0;
  if (old) {
    discount = Math.min(old.discount || 0, sel.price);
  } else if (!admin && normalizeCode(couponCode)) {
    const r = await evaluateCoupon({ code: couponCode, total: sel.price, phone });
    if (r.error) return { error: `Código de descuento: ${r.error}` };
    coupon = r.coupon;
    discount = r.discount;
  }

  // Referida: el código de la amiga que la invitó (nunca ella misma)
  let referredBy = "";
  if (!admin && ref) {
    const p = await prisma.clientProfile.findUnique({ where: { refCode: String(ref).slice(0, 20) } });
    if (p && p.phone !== phone) referredBy = p.phone;
  }

  const start = toDate(date, min);
  const end = toDate(date, min + sel.durationMin);
  const token = randomBytes(12).toString("hex");
  // Al reprogramar, los cobros adicionales pasan a la nueva cita
  const charges = old ? appointmentCharges(old) : [];
  const price = Math.max(0, Math.max(0, sel.price - discount) + charges.reduce((t, c) => t + c.amount, 0));

  let appt;
  try {
    appt = await prisma.$transaction(async (tx) => {
      await lockAndCheck(tx, date, start, end, ctx.buffer, old?.id);
      // Evita que una sola persona llene la agenda con citas sin confirmar (con la agenda bloqueada, sin carreras)
      if (!admin && st.maxPendingPerPhone > 0) {
        const pending = await tx.appointment.count({
          where: { phone, status: "PENDING", start: { gte: new Date() }, ...(old ? { id: { not: old.id } } : {}) },
        });
        if (pending >= st.maxPendingPerPhone) {
          throw new BookingRule(`Ya tienes ${pending} cita(s) sin confirmar. Envía el comprobante del abono o escríbenos por WhatsApp antes de reservar otra.`);
        }
      }
      if (old) {
        // Solo si sigue activa: dos solicitudes al mismo tiempo con el mismo enlace no crean dos citas
        const moved = await tx.appointment.updateMany({
          where: { id: old.id, status: { in: ["PENDING", "CONFIRMED"] } },
          data: { status: "CANCELLED", cancelReason: "Reprogramada por la clienta" },
        });
        if (!moved.count) throw new BookingRule("Esta cita ya se reprogramó o se canceló.");
      }
      if (coupon) {
        const used = await tx.coupon.updateMany({
          where: { id: coupon.id, ...(coupon.maxUses > 0 ? { uses: { lt: coupon.maxUses } } : {}) },
          data: { uses: { increment: 1 } },
        });
        if (!used.count) throw new Error("El código de descuento se agotó.");
      }
      return tx.appointment.create({
        data: {
          token,
          serviceId: sel.services[0].id,
          serviceName: sel.name.slice(0, 300),
          price,
          discount,
          couponCode: coupon?.code || old?.couponCode || "",
          charges,
          items: sel.items,
          start,
          end,
          clientName: name,
          phone,
          notes,
          referredBy: old?.referredBy || referredBy,
          status: admin ? "CONFIRMED" : old?.status === "CONFIRMED" ? "CONFIRMED" : "PENDING",
          confirmedAt: admin ? new Date() : old?.confirmedAt || null,
          // Al reprogramar, el abono y las fotos pasan a la nueva cita
          depositReceived: old?.depositReceived || false,
          depositAmount: old?.depositAmount || 0,
          depositAt: old?.depositAt || null,
          proofImage: old?.proofImage || "",
          referenceImage: old?.referenceImage || "",
          rescheduleCount: old ? old.rescheduleCount + 1 : 0,
          ...(admin ? {} : { termsAcceptedAt: new Date(), termsVersion: TERMS_VERSION, photoConsent: photoConsent === true }),
        },
      });
    });
  } catch (e) {
    if (e instanceof SlotTaken) return { error: "Alguien acaba de tomar ese horario. Elige otra hora.", code: "SLOT_TAKEN" };
    if (e instanceof BookingRule) return { error: e.message };
    if (e?.message?.includes("código de descuento")) return { error: e.message };
    throw e;
  }

  await ensureProfile(phone, validBirthday(birthday) ? { birthday } : {}).catch(() => {});
  return { appointment: appt, rescheduled: !!old };
}

const ACTIVE = ["PENDING", "CONFIRMED"];

// Cambia el estado de una cita aplicando las reglas:
// - De activa a cancelada: libera el uso del cupón.
// - De cancelada/no asistió/realizada a activa: revisa que el horario siga libre (con la agenda bloqueada)
//   y vuelve a contar el cupón si lo había liberado.
export async function changeStatus(id, status, { reason = "" } = {}) {
  const a = await prisma.appointment.findUnique({ where: { id } });
  if (!a) return { error: "La cita no existe." };
  if (a.status === status) return { appointment: a };
  const data = { status };
  if (status === "CONFIRMED") data.confirmedAt = new Date();
  if (status === "CANCELLED") data.cancelReason = String(reason || "Cancelada por el estudio").slice(0, 200);
  const wasActive = ACTIVE.includes(a.status);
  const willBeActive = ACTIVE.includes(status);
  try {
    const appointment = await prisma.$transaction(async (tx) => {
      if (!wasActive && willBeActive) {
        const st = await tx.setting.findUnique({ where: { id: 1 }, select: { bufferMin: true } });
        await lockAndCheck(tx, localParts(a.start).dateStr, a.start, a.end, Math.max(0, st?.bufferMin || 0), a.id);
        if (a.status === "CANCELLED") await reclaimCoupon(tx, a);
      }
      if (wasActive && status === "CANCELLED") await releaseCoupon(tx, a);
      return tx.appointment.update({ where: { id }, data });
    });
    return { appointment };
  } catch (e) {
    if (e instanceof SlotTaken) return { error: "Ese horario ya lo tiene otra cita. Edita la hora antes de reactivarla." };
    throw e;
  }
}

// Editar una cita desde el panel: servicios, fecha, hora y datos de la clienta.
export async function updateAppointment({ id, serviceIds, date, min, name, phone, notes = "", force = false }) {
  const current = await prisma.appointment.findUnique({ where: { id } });
  if (!current) return { error: "La cita no existe." };
  name = String(name || "").trim().slice(0, 80);
  notes = String(notes || "").trim().slice(0, 300);
  phone = normalizePhone(phone);
  min = Number(min);
  const basic = validateBasics({ name, phone, date, min });
  if (basic) return { error: basic };

  const sel = await resolveServices(parseServiceIds(serviceIds), { includeInactive: true });
  if (sel.error) return { error: sel.error };
  const ctx = withoutAppointment(await loadContext(date, date), id);
  const c = conflictAt(ctx, date, min, sel.durationMin, sel.services);
  if (c && HARD_CONFLICTS.includes(c.kind)) return hardStop(c, ctx, date, sel);
  if (c && !force) return { error: c.message, needsForce: true, suggestions: freeStarts(ctx, date, sel) };

  const start = toDate(date, min);
  const end = toDate(date, min + sel.durationMin);
  // Si los servicios no cambian, se conserva el precio pactado (con su descuento)
  const sameServices = appointmentItems(current).map((i) => i.id).join(",") === sel.items.map((i) => i.id).join(",");
  try {
    const appt = await prisma.$transaction(async (tx) => {
      if (["PENDING", "CONFIRMED"].includes(current.status)) await lockAndCheck(tx, date, start, end, ctx.buffer, id);
      return tx.appointment.update({
        where: { id },
        data: {
          serviceId: sel.services[0].id,
          serviceName: sel.name.slice(0, 300),
          items: sel.items,
          // Los cobros adicionales se conservan al cambiar los servicios
          price: sameServices ? current.price : Math.max(0, Math.max(0, sel.price - current.discount) + chargesTotal(current)),
          start,
          end,
          clientName: name,
          phone,
          notes,
          reminderSent: current.start.getTime() === start.getTime() ? current.reminderSent : false,
        },
      });
    });
    await ensureProfile(phone).catch(() => {});
    return { appointment: appt };
  } catch (e) {
    if (e instanceof SlotTaken) return { error: "Ya hay otra cita en ese horario. Elige otra hora." };
    throw e;
  }
}
