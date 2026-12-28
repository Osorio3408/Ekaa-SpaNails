import { prisma } from "./db";

export async function getSettings() {
  return prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
}

export function hexToChannels(hex, fallback = "0 0 0") {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

// Logo para fondos claros (páginas internas). Si el logo de la portada es la versión blanca
// (texto claro sobre la portada), no sirve sobre fondo crema: se usa el nombre escrito.
export function darkLogo(s) {
  if (!s.logoImage) return "";
  if (!s.heroLightText) return s.logoImage;
  return s.logoImage.includes("-white") ? s.logoImage.replace("-white", "") : "";
}

export function normalizePhone(raw) {
  const d = String(raw || "").replace(/\D/g, "");
  if (d.length === 10 && d.startsWith("3")) return "57" + d;
  return d;
}

export function waLink(phone, text) {
  return `https://wa.me/${normalizePhone(phone)}?text=${encodeURIComponent(text)}`;
}
