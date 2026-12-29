import { NextResponse } from "next/server";
import { createAppointment } from "@/lib/booking";

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
  if (body.website) return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 }); // honeypot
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
  });
  if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({ token: res.appointment.token });
}
