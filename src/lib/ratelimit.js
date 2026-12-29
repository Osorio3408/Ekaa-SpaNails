import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "./db";

// IP de quien hace la solicitud (Vercel la envía en x-forwarded-for)
export function clientIp() {
  try {
    const h = headers();
    return (h.get("x-forwarded-for") || h.get("x-real-ip") || "local").split(",")[0].trim().slice(0, 60);
  } catch {
    return "local";
  }
}

// Ventana fija: máximo `max` solicitudes por `windowMin` minutos para esa acción y esa IP.
// Devuelve true si se permite. Si la base de datos falla, deja pasar (no bloquea a clientas reales).
export async function allow(action, max, windowMin) {
  const key = `${action}:${clientIp()}`.slice(0, 100);
  const now = new Date();
  try {
    const row = await prisma.rateLimit.findUnique({ where: { key } });
    if (!row || now - row.windowStart > windowMin * 60000) {
      await prisma.rateLimit.upsert({ where: { key }, update: { count: 1, windowStart: now }, create: { key, count: 1, windowStart: now } });
      return true;
    }
    if (row.count >= max) return false;
    await prisma.rateLimit.update({ where: { key }, data: { count: { increment: 1 } } });
    return true;
  } catch {
    return true;
  }
}

export const tooMany = (msg = "Hiciste muchas solicitudes seguidas. Espera unos minutos e inténtalo de nuevo.") =>
  NextResponse.json({ error: msg, code: "RATE_LIMIT" }, { status: 429 });

// Limpieza de registros viejos (la llama la tarea diaria)
export const purgeRateLimits = () => prisma.rateLimit.deleteMany({ where: { windowStart: { lt: new Date(Date.now() - 2 * 86400000) } } });
