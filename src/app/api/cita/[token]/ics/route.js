import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";

// Archivo de calendario (.ics) para el iPhone, Android y Outlook, con dos alarmas: 1 día antes y 2 horas antes.
export async function GET(_req, { params }) {
  const a = await prisma.appointment.findUnique({ where: { token: String(params.token) } });
  if (!a) return new Response("No encontrada", { status: 404 });
  const s = await getSettings();
  const f = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (t) => String(t || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const site = process.env.NEXT_PUBLIC_SITE_URL || "";
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//EKAA Spa Nails//Agenda//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${a.token}@agenda`,
    `DTSTAMP:${f(new Date())}`,
    `DTSTART:${f(a.start)}`,
    `DTEND:${f(a.end)}`,
    `SUMMARY:${esc(`${a.serviceName} · ${s.salonName}`)}`,
    `LOCATION:${esc(s.address)}`,
    `DESCRIPTION:${esc(`Tu cita en ${s.salonName}. Para cambiarla o cancelarla: ${site}/cita/${a.token}`)}`,
    "BEGIN:VALARM",
    "TRIGGER:-P1D",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(`Mañana tienes cita en ${s.salonName}`)}`,
    "END:VALARM",
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(`En 2 horas tienes cita en ${s.salonName}`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="cita-${s.salonName.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.ics"`,
    },
  });
}
