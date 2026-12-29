import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { notifyAdmin } from "@/lib/notify";

// Registrar (POST) o quitar (DELETE) este celular/computador para recibir avisos push.
export async function POST(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const sub = await req.json().catch(() => null);
  const endpoint = sub?.endpoint;
  const p256dh = sub?.keys?.p256dh;
  const auth = sub?.keys?.auth;
  const ok = (v, max) => typeof v === "string" && v.length > 0 && v.length <= max;
  if (!ok(endpoint, 1000) || !ok(p256dh, 200) || !ok(auth, 100) || !/^https:\/\//.test(endpoint)) {
    return NextResponse.json({ error: "Suscripción inválida" }, { status: 400 });
  }
  await prisma.pushSubscription.upsert({ where: { endpoint }, update: { p256dh, auth }, create: { endpoint, p256dh, auth } });
  if (sub.test) await notifyAdmin({ title: "Avisos activados ✓", body: "Te avisaremos aquí de citas nuevas, cancelaciones, comprobantes y reseñas.", url: "/admin" });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { endpoint } = await req.json().catch(() => ({}));
  if (endpoint) await prisma.pushSubscription.deleteMany({ where: { endpoint } });
  return NextResponse.json({ ok: true });
}
