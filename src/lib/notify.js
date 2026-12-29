// Avisos a la administradora (gratis):
// - Notificación push al celular o computador donde activó "Avisos" en Ajustes (claves VAPID propias).
// - Correo con Resend (plan gratis), si se configuran RESEND_API_KEY y ADMIN_NOTIFY_EMAIL.
// Nunca hace fallar la acción que lo llama: si un aviso no sale, se registra y se sigue.
import * as webpush from "web-push"; // web-push 4.x es ESM y solo tiene exportaciones con nombre
import { prisma } from "./db";

let vapidReady = false;
function setupVapid() {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  if (!vapidReady) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:avisos@example.com", pub, priv);
    vapidReady = true;
  }
  return true;
}

async function sendPush({ title, body, url }) {
  if (!setupVapid()) return;
  const subs = await prisma.pushSubscription.findMany();
  const payload = JSON.stringify({ title, body, url });
  await Promise.allSettled(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 });
      } catch (e) {
        // 404/410: el celular ya no acepta avisos (desinstaló la app o revocó el permiso)
        // 400/403: la suscripción es inválida o de otras claves; también se borra
        if ([400, 403, 404, 410].includes(e?.statusCode)) await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
      }
    })
  );
}

async function sendEmail({ title, body, url }) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.ADMIN_NOTIFY_EMAIL;
  if (!key || !to) return;
  const site = process.env.NEXT_PUBLIC_SITE_URL || "";
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.RESEND_FROM || "Agenda <onboarding@resend.dev>",
      to: [to],
      subject: title,
      text: `${body}\n\n${site}${url || "/admin"}`,
    }),
  });
}

// `maxWaitMs`: tiempo máximo que se espera el aviso antes de responder (en Vercel la función tiene 10 s)
export async function notifyAdmin({ title, body, url = "/admin" }, { maxWaitMs = 3000 } = {}) {
  const timeout = new Promise((r) => setTimeout(r, maxWaitMs));
  try {
    await Promise.race([Promise.allSettled([sendPush({ title, body, url }), sendEmail({ title, body, url })]), timeout]);
  } catch (e) {
    await logError("Aviso a la administradora", e).catch(() => {});
  }
}

// Quita datos personales de un texto de error: celulares, correos y códigos de enlaces de cita.
export function redact(text) {
  return String(text || "")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[correo]")
    .replace(/\/(cita|resena)\/[\w-]{8,}/g, "/$1/[enlace]")
    .replace(/\b[0-9a-f]{20,}\b/gi, "[codigo]")
    .replace(/\+?\d[\d\s-]{8,}\d/g, "[numero]");
}

// Guarda el error para revisarlo en Ajustes. Solo el mensaje y las líneas del código
// (no los valores de la consulta, que pueden traer nombres o celulares).
export async function logError(message, err, path = "") {
  const msg = err?.code ? `${err.code}: ${String(err.message || "").split("\n").pop()}` : String(err?.message || err || "");
  const frames = String(err?.stack || "")
    .split("\n")
    .filter((l) => l.trim().startsWith("at "))
    .slice(0, 12)
    .join("\n");
  await prisma.errorLog.create({
    data: {
      message: redact(String(message)).slice(0, 300),
      path: redact(String(path)).slice(0, 300),
      detail: redact(`${msg}\n${frames}`).slice(0, 3000),
    },
  });
}
