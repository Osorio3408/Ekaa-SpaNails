import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { loadContext, slotsForDate } from "@/lib/availability";
import { addDays, todayStr } from "@/lib/time";

export const dynamic = "force-dynamic";

// Devuelve { days: { "YYYY-MM-DD": [minutosDeInicio, ...] } } solo con días que tienen cupos.
export async function GET(req) {
  const serviceId = Number(new URL(req.url).searchParams.get("serviceId"));
  const service = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!service || !service.active) return NextResponse.json({ error: "Servicio no disponible" }, { status: 404 });

  const from = todayStr();
  const settingsRow = await prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  const to = addDays(from, settingsRow.maxAdvanceDays);
  const ctx = await loadContext(from, to);
  const days = {};
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const slots = slotsForDate(ctx, d, service.durationMin);
    if (slots.length) days[d] = slots;
  }
  return NextResponse.json({ days });
}
