import { NextResponse } from "next/server";
import { evaluateCoupon } from "@/lib/coupons";
import { parseServiceIds, resolveServices } from "@/lib/booking";
import { normalizePhone } from "@/lib/settings";
import { allow, tooMany } from "@/lib/ratelimit";

// POST /api/cupon { code, serviceIds, phone } → { discount, total } o { error }
// Límite de 15 intentos por hora para que no se puedan adivinar códigos probando muchos.
export async function POST(req) {
  if (!(await allow("cupon", 15, 60))) return tooMany("Probaste muchos códigos. Espera un rato e inténtalo de nuevo.");
  const body = (await req.json().catch(() => null)) ?? {};
  const sel = await resolveServices(parseServiceIds(body.serviceIds), { online: true });
  if (sel.error) return NextResponse.json({ error: sel.error }, { status: 400 });
  const r = await evaluateCoupon({ code: body.code, total: sel.price, phone: normalizePhone(body.phone) });
  if (r.error) return NextResponse.json({ error: r.error }, { status: 400 });
  return NextResponse.json({ code: r.coupon.code, discount: r.discount, total: sel.price - r.discount, label: r.label });
}
