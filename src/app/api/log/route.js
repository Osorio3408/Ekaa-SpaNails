import { NextResponse } from "next/server";
import { logError } from "@/lib/notify";
import { prisma } from "@/lib/db";

// Errores que ocurren en el navegador de las clientas o de la administradora.
// Se guardan para revisarlos en Ajustes → Errores recientes (sin servicios externos).
export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  // Límite simple para que nadie llene la tabla: máximo 50 errores por hora
  const recent = await prisma.errorLog.count({ where: { createdAt: { gte: new Date(Date.now() - 3600000) } } });
  if (recent < 50 && b.message) {
    await logError(String(b.message).slice(0, 300), String(b.stack || b.digest || "").slice(0, 3000), String(b.path || "").slice(0, 300)).catch(() => {});
  }
  return NextResponse.json({ ok: true });
}
