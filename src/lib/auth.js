import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const COOKIE = "admin_session";
const secret = () => new TextEncoder().encode(process.env.SESSION_SECRET || "dev-secret-change-me-dev-secret-change-me");

export async function createSession() {
  const token = await new SignJWT({ role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("30d")
    .sign(secret());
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

export async function isAdmin() {
  const t = cookies().get(COOKIE)?.value;
  if (!t) return false;
  try {
    await jwtVerify(t, secret());
    return true;
  } catch {
    return false;
  }
}

// Debe llamarse al inicio de cada server action de administración.
export async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("No autorizado");
}
