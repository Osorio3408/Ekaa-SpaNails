import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import sharp from "sharp";
import { isAdmin } from "@/lib/auth";

export const runtime = "nodejs";

const BUCKET = "media";
const MAX_BYTES = 4 * 1024 * 1024; // Vercel acepta hasta ~4.5 MB por solicitud
const MAX_SIDE = 2000; // suficiente para portada en pantallas grandes
const RASTER = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/avif"];

// Las claves nuevas (sb_secret_...) no son JWT: solo van en apikey. Las antiguas (service_role) van en ambos.
const auth = (key) => (key.startsWith("sb_") ? { apikey: key } : { Authorization: `Bearer ${key}`, apikey: key });

async function ensureBucket(base, key) {
  await fetch(`${base}/storage/v1/bucket`, {
    method: "POST",
    headers: { ...auth(key), "Content-Type": "application/json" },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
  }).catch(() => {});
}

// Convierte cualquier foto a WebP: corrige orientación, limita a 2000 px y usa calidad 90
// (visualmente igual al original y mucho más liviana). Transparencias de PNG se conservan.
async function toWebp(buffer) {
  return sharp(buffer, { failOn: "none" })
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 90, effort: 5, smartSubsample: true, alphaQuality: 100 })
    .toBuffer();
}

export async function POST(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const base = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) {
    return NextResponse.json(
      { error: "Falta configurar SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY para subir fotos. Mientras tanto, pega un enlace de imagen." },
      { status: 500 }
    );
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") return NextResponse.json({ error: "Archivo inválido" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "La imagen pesa más de 4 MB." }, { status: 400 });

  const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name || "");
  if (!isSvg && !RASTER.includes(file.type)) {
    return NextResponse.json({ error: "Usa una imagen JPG, PNG, WebP, HEIC o SVG." }, { status: 400 });
  }

  const raw = Buffer.from(await file.arrayBuffer());
  let body, contentType, ext;
  if (isSvg) {
    // El SVG es vectorial: ya es liviano y se ve nítido a cualquier tamaño. Se guarda tal cual.
    // Se permite solo porque esta ruta es exclusiva de la administradora y se muestra con <img>
    // (ahí el navegador no ejecuta scripts del SVG).
    body = raw;
    contentType = "image/svg+xml";
    ext = "svg";
  } else {
    try {
      body = await toWebp(raw);
    } catch {
      return NextResponse.json({ error: "No se pudo leer la imagen. Prueba con otra foto." }, { status: 400 });
    }
    contentType = "image/webp";
    ext = "webp";
  }

  const name = `${Date.now()}-${randomBytes(4).toString("hex")}.${ext}`;
  const send = () =>
    fetch(`${base}/storage/v1/object/${BUCKET}/${name}`, {
      method: "POST",
      headers: { ...auth(key), "Content-Type": contentType, "Cache-Control": "max-age=31536000", "x-upsert": "false" },
      body,
    });

  let res = await send();
  if (!res.ok) {
    await ensureBucket(base, key);
    res = await send();
  }
  if (!res.ok) return NextResponse.json({ error: "No se pudo subir la imagen." }, { status: 500 });
  return NextResponse.json({ url: `${base}/storage/v1/object/public/${BUCKET}/${name}` });
}
