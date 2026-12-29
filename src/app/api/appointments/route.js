import { NextResponse } from "next/server";
import { createAppointment } from "@/lib/booking";
import { localParts, formatDateLong, formatTime } from "@/lib/time";
import { logError, notifyAdmin } from "@/lib/notify";
import { allow, tooMany } from "@/lib/ratelimit";

export async function POST(req) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  if (body.website) return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 }); // honeypot
  // Máximo 6 reservas por hora desde la misma conexión (evita llenar la agenda con citas falsas)
  if (!(await allow("reserva", 6, 60))) {
    return tooMany("Hiciste varias reservas seguidas. Si necesitas más citas, escríbenos por WhatsApp.");
  }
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
    if (res.error) return NextResponse.json({ error: res.error, code: res.code || null }, { status: 400 });

    const a = res.appointment;
    const p = localParts(a.start);
    // El aviso no debe demorar la respuesta a la clienta: como máximo 2,5 s
    await notifyAdmin(
      {
        title: res.rescheduled ? "Cita reprogramada" : "Nueva cita",
        body: `${a.clientName} · ${a.serviceName} · ${formatDateLong(p.dateStr)} ${formatTime(p.min)}`,
        url: `/admin?fecha=${p.dateStr}#cita-${a.id}`,
      },
      { maxWaitMs: 2500 }
    );
    return NextResponse.json({ token: a.token });
  } catch (e) {
    await logError("Error al crear una cita", e, "/api/appointments").catch(() => {});
    return NextResponse.json({ error: "No pudimos guardar tu cita. Intenta de nuevo en un momento." }, { status: 500 });
  }
}
