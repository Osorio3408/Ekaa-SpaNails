import { headers } from "next/headers";

// Dirección pública del sitio para armar enlaces (cita, reseña, términos).
// Usa NEXT_PUBLIC_SITE_URL y, si no está, el dominio con el que se abrió el panel.
export function siteUrl() {
  const env = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  if (env && !env.includes("localhost")) return env;
  try {
    const h = headers();
    const host = h.get("x-forwarded-host") || h.get("host");
    if (host) return `${h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https")}://${host}`;
  } catch {}
  return env;
}
