// Clave del panel: se guarda cifrada (scrypt) en la base de datos.
// Mientras no se haya cambiado desde Ajustes, se usa ADMIN_PASSWORD del entorno.
import { randomBytes, scrypt as _scrypt, timingSafeEqual } from "crypto";
import { promisify } from "util";

const scrypt = promisify(_scrypt);

export async function hashPassword(plain) {
  const salt = randomBytes(16);
  const key = await scrypt(String(plain), salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

function safeEqual(a, b) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function verifyPassword(plain, storedHash) {
  plain = String(plain || "");
  if (storedHash) {
    const [algo, saltHex, keyHex] = storedHash.split("$");
    if (algo !== "scrypt" || !saltHex || !keyHex) return false;
    const key = await scrypt(plain, Buffer.from(saltHex, "hex"), 64);
    return safeEqual(key.toString("hex"), keyHex);
  }
  const envPass = process.env.ADMIN_PASSWORD || "";
  return envPass.length > 0 && safeEqual(plain, envPass);
}
