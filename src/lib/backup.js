// Copia de seguridad de toda la información de la app en un archivo JSON.
// (El plan gratis de Supabase no permite restaurar la base a un momento anterior.)
import { prisma } from "./db";
import { PRIVATE_BUCKET, listObjects, putObject, removeObjects } from "./storage";

export async function buildBackup() {
  const [settings, services, workDays, breaks, closures, holidayOverrides, appointments, testimonials, gallery, faqs, coupons, incomes, clients, waitlist] =
    await Promise.all([
      prisma.setting.findMany(),
      prisma.service.findMany(),
      prisma.workDay.findMany(),
      prisma.break.findMany(),
      prisma.closure.findMany(),
      prisma.holidayOverride.findMany(),
      prisma.appointment.findMany(),
      prisma.testimonial.findMany(),
      prisma.galleryImage.findMany(),
      prisma.faq.findMany(),
      prisma.coupon.findMany(),
      prisma.income.findMany(),
      prisma.clientProfile.findMany(),
      prisma.waitlistEntry.findMany(),
    ]);
  // La clave cifrada del panel no se incluye en la copia
  const safeSettings = settings.map(({ adminPasswordHash, ...s }) => s);
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    data: { settings: safeSettings, services, workDays, breaks, closures, holidayOverrides, appointments, testimonials, gallery, faqs, coupons, incomes, clients, waitlist },
  };
}

// Guarda la copia en el almacenamiento privado (la usa la tarea diaria una vez por semana)
export async function storeBackup() {
  const json = JSON.stringify(await buildBackup());
  const name = `copias/copia-${new Date().toISOString().slice(0, 10)}.json`;
  await putObject(PRIVATE_BUCKET, name, Buffer.from(json), "application/json", { upsert: true });
  await prisma.setting.update({ where: { id: 1 }, data: { lastBackupAt: new Date() } });
  await rotateBackups();
  return name;
}

// Solo se guardan las 4 copias más recientes (un mes). Así los datos de clientas eliminadas
// o con más de 2 años no se quedan para siempre en copias viejas (Política de datos, numeral 9).
export const KEEP_BACKUPS = 4;
export async function rotateBackups() {
  const files = (await listObjects("copias")).filter((p) => /copia-\d{4}-\d{2}-\d{2}\.json$/.test(p)).sort().reverse();
  await removeObjects(files.slice(KEEP_BACKUPS));
}
