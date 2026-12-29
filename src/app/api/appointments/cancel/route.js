import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { formatDateLong, formatTime, localParts } from "@/lib/time";
import { notifyAdmin } from "@/lib/notify";
import { changeStatus } from "@/lib/booking";
import { allow, tooMany } from "@/lib/ratelimit";

export async function POST(req) {
  if (!(await allow("cancelar", 10, 60))) return tooMany();
  const body = (await req.json().catch(() => null)) ?? {};
  const token = typeof body.token === "string" ? body.token : "";
  if (!token) return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  const appt = await prisma.appointment.findUnique({ where: { token } });
  if (!appt || !["PENDING", "CONFIRMED"].includes(appt.status)) {
    return NextResponse.json({ error: "No se puede cancelar esta cita." }, { status: 400 });
  }
  const settings = await prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  const hoursLeft = (appt.start.getTime() - Date.now()) / 3600000;
  if (hoursLeft < settings.cancelLimitHrs) {
    return NextResponse.json(
      { error: `Solo puedes cancelar con ${settings.cancelLimitHrs} horas de anticipación. Escríbenos por WhatsApp.` },
      { status: 400 }
    );
  }
  const reason = typeof body.reason === "string" && body.reason.trim() ? `Cancelada por la clienta: ${body.reason.trim().slice(0, 120)}` : "Cancelada por la clienta";
  const r = await changeStatus(appt.id, "CANCELLED", { reason });
  if (r.error) return NextResponse.json({ error: r.error }, { status: 400 });

  // Aviso a la administradora, con las clientas en lista de espera para ese día
  const p = localParts(appt.start);
  const waiting = await prisma.waitlistEntry.count({
    where: { status: "ESPERANDO", OR: [{ preferredDate: p.dateStr }, { preferredDate: "" }] },
  });
  await notifyAdmin({
    title: "Cita cancelada",
    body: `${appt.clientName} canceló ${appt.serviceName} del ${formatDateLong(p.dateStr)} a las ${formatTime(p.min)}.${
      waiting ? ` Hay ${waiting} clienta(s) en lista de espera.` : ""
    }`,
    url: waiting ? "/admin/recordatorios#espera" : `/admin?fecha=${p.dateStr}`,
  });
  return NextResponse.json({ ok: true });
}
