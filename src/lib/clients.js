// Fichas de clientas y derechos de datos personales (Ley 1581 de 2012).
import { randomBytes } from "crypto";
import { prisma } from "./db";
import { removeObjects } from "./storage";

export const isAnon = (phone) => String(phone).startsWith("anon-");

export async function ensureProfile(phone, data = {}) {
  if (!phone || isAnon(phone)) return null;
  return prisma.clientProfile.upsert({ where: { phone }, update: data, create: { phone, ...data } });
}

// "Eliminar datos de la clienta": se quitan nombre, celular, notas, fotos y archivos.
// Las citas quedan solo como registro contable (fecha, servicio y valor), sin datos personales.
// El celular se reemplaza por un código al azar (no se puede volver a calcular a partir del número).
export async function anonymizeClient(phone) {
  if (!phone || isAnon(phone)) return 0;
  const anon = "anon-" + randomBytes(8).toString("hex");
  const appts = await prisma.appointment.findMany({ where: { phone }, select: { id: true, proofImage: true, referenceImage: true } });
  const ids = appts.map((a) => a.id);
  const files = appts.flatMap((a) => [a.proofImage, a.referenceImage]).filter(Boolean);
  await prisma.$transaction([
    prisma.appointment.updateMany({
      where: { phone },
      data: { clientName: "Clienta eliminada", phone: anon, notes: "", photoConsent: false, proofImage: "", referenceImage: "", referredBy: "" },
    }),
    prisma.appointment.updateMany({ where: { referredBy: phone }, data: { referredBy: "" } }),
    prisma.testimonial.updateMany({ where: { appointmentId: { in: ids } }, data: { name: "" } }),
    prisma.waitlistEntry.deleteMany({ where: { phone } }),
    prisma.clientProfile.deleteMany({ where: { phone } }),
  ]);
  // Comprobantes y fotos de referencia: se borran del almacenamiento privado
  await removeObjects(files).catch(() => {});
  return ids.length;
}

// Política de datos, numeral 9: se conservan hasta 2 años después de la última cita.
// Procesa como máximo `limit` clientas por ejecución para no pasar el tiempo de la tarea diaria.
export async function retentionSweep(years = 2, limit = 40) {
  const cutoff = new Date(Date.now() - years * 365 * 86400000);
  const latest = await prisma.appointment.groupBy({ by: ["phone"], _max: { start: true }, having: { start: { _max: { lt: cutoff } } } });
  let n = 0;
  for (const row of latest) {
    if (n >= limit) break;
    if (isAnon(row.phone)) continue;
    await anonymizeClient(row.phone);
    n++;
  }
  await prisma.waitlistEntry.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 90 * 86400000) } } });
  return n;
}

// Citas realizadas de una clienta (para fidelización)
export async function doneCount(phone) {
  return prisma.appointment.count({ where: { phone, status: "DONE" } });
}
