import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { sessionSecret } from "@/lib/session-secret";

// Primera barrera del panel. La verificación completa (incluida la versión de sesión)
// la hace también el servidor en el layout del panel y en cada acción.
export async function middleware(req) {
  const { pathname } = req.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();
  const t = req.cookies.get("admin_session")?.value;
  try {
    if (!t) throw new Error("sin sesión");
    await jwtVerify(t, sessionSecret());
    return NextResponse.next();
  } catch {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    return NextResponse.redirect(new URL("/admin/login", req.url));
  }
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
