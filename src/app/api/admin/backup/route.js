import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { buildBackup } from "@/lib/backup";
import { PRIVATE_BUCKET, putObject, signedUrl } from "@/lib/storage";
import { todayStr } from "@/lib/time";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Descarga una copia de seguridad completa (JSON). Guárdala en tu computador o en Google Drive.
// Vercel no deja responder más de ~4,5 MB: si la copia es más grande, se guarda en el
// almacenamiento privado y se descarga desde un enlace temporal.
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const json = JSON.stringify(await buildBackup());
  const filename = `copia-agenda-${todayStr()}.json`;
  if (Buffer.byteLength(json) > 4_000_000) {
    try {
      const path = await putObject(PRIVATE_BUCKET, "copias/descarga.json", Buffer.from(json), "application/json", { upsert: true });
      return NextResponse.redirect(await signedUrl(path, 300));
    } catch {
      return NextResponse.json({ error: "No se pudo preparar la copia. Intenta de nuevo." }, { status: 500 });
    }
  }
  return new Response(json, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
