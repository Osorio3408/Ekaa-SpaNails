import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { loadContext, slotsForSelection, withoutAppointment } from "@/lib/availability";
import { parseServiceIds, resolveServices } from "@/lib/booking";
import { addDays, todayStr } from "@/lib/time";

export const dynamic = "force-dynamic";

// GET /api/availability?serviceIds=1,3[&reagendar=<token>]
// Devuelve { durationMin, days: { "YYYY-MM-DD": [minutosDeInicio, ...] } } solo con días que tienen cupos.
// La duración es la suma de los servicios elegidos: solo salen horas donde caben todos seguidos,
// respetando el tiempo de limpieza y las reglas de cada servicio.
export async function GET(req) {
  const q = new URL(req.url).searchParams;
  const sel = await resolveServices(parseServiceIds(q.get("serviceIds") ?? q.get("serviceId")), { online: true });
  if (sel.error) return NextResponse.json({ error: sel.error }, { status: 404 });

  const from = todayStr();
  const settingsRow = await prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  const to = addDays(from, settingsRow.maxAdvanceDays);
  let ctx = await loadContext(from, to);

  // Al reprogramar, la cita actual no debe bloquear su propio horario
  const token = q.get("reagendar");
  if (token) {
    const old = await prisma.appointment.findUnique({ where: { token }, select: { id: true, status: true } });
    if (old && ["PENDING", "CONFIRMED"].includes(old.status)) ctx = withoutAppointment(ctx, old.id);
  }

  const days = {};
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const slots = slotsForSelection(ctx, d, sel);
    if (slots.length) days[d] = slots;
  }
  return NextResponse.json({ durationMin: sel.durationMin, days });
}
