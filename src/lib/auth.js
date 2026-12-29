import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { sessionSecret } from "./session-secret";

const COOKIE = "admin_session";

async function currentVersion() {
  const s = await prisma.setting.findUnique({ where: { id: 1 }, select: { sessionVersion: true } });
  return s?.sessionVersion ?? 1;
}

export async function createSession() {
  const v = await currentVersion();
  const token = await new SignJWT({ role: "admin", v })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(sessionSecret());
  cookies().set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export function destroySession() {
  cookies().delete(COOKIE);
}

// Verifica la firma de la sesión Y que no se haya cerrado desde "Cerrar sesión en todos los dispositivos".
// Se llama en el layout del panel, en cada acción y en cada ruta de administración
// (el middleware solo es una primera barrera).
export async function isAdmin() {
  const t = cookies().get(COOKIE)?.value;
  if (!t) return false;
  try {
    const { payload } = await jwtVerify(t, sessionSecret());
    if (payload.role !== "admin") return false;
    return (payload.v ?? 1) === (await currentVersion());
  } catch {
    return false;
  }
}

export async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("No autorizado");
}

// Para cada página del panel: al navegar dentro del panel, Next.js no vuelve a ejecutar el diseño
// general, así que cada página revisa la sesión (incluida "Cerrar sesión en todos los dispositivos").
export async function guardPage() {
  if (!(await isAdmin())) redirect("/admin/login");
}

// Cierra todas las sesiones abiertas (otros celulares o computadores)
export async function revokeAllSessions() {
  await prisma.setting.update({ where: { id: 1 }, data: { sessionVersion: { increment: 1 } } });
}
