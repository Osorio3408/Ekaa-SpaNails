import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { signedUrl } from "@/lib/storage";

// Abre un archivo privado (comprobante, referencia o copia) con un enlace temporal de 10 minutos.
export async function GET(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const path = new URL(req.url).searchParams.get("path") || "";
  if (!/^[a-z]+s\/[\w.-]+$/i.test(path) || path.includes("..")) return NextResponse.json({ error: "Ruta inválida" }, { status: 400 });
  try {
    return NextResponse.redirect(await signedUrl(path));
  } catch {
    return NextResponse.json({ error: "No se pudo abrir el archivo." }, { status: 404 });
  }
}
