import { NextResponse } from "next/server";
import { createAppointment } from "@/lib/booking";
import { localParts, formatDateLong, formatTime } from "@/lib/time";
import { logError, notifyAdmin } from "@/lib/notify";

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
  if (body.website) return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 }); // honeypot
  try {
    const res = await createAppointment({
      serviceIds: body.serviceIds ?? body.serviceId,
      date: body.date,
      min: body.min,
      name: body.name,
      phone: body.phone,
      notes: body.notes,
      rescheduleToken: body.rescheduleToken,
      acceptTerms: body.acceptTerms === true,
      photoConsent: body.photoConsent === true,
      couponCode: body.couponCode,
      ref: body.ref,
      birthday: body.birthday,
    });
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });

    const a = res.appointment;
    const p = localParts(a.start);
    await notifyAdmin({
      title: res.rescheduled ? "Cita reprogramada" : "Nueva cita",
      body: `${a.clientName} · ${a.serviceName} · ${formatDateLong(p.dateStr)} ${formatTime(p.min)}`,
      url: `/admin?fecha=${p.dateStr}#cita-${a.id}`,
    });
    return NextResponse.json({ token: a.token });
  } catch (e) {
    await logError("Error al crear una cita", e, "/api/appointments").catch(() => {});
    return NextResponse.json({ error: "No pudimos guardar tu cita. Intenta de nuevo en un momento." }, { status: 500 });
  }
}
