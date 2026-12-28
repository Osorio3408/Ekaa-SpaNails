import { prisma } from "@/lib/db";
import { darkLogo, getSettings } from "@/lib/settings";
import BookingFlow from "./BookingFlow";

export const dynamic = "force-dynamic";

export default async function ReservarPage({ searchParams }) {
  const [s, services] = await Promise.all([
    getSettings(),
    prisma.service.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
  ]);
  let reschedule = null;
  let rescheduleBlocked = false;
  if (searchParams?.reagendar) {
    const a = await prisma.appointment.findUnique({ where: { token: String(searchParams.reagendar) } });
    if (a && ["PENDING", "CONFIRMED"].includes(a.status)) {
      // Términos, numeral 7: reprogramar desde el enlace solo con la anticipación mínima
      const hoursLeft = (a.start.getTime() - Date.now()) / 3600000;
      if (hoursLeft >= s.cancelLimitHrs) {
        reschedule = { token: a.token, serviceId: a.serviceId, name: a.clientName, phone: a.phone };
      } else {
        rescheduleBlocked = true;
      }
    }
  }
  return (
    <BookingFlow
      services={services.map((x) => ({
        id: x.id,
        name: x.name,
        description: x.description,
        durationMin: x.durationMin,
        price: x.price,
        image: x.image,
      }))}
      salonName={s.salonName}
      logoImage={darkLogo(s)}
      reschedule={reschedule}
      rescheduleBlocked={rescheduleBlocked}
      cancelLimitHrs={s.cancelLimitHrs}
      lateToleranceMin={s.lateToleranceMin}
    />
  );
}
