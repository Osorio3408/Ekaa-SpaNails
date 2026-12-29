import { prisma } from "@/lib/db";
import { darkLogo, getSettings } from "@/lib/settings";
import { MAX_SERVICES, appointmentItems, parseServiceIds } from "@/lib/booking";
import BookingFlow from "./BookingFlow";

export const dynamic = "force-dynamic";

export default async function ReservarPage({ searchParams }) {
  const [s, services] = await Promise.all([
    getSettings(),
    prisma.service.findMany({
      where: { active: true, onlineBooking: true },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    }),
  ]);
  const activeIds = new Set(services.map((x) => x.id));

  let reschedule = null;
  let rescheduleBlocked = false;
  if (searchParams?.reagendar) {
    const a = await prisma.appointment.findUnique({ where: { token: String(searchParams.reagendar) } });
    if (a && ["PENDING", "CONFIRMED"].includes(a.status)) {
      // Términos, numeral 7: reprogramar desde el enlace solo con la anticipación mínima
      const hoursLeft = (a.start.getTime() - Date.now()) / 3600000;
      const ids = appointmentItems(a).map((i) => i.id).filter((id) => activeIds.has(id));
      const underLimit = (a.rescheduleCount ?? 0) < (s.maxReschedules ?? 1);
      if (hoursLeft >= s.cancelLimitHrs && ids.length && underLimit) {
        reschedule = { token: a.token, serviceIds: ids, name: a.clientName, phone: a.phone };
      } else {
        rescheduleBlocked = true;
      }
    }
  }

  // /reservar?servicio=3 (desde la página principal): ese servicio llega ya marcado
  const preselected = parseServiceIds(searchParams?.servicio).filter((id) => activeIds.has(id));

  return (
    <BookingFlow
      services={services.map((x) => ({
        id: x.id,
        name: x.name,
        description: x.description,
        durationMin: x.durationMin,
        price: x.price,
        image: x.image,
        isExtra: x.isExtra,
        priceFrom: x.priceFrom,
      }))}
      refCode={searchParams?.ref ? String(searchParams.ref).slice(0, 20) : null}
      salonName={s.salonName}
      logoImage={darkLogo(s)}
      reschedule={reschedule}
      rescheduleBlocked={rescheduleBlocked}
      preselected={preselected}
      maxServices={MAX_SERVICES}
      cancelLimitHrs={s.cancelLimitHrs}
      lateToleranceMin={s.lateToleranceMin}
    />
  );
}
