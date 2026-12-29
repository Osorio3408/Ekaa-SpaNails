import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { expirePending } from "@/lib/availability";
import { retentionSweep } from "@/lib/clients";
import { storeBackup } from "@/lib/backup";
import { logError, notifyAdmin } from "@/lib/notify";
import { addDays, formatTime, localParts, toDate, todayStr } from "@/lib/time";
import { purgeRateLimits } from "@/lib/ratelimit";
import { timingSafeEqual } from "crypto";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Tarea automática diaria (Vercel Cron, plan gratis). Vercel la llama con "Authorization: Bearer <CRON_SECRET>".
// 1. Libera citas pendientes sin abono vencidas.
// 2. Borra datos personales de clientas sin citas hace más de 2 años (Política de datos).
// 3. Guarda una copia de seguridad semanal en el almacenamiento privado.
// 4. Avisa a la administradora cuántas citas tiene hoy.
// 5. Borra errores de más de 30 días y registros viejos de límites e intentos de ingreso.
export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(req.headers.get("authorization") || "");
  const expected = Buffer.from(`Bearer ${secret || ""}`);
  // Comparación en tiempo constante (no revela cuántos caracteres coinciden)
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const out = {};
  try {
    const settings = await prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    out.expired = await expirePending(settings);
    out.anonymized = await retentionSweep(2);
    // Lista de espera para días que ya pasaron
    await prisma.waitlistEntry.deleteMany({ where: { preferredDate: { not: "", lt: todayStr() } } }).catch(() => {});
    // Limpieza: errores de más de 30 días y registros de límites de solicitudes viejos
    out.errorsPurged = (await prisma.errorLog.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 30 * 86400000) } } })).count;
    await purgeRateLimits().catch(() => {});
    await prisma.loginAttempt.deleteMany({ where: { firstAt: { lt: new Date(Date.now() - 86400000) } } }).catch(() => {});
    const weekAgo = Date.now() - 6.5 * 86400000;
    if (!settings.lastBackupAt || settings.lastBackupAt.getTime() < weekAgo) {
      out.backup = await storeBackup();
    }
    const today = todayStr();
    const todays = await prisma.appointment.findMany({
      where: { status: { in: ["PENDING", "CONFIRMED"] }, start: { gte: toDate(today, 0), lt: toDate(addDays(today, 1), 0) } },
      orderBy: { start: "asc" },
      select: { start: true, clientName: true, status: true },
    });
    out.today = todays.length;
    if (todays.length) {
      const first = todays[0];
      const pending = todays.filter((a) => a.status === "PENDING").length;
      await notifyAdmin({
        title: `Hoy tienes ${todays.length} cita${todays.length === 1 ? "" : "s"}`,
        body: `La primera: ${formatTime(localParts(first.start).min)} con ${first.clientName}.${pending ? ` ${pending} sin confirmar.` : ""}`,
        url: "/admin/recordatorios",
      });
    }
    if (out.expired > 0) {
      await notifyAdmin({ title: "Horarios liberados", body: `${out.expired} cita(s) pendiente(s) vencieron sin comprobante de abono.`, url: "/admin" });
    }
  } catch (e) {
    await logError("Tarea diaria", e, "/api/cron/diario").catch(() => {});
    return NextResponse.json({ ok: false, ...out }, { status: 500 });
  }
  return NextResponse.json({ ok: true, ...out });
}
