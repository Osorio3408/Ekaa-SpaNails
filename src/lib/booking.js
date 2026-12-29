import { randomBytes } from "crypto";
import { prisma } from "./db";
import { conflictAt, loadContext, slotsForDate } from "./availability";
import { isDateStr, toDate, todayStr, addDays } from "./time";
import { normalizePhone } from "./settings";
import { TERMS_VERSION } from "./legal";

export const MAX_SERVICES = 5;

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
export async function resolveServices(ids, { includeInactive = false } = {}) {
  if (!ids.length) return { error: "Elige al menos un servicio." };
  const rows = await prisma.service.findMany({ where: { id: { in: ids } } });
  const byId = new Map(rows.map((s) => [s.id, s]));
  const services = ids.map((id) => byId.get(id));
  if (services.some((s) => !s || (!includeInactive && !s.active))) return { error: "Uno de los servicios ya no está disponible." };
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

// Crea una cita. Siempre revisa la cita completa (inicio + suma de duraciones) contra la agenda.
// Si admin = true no aplica la anticipación mínima, y puede saltarse horario/descansos/bloqueos con force.
// En línea (admin = false) exige aceptar los Términos y guarda la prueba de aceptación.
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
  force = false, // solo panel: agendar fuera del horario, en un descanso o en un bloqueo
}) {
  name = String(name || "").trim().slice(0, 80);
  notes = String(notes || "").trim().slice(0, 300);
  phone = normalizePhone(phone);
  min = Number(min);

  if (name.length < 2) return { error: "Escribe tu nombre." };
  if (phone.length < 10 || phone.length > 15) return { error: "Escribe un celular válido." };
  if (!isDateStr(date) || !Number.isInteger(min) || min < 0 || min >= 1440) return { error: "Fecha u hora inválida." };
  if (!admin && acceptTerms !== true) return { error: "Debes aceptar los Términos y condiciones para reservar." };

  const sel = await resolveServices(parseServiceIds(serviceIds ?? serviceId), { includeInactive: admin });
  if (sel.error) return { error: sel.error };

  const ctx = await loadContext(date, date);
  const today = todayStr();
  if (!admin) {
    if (date > addDays(today, ctx.settings.maxAdvanceDays)) return { error: "Esa fecha aún no está disponible." };
    if (rescheduleToken) {
      const old = await prisma.appointment.findUnique({ where: { token: String(rescheduleToken) } });
      if (!old || !["PENDING", "CONFIRMED"].includes(old.status)) return { error: "Esta cita ya no se puede reprogramar." };
      // Términos, numeral 7: reprogramar solo con la anticipación mínima
      if ((old.start.getTime() - Date.now()) / 3600000 < ctx.settings.cancelLimitHrs) {
        return { error: `Solo puedes reprogramar con ${ctx.settings.cancelLimitHrs} horas de anticipación. Escríbenos por WhatsApp.` };
      }
      // La cita que se va a reprogramar no debe bloquear su propio horario
      ctx.appts = ctx.appts.filter((a) => a.start.getTime() !== old.start.getTime() || a.end.getTime() !== old.end.getTime());
    }
    // La cita completa (con la suma de todos los servicios) debe caber en la agenda
    if (!slotsForDate(ctx, date, sel.durationMin).includes(min)) {
      const c = conflictAt(ctx, date, min, sel.durationMin);
      return { error: c ? `Ese horario no está disponible. ${c.message} Elige otra hora.` : "Ese horario ya no está disponible. Elige otro." };
    }
  } else {
    // Panel: misma revisión de agenda. Cruzar otra cita nunca se permite; atender fuera del horario,
    // en un descanso o en un bloqueo solo si la administradora lo confirma (force).
    const c = conflictAt(ctx, date, min, sel.durationMin);
    if (c?.kind === "appointment") return { error: `${c.message} Elige otra hora.` };
    if (c && !force) return { error: c.message, needsForce: true };
  }

  const start = toDate(date, min);
  const end = toDate(date, min + sel.durationMin);
  const token = randomBytes(12).toString("hex");

  const appt = await prisma.$transaction(async (tx) => {
    if (rescheduleToken) {
      await tx.appointment.updateMany({
        where: { token: String(rescheduleToken), status: { in: ["PENDING", "CONFIRMED"] } },
        data: { status: "CANCELLED" },
      });
    }
    return tx.appointment.create({
      data: {
        token,
        serviceId: sel.services[0].id,
        serviceName: sel.name.slice(0, 300),
        price: sel.price,
        items: sel.items,
        start,
        end,
        clientName: name,
        phone,
        notes,
        status: admin ? "CONFIRMED" : "PENDING",
        ...(admin ? {} : { termsAcceptedAt: new Date(), termsVersion: TERMS_VERSION, photoConsent: photoConsent === true }),
      },
    });
  });
  return { appointment: appt };
}
