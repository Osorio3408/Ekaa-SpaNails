// Copia de seguridad de toda la información de la app en un archivo JSON.
// (El plan gratis de Supabase no permite restaurar la base a un momento anterior.)
import { prisma } from "./db";
import { PRIVATE_BUCKET, putObject } from "./storage";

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
  return name;
}
