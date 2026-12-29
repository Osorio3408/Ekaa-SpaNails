import { NextResponse } from "next/server";
import { logError } from "@/lib/notify";
import { prisma } from "@/lib/db";
import { allow } from "@/lib/ratelimit";

// Errores que ocurren en el navegador de las clientas o de la administradora.
// Se guardan para revisarlos en Ajustes → Errores recientes (sin servicios externos).
// Los datos personales (celulares, correos, enlaces de cita) se borran antes de guardar.
export async function POST(req) {
  const b = (await req.json().catch(() => null)) ?? {};
  // Límites: 10 por conexión cada hora y 50 en total por hora, para que nadie llene la tabla
  if (!(await allow("log", 10, 60))) return NextResponse.json({ ok: true });
  const recent = await prisma.errorLog.count({ where: { createdAt: { gte: new Date(Date.now() - 3600000) } } });
  if (recent < 50 && typeof b.message === "string" && b.message) {
    const detail = String(b.stack || b.digest || "").slice(0, 3000);
    await logError(b.message.slice(0, 300), detail, String(b.path || "").slice(0, 300)).catch(() => {});
  }
  return NextResponse.json({ ok: true });
}
