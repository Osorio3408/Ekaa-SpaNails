import { prisma } from "./db";
import { todayStr } from "./time";

export const normalizeCode = (c) => String(c || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 30);

// Revisa un código de descuento para un total y una clienta. No lo consume: eso se hace al crear la cita.
export async function evaluateCoupon({ code, total, phone, excludeId = null }) {
  code = normalizeCode(code);
  if (!code) return { error: "Escribe un código." };
  const c = await prisma.coupon.findUnique({ where: { code } });
  const today = todayStr();
  if (!c || !c.active) return { error: "Ese código no existe o ya no está activo." };
  if (c.validFrom && today < c.validFrom) return { error: "Ese código aún no está vigente." };
  if (c.validTo && today > c.validTo) return { error: "Ese código ya venció." };
  if (c.maxUses > 0 && c.uses >= c.maxUses) return { error: "Ese código ya se usó el máximo de veces." };
  if (phone) {
    // Cada clienta usa un mismo código una sola vez (cuentan las citas activas y las realizadas)
    const used = await prisma.appointment.count({
      where: { phone, couponCode: code, status: { in: ["PENDING", "CONFIRMED", "DONE"] }, ...(excludeId ? { id: { not: excludeId } } : {}) },
    });
    if (used > 0) return { error: "Ya usaste este código en otra cita." };
    if (c.firstVisitOnly) {
      // Primera visita: no puede tener citas realizadas ni otras citas activas
      const visits = await prisma.appointment.count({
        where: { phone, status: { in: ["PENDING", "CONFIRMED", "DONE"] }, ...(excludeId ? { id: { not: excludeId } } : {}) },
      });
      if (visits > 0) return { error: "Ese código es solo para la primera visita." };
    }
  }
  const raw = c.percent > 0 ? Math.round((total * c.percent) / 100) : c.amount;
  const discount = Math.max(0, Math.min(total, raw));
  return { coupon: c, discount, label: c.percent > 0 ? `${c.percent} %` : null };
}

// Cuando una cita con cupón se cancela o vence, el uso vuelve a quedar disponible.
// `db` puede ser prisma o una transacción.
export async function releaseCoupon(db, appt) {
  if (!appt?.couponCode) return;
  await db.coupon.updateMany({ where: { code: appt.couponCode, uses: { gt: 0 } }, data: { uses: { decrement: 1 } } });
}

// Al reactivar una cita cancelada con cupón, el uso se vuelve a contar.
export async function reclaimCoupon(db, appt) {
  if (!appt?.couponCode) return;
  await db.coupon.updateMany({ where: { code: appt.couponCode }, data: { uses: { increment: 1 } } });
}
