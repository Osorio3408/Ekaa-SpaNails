import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { buildBackup } from "@/lib/backup";
import { todayStr } from "@/lib/time";

export const dynamic = "force-dynamic";

// Descarga una copia de seguridad completa (JSON). Guárdala en tu computador o en Google Drive.
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const backup = await buildBackup();
  return new Response(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="copia-agenda-${todayStr()}.json"`,
    },
  });
}
