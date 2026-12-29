import { prisma } from "./db";
import { todayStr } from "./time";

export const normalizeCode = (c) => String(c || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 30);

// Revisa un código de descuento para un total y una clienta. No lo consume: eso se hace al crear la cita.
export async function evaluateCoupon({ code, total, phone }) {
  code = normalizeCode(code);
  if (!code) return { error: "Escribe un código." };
  const c = await prisma.coupon.findUnique({ where: { code } });
  const today = todayStr();
  if (!c || !c.active) return { error: "Ese código no existe o ya no está activo." };
  if (c.validFrom && today < c.validFrom) return { error: "Ese código aún no está vigente." };
  if (c.validTo && today > c.validTo) return { error: "Ese código ya venció." };
  if (c.maxUses > 0 && c.uses >= c.maxUses) return { error: "Ese código ya se usó el máximo de veces." };
  if (c.firstVisitOnly && phone) {
    const visits = await prisma.appointment.count({ where: { phone, status: "DONE" } });
    if (visits > 0) return { error: "Ese código es solo para la primera visita." };
  }
  const raw = c.percent > 0 ? Math.round((total * c.percent) / 100) : c.amount;
  const discount = Math.max(0, Math.min(total, raw));
  return { coupon: c, discount, label: c.percent > 0 ? `${c.percent} %` : null };
}
