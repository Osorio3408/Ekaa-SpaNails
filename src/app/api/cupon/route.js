import { NextResponse } from "next/server";
import { evaluateCoupon } from "@/lib/coupons";
import { parseServiceIds, resolveServices } from "@/lib/booking";
import { normalizePhone } from "@/lib/settings";

// POST /api/cupon { code, serviceIds, phone } → { discount, total } o { error }
export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const sel = await resolveServices(parseServiceIds(body.serviceIds), { online: true });
  if (sel.error) return NextResponse.json({ error: sel.error }, { status: 400 });
  const r = await evaluateCoupon({ code: body.code, total: sel.price, phone: normalizePhone(body.phone) });
  if (r.error) return NextResponse.json({ error: r.error }, { status: 400 });
  return NextResponse.json({ code: r.coupon.code, discount: r.discount, total: sel.price - r.discount, label: r.label });
}
