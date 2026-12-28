import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(req) {
  const { token } = await req.json().catch(() => ({}));
  if (!token) return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  const appt = await prisma.appointment.findUnique({ where: { token: String(token) } });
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
  await prisma.appointment.update({ where: { id: appt.id }, data: { status: "CANCELLED" } });
  return NextResponse.json({ ok: true });
}
