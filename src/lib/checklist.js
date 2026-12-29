// "Antes de publicar": revisa datos de prueba y datos obligatorios que aún faltan.
import { prisma } from "./db";

const DEMO_NAMES = ["Valentina R.", "Camila G.", "Daniela M.", "Laura S."];

export async function publishChecklist(s) {
  const [demoReviews, services, pedicureDemo, demoAppts] = await Promise.all([
    prisma.testimonial.count({ where: { source: "admin", name: { in: DEMO_NAMES } } }),
    prisma.service.count({ where: { active: true } }),
    prisma.service.count({ where: { image: { contains: "/gallery/pedicure.svg" } } }),
    prisma.appointment.count({ where: { clientName: { in: ["Valentina Ríos", "Camila Gómez", "Daniela Mora", "Laura Salazar", "Sofía Herrera", "Mariana Cruz"] } } }),
  ]);
  const items = [
    { ok: !!(s.legalName && s.legalId && s.legalEmail), text: "Datos legales: titular, cédula o NIT y correo (Ajustes → Datos legales).", href: "#legales" },
    { ok: !!s.whatsapp && s.whatsapp !== "573001234567", text: "Tu WhatsApp real (Ajustes → Mi salón).", href: "#salon" },
    { ok: !!s.address && !s.address.includes("Calle 123"), text: "Tu dirección real (Ajustes → Mi salón).", href: "#salon" },
    { ok: !s.payInfo.includes("000-000000") && !s.payInfo.includes("Maison"), text: "Datos reales para el abono (Ajustes → Mi salón).", href: "#salon" },
    { ok: !/15\s*%/.test(s.promoText || "") || !s.promoText, text: "Revisa la promoción de prueba de la portada (Página → Contenido).", href: "/admin/pagina" },
    { ok: demoReviews === 0, text: `Borra las ${demoReviews} opiniones de prueba (Página → Opiniones).`, href: "/admin/pagina?tab=opiniones" },
    { ok: demoAppts === 0, text: `Borra o cancela las ${demoAppts} citas de prueba (Agenda).`, href: "/admin" },
    { ok: services > 0, text: "Al menos un servicio visible (Servicios).", href: "/admin/servicios" },
    { ok: pedicureDemo === 0, text: "Cambia la ilustración del Pedicure por una foto real (Servicios).", href: "/admin/servicios" },
    { ok: !!s.adminPasswordHash || (process.env.ADMIN_PASSWORD || "").length >= 12, text: "Una clave del panel larga y propia (Ajustes → Seguridad).", href: "#seguridad" },
    { ok: !!process.env.CRON_SECRET, text: "Variable CRON_SECRET en Vercel (para la tarea diaria y las copias).", href: null },
    { ok: !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY), text: "Claves de avisos push en Vercel (NEXT_PUBLIC_VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY).", href: null },
  ];
  return items;
}
