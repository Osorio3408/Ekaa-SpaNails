import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { MAX_UPLOAD, PRIVATE_BUCKET, RASTER_TYPES, putObject, randomName, toWebp } from "@/lib/storage";
import { formatDateLong, formatTime, localParts } from "@/lib/time";
import { notifyAdmin } from "@/lib/notify";

export const runtime = "nodejs";

// La clienta sube, desde el enlace de su cita, el comprobante del abono o una foto de referencia del diseño.
// Se guardan en un almacenamiento PRIVADO: solo la administradora los puede ver.
export async function POST(req, { params }) {
  const tipo = new URL(req.url).searchParams.get("tipo");
  if (!["comprobante", "referencia"].includes(tipo)) return NextResponse.json({ error: "Tipo inválido" }, { status: 400 });

  const a = await prisma.appointment.findUnique({ where: { token: String(params.token) } });
  if (!a || !["PENDING", "CONFIRMED"].includes(a.status)) return NextResponse.json({ error: "Esta cita ya no admite archivos." }, { status: 400 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") return NextResponse.json({ error: "Archivo inválido" }, { status: 400 });
  if (file.size > MAX_UPLOAD) return NextResponse.json({ error: "La imagen pesa más de 4 MB." }, { status: 400 });
  if (!RASTER_TYPES.includes(file.type)) return NextResponse.json({ error: "Sube una foto (JPG, PNG, WebP o HEIC)." }, { status: 400 });

  let body;
  try {
    body = await toWebp(Buffer.from(await file.arrayBuffer()), 1600);
  } catch {
    return NextResponse.json({ error: "No pudimos leer la imagen. Prueba con otra foto." }, { status: 400 });
  }
  try {
    const path = await putObject(PRIVATE_BUCKET, `${tipo}s/${a.id}-${randomName("webp")}`, body, "image/webp");
    await prisma.appointment.update({ where: { id: a.id }, data: tipo === "comprobante" ? { proofImage: path } : { referenceImage: path } });
  } catch {
    return NextResponse.json({ error: "No pudimos guardar la imagen. Envíala por WhatsApp." }, { status: 500 });
  }

  const p = localParts(a.start);
  await notifyAdmin({
    title: tipo === "comprobante" ? "Llegó un comprobante de abono" : "Foto de referencia nueva",
    body: `${a.clientName} · ${formatDateLong(p.dateStr)} ${formatTime(p.min)}`,
    url: `/admin?fecha=${p.dateStr}#cita-${a.id}`,
  });
  return NextResponse.json({ ok: true });
}
