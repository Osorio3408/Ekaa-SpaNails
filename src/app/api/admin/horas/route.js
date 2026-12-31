import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { freeStarts, loadContext, withoutAppointment } from "@/lib/availability";
import { parseServiceIds, resolveServices } from "@/lib/booking";
import { isDateStr } from "@/lib/time";

export const dynamic = "force-dynamic";

// GET /api/admin/horas?fecha=AAAA-MM-DD&serviceIds=1,4[&excluir=<id de la cita que se edita>]
// Horas de inicio en que caben TODOS los servicios seguidos ese día, sin cruzar citas, bloqueos ni descansos.
export async function GET(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const date = q.get("fecha");
  if (!isDateStr(date)) return NextResponse.json({ error: "Fecha inválida" }, { status: 400 });
  const sel = await resolveServices(parseServiceIds(q.get("serviceIds")), { includeInactive: true });
  if (sel.error) return NextResponse.json({ error: sel.error }, { status: 400 });
  let ctx = await loadContext(date, date);
  const exclude = Number(q.get("excluir"));
  if (Number.isInteger(exclude) && exclude > 0) ctx = withoutAppointment(ctx, exclude);
  return NextResponse.json({ durationMin: sel.durationMin, starts: freeStarts(ctx, date, sel) });
}
