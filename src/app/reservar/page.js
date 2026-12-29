import { prisma } from "@/lib/db";
import { darkLogo, getSettings, waLink } from "@/lib/settings";
import { siteUrl } from "@/lib/site";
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
  let rescheduleBlocked = ""; // "", "hours", "count", "services" o "inactive"
  let blockedToken = "";
  if (searchParams?.reagendar) {
    const a = await prisma.appointment.findUnique({ where: { token: String(searchParams.reagendar) } });
    if (a) blockedToken = a.token;
    if (!a || !["PENDING", "CONFIRMED"].includes(a.status)) {
      rescheduleBlocked = "inactive";
    } else {
      // Términos, numeral 7: reprogramar desde el enlace solo con la anticipación mínima y las veces permitidas.
      // Si un servicio de la cita ya no se reserva en línea, no se descarta en silencio: se pide hacerlo por WhatsApp.
      const hoursLeft = (a.start.getTime() - Date.now()) / 3600000;
      const allIds = appointmentItems(a).map((i) => i.id);
      if (hoursLeft < s.cancelLimitHrs) rescheduleBlocked = "hours";
      else if ((a.rescheduleCount ?? 0) >= (s.maxReschedules ?? 1)) rescheduleBlocked = "count";
      else if (!allIds.length || allIds.some((id) => !activeIds.has(id))) rescheduleBlocked = "services";
      else reschedule = { token: a.token, serviceIds: allIds, name: a.clientName, phone: a.phone };
    }
  }
  const whatsappUrl = s.whatsapp
    ? waLink(s.whatsapp, `Hola ${s.salonName}, quiero cambiar mi cita.${blockedToken ? ` Mi enlace: ${siteUrl()}/cita/${blockedToken}` : ""}`)
    : "";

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
      whatsappUrl={whatsappUrl}
      blockedToken={blockedToken}
      depositAmount={s.depositAmount || 0}
      hasPayInfo={!!s.payInfo}
      noServicesWhatsapp={s.whatsapp ? waLink(s.whatsapp, `Hola ${s.salonName}, quiero agendar una cita.`) : ""}
    />
  );
}
