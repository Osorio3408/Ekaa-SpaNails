import { randomBytes } from "crypto";
import { prisma } from "./db";
import { loadContext, slotsForDate } from "./availability";
import { isDateStr, toDate, todayStr, addDays } from "./time";
import { normalizePhone } from "./settings";
import { TERMS_VERSION } from "./legal";

// Crea una cita. Si admin = true no aplica anticipación mínima ni horarios de atención (solo evita choques).
// En línea (admin = false) exige aceptar los Términos y guarda la prueba de aceptación.
export async function createAppointment({
  serviceId,
  date,
  min,
  name,
  phone,
  notes = "",
  admin = false,
  rescheduleToken,
  acceptTerms = false,
  photoConsent = false,
}) {
  name = String(name || "").trim().slice(0, 80);
  notes = String(notes || "").trim().slice(0, 300);
  phone = normalizePhone(phone);
  min = Number(min);
  serviceId = Number(serviceId);

  if (name.length < 2) return { error: "Escribe tu nombre." };
  if (phone.length < 10 || phone.length > 15) return { error: "Escribe un celular válido." };
  if (!isDateStr(date) || !Number.isInteger(min) || min < 0 || min >= 1440) return { error: "Fecha u hora inválida." };
  if (!admin && acceptTerms !== true) return { error: "Debes aceptar los Términos y condiciones para reservar." };

  const service = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!service || (!admin && !service.active)) return { error: "Servicio no disponible." };

  const ctx = await loadContext(date, date);
  const today = todayStr();
  if (!admin) {
    if (date > addDays(today, ctx.settings.maxAdvanceDays)) return { error: "Esa fecha aún no está disponible." };
    let appts = ctx.appts;
    if (rescheduleToken) {
      const old = await prisma.appointment.findUnique({ where: { token: String(rescheduleToken) } });
      if (!old || !["PENDING", "CONFIRMED"].includes(old.status)) return { error: "Esta cita ya no se puede reprogramar." };
      // Términos, numeral 7: reprogramar solo con la anticipación mínima
      if ((old.start.getTime() - Date.now()) / 3600000 < ctx.settings.cancelLimitHrs) {
        return { error: `Solo puedes reprogramar con ${ctx.settings.cancelLimitHrs} horas de anticipación. Escríbenos por WhatsApp.` };
      }
      appts = appts.filter((a) => a.start.getTime() !== old.start.getTime() || a.end.getTime() !== old.end.getTime());
      ctx.appts = appts;
    }
    if (!slotsForDate(ctx, date, service.durationMin).includes(min)) {
      return { error: "Ese horario ya no está disponible. Elige otro." };
    }
  } else {
    const s = toDate(date, min);
    const e = toDate(date, min + service.durationMin);
    if (ctx.appts.some((a) => s < a.end && e > a.start)) return { error: "Ya hay una cita en ese horario." };
  }

  const start = toDate(date, min);
  const end = toDate(date, min + service.durationMin);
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
        serviceId: service.id,
        serviceName: service.name,
        price: service.price,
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
