import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import BookingFlow from "./BookingFlow";

export const dynamic = "force-dynamic";

export default async function ReservarPage({ searchParams }) {
  const [s, services] = await Promise.all([
    getSettings(),
    prisma.service.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
  ]);
  let reschedule = null;
  if (searchParams?.reagendar) {
    const a = await prisma.appointment.findUnique({ where: { token: String(searchParams.reagendar) } });
    if (a && ["PENDING", "CONFIRMED"].includes(a.status)) {
      reschedule = { token: a.token, serviceId: a.serviceId, name: a.clientName, phone: a.phone };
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
      }))}
      salonName={s.salonName}
      reschedule={reschedule}
    />
  );
}
