import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { parseServiceIds } from "@/lib/booking";
import { normalizePhone } from "@/lib/settings";
import { isDateStr, formatDateLong } from "@/lib/time";
import { notifyAdmin } from "@/lib/notify";
import { allow, tooMany } from "@/lib/ratelimit";

// Lista de espera: la clienta deja sus datos cuando no encuentra la hora que quiere.
export async function POST(req) {
  const b = (await req.json().catch(() => null)) ?? {};
  if (b.website) return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 }); // honeypot
  if (!(await allow("espera", 5, 60))) return tooMany();
  const name = String(b.name || "").trim().slice(0, 80);
  const phone = normalizePhone(b.phone);
  if (name.length < 2) return NextResponse.json({ error: "Escribe tu nombre." }, { status: 400 });
  if (phone.length < 10 || phone.length > 15) return NextResponse.json({ error: "Escribe un celular válido." }, { status: 400 });
  const preferredDate = isDateStr(b.preferredDate) ? b.preferredDate : "";

  const ids = parseServiceIds(b.serviceIds);
  const services = ids.length ? await prisma.service.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }) : [];
  const serviceNames = ids.map((id) => services.find((s) => s.id === id)?.name).filter(Boolean).join(" + ");

  // Máximo 3 solicitudes activas por celular
  const active = await prisma.waitlistEntry.count({ where: { phone, status: "ESPERANDO" } });
  if (active >= 3) return NextResponse.json({ error: "Ya estás en la lista de espera. Te escribiremos apenas se libere un espacio." }, { status: 400 });

  await prisma.waitlistEntry.create({
    data: { name, phone, serviceIds: ids.join(","), serviceNames, preferredDate, notes: String(b.notes || "").trim().slice(0, 200) },
  });
  await notifyAdmin({
    title: "Nueva clienta en lista de espera",
    body: `${name} · ${serviceNames || "sin servicio"}${preferredDate ? ` · prefiere el ${formatDateLong(preferredDate)}` : ""}`,
    url: "/admin/recordatorios#espera",
  });
  return NextResponse.json({ ok: true });
}
