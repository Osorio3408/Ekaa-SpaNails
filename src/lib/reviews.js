import { prisma } from "./db";

// Una cita admite reseña si ya pasó y no fue cancelada ni marcada como inasistencia.
export function canReview(a) {
  return a && !["CANCELLED", "NOSHOW"].includes(a.status) && a.start < new Date();
}

export async function findReviewAppointment(token) {
  if (typeof token !== "string" || token.length < 10 || token.length > 64) return null;
  return prisma.appointment.findUnique({ where: { reviewToken: token } });
}

export const reviewerName = (t, salonName) => t.name?.trim() || `Clienta de ${salonName}`;
