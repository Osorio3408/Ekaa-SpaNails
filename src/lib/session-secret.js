// Clave para firmar la sesión del panel. Se usa en el servidor y en el middleware (Edge).
// En producción es obligatoria: sin ella cualquiera podría fabricar una sesión de administradora.
const DEV_FALLBACK = "solo-para-desarrollo-local-no-usar-en-produccion-0001";

export function sessionSecret() {
  const s = process.env.SESSION_SECRET || "";
  if (s.length >= 32) return new TextEncoder().encode(s);
  if (process.env.NODE_ENV === "production") {
    throw new Error("Falta SESSION_SECRET (mínimo 32 caracteres) en las variables de entorno.");
  }
  return new TextEncoder().encode(DEV_FALLBACK);
}
