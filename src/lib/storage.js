// Supabase Storage (plan gratis): bucket público "media" para fotos de la página,
// y bucket privado "privado" para comprobantes de abono, fotos de referencia y copias de seguridad.
import sharp from "sharp";
import { randomBytes } from "crypto";

export const PUBLIC_BUCKET = "media";
export const PRIVATE_BUCKET = "privado";

function config() {
  const base = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!base || !key) throw new Error("Falta configurar SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.");
  return { base, key };
}

// Las claves nuevas (sb_secret_...) no son JWT: solo van en apikey. Las antiguas (service_role) van en ambos.
const auth = (key) => (key.startsWith("sb_") ? { apikey: key } : { Authorization: `Bearer ${key}`, apikey: key });

async function ensureBucket(base, key, bucket, isPublic) {
  await fetch(`${base}/storage/v1/bucket`, {
    method: "POST",
    headers: { ...auth(key), "Content-Type": "application/json" },
    body: JSON.stringify({ id: bucket, name: bucket, public: isPublic }),
  }).catch(() => {});
}

export async function putObject(bucket, path, body, contentType, { upsert = false } = {}) {
  const { base, key } = config();
  const send = () =>
    fetch(`${base}/storage/v1/object/${bucket}/${path}`, {
      method: "POST",
      headers: { ...auth(key), "Content-Type": contentType, "Cache-Control": "max-age=31536000", "x-upsert": String(upsert) },
      body,
    });
  let res = await send();
  if (!res.ok) {
    await ensureBucket(base, key, bucket, bucket === PUBLIC_BUCKET);
    res = await send();
  }
  if (!res.ok) throw new Error("No se pudo guardar el archivo.");
  return bucket === PUBLIC_BUCKET ? `${base}/storage/v1/object/public/${bucket}/${path}` : path;
}

// Enlace temporal para ver un archivo privado (solo se genera para la administradora)
export async function signedUrl(path, expiresIn = 600) {
  const { base, key } = config();
  const res = await fetch(`${base}/storage/v1/object/sign/${PRIVATE_BUCKET}/${path}`, {
    method: "POST",
    headers: { ...auth(key), "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.signedURL) throw new Error("No se pudo abrir el archivo.");
  return `${base}/storage/v1${j.signedURL}`;
}

// Convierte cualquier foto a WebP (calidad 90, máx. 2000 px, respeta la orientación del celular)
export async function toWebp(buffer, maxSide = 2000) {
  return sharp(buffer, { failOn: "none" })
    .rotate()
    .resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 90, effort: 5, smartSubsample: true, alphaQuality: 100 })
    .toBuffer();
}

export const randomName = (ext) => `${Date.now()}-${randomBytes(4).toString("hex")}.${ext}`;

export const RASTER_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/avif"];
export const MAX_UPLOAD = 4 * 1024 * 1024; // Vercel acepta hasta ~4.5 MB por solicitud
