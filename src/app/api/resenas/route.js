import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canReview, findReviewAppointment } from "@/lib/reviews";
import { notifyAdmin } from "@/lib/notify";
import { allow, tooMany } from "@/lib/ratelimit";

export async function POST(req) {
  const body = await req.json().catch(() => null);
  if (!body || body.website) return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 }); // honeypot
  if (!(await allow("resena", 5, 60))) return tooMany();

  const a = await findReviewAppointment(body.token);
  if (!canReview(a)) return NextResponse.json({ error: "Este enlace de reseña no es válido." }, { status: 400 });

  const rating = Number(body.rating);
  const text = String(body.text || "").trim().slice(0, 400);
  const name = String(body.name || "").trim().slice(0, 60);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return NextResponse.json({ error: "Elige de 1 a 5 estrellas." }, { status: 400 });
  if (text.length < 3) return NextResponse.json({ error: "Cuéntanos un poco de tu experiencia." }, { status: 400 });

  const existing = await prisma.testimonial.findUnique({ where: { appointmentId: a.id } });
  if (existing) return NextResponse.json({ error: "Ya recibimos tu reseña. ¡Gracias!" }, { status: 409 });

  try {
    await prisma.testimonial.create({
      data: { rating, text, name, active: false, source: "cliente", appointmentId: a.id, sortOrder: 100 },
    });
  } catch {
    // Dos envíos al mismo tiempo: la restricción única evita duplicados
    return NextResponse.json({ error: "Ya recibimos tu reseña. ¡Gracias!" }, { status: 409 });
  }
  await notifyAdmin({
    title: `Nueva reseña ${"★".repeat(rating)}`,
    body: `${name || a.clientName}: “${text.slice(0, 120)}”`,
    url: "/admin/pagina?tab=opiniones",
  });
  return NextResponse.json({ ok: true });
}
