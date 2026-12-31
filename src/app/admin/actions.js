"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { createSession, destroySession, requireAdmin, revokeAllSessions } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { appointmentCharges, changeStatus, createAppointment, updateAppointment } from "@/lib/booking";
import { anonymizeClient, ensureProfile } from "@/lib/clients";
import { normalizeCode } from "@/lib/coupons";
import { normalizePhone } from "@/lib/settings";
import { addDays, hhmmToMin, isDateStr, localParts, toDate, todayStr } from "@/lib/time";

const refresh = () => revalidatePath("/", "layout");
const str = (fd, k) => String(fd.get(k) ?? "").trim();
const int = (fd, k, d = 0) => {
  const n = parseInt(fd.get(k), 10);
  return Number.isFinite(n) ? n : d;
};
const on = (fd, k) => fd.get(k) === "on";
const isHex = (s) => /^#[0-9a-f]{6}$/i.test(s);
const isHhmm = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const isUrl = (v) => v === "" || /^(https?:\/\/|\/(?!\/))/i.test(v);

// ---------------------------------------------------------------------------
// Ingreso al panel: bloqueo de 15 minutos tras 5 intentos fallidos
// ---------------------------------------------------------------------------
const MAX_TRIES = 5;
const LOCK_MIN = 15;

function clientKey() {
  const h = headers();
  const ip = (h.get("x-forwarded-for") || h.get("x-real-ip") || "local").split(",")[0].trim();
  return `login:${ip}`.slice(0, 100);
}

export async function login(_prev, fd) {
  const key = clientKey();
  const now = new Date();
  const att = await prisma.loginAttempt.findUnique({ where: { key } });
  if (att?.lockedUntil && att.lockedUntil > now) {
    const mins = Math.ceil((att.lockedUntil - now) / 60000);
    return { error: `Demasiados intentos. Espera ${mins} minuto(s) e inténtalo de nuevo.` };
  }
  const settings = await prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  const ok = await verifyPassword(str(fd, "password"), settings.adminPasswordHash);
  if (!ok) {
    const windowStart = att && now - att.firstAt < LOCK_MIN * 60000 ? att.firstAt : now;
    const count = att && windowStart === att.firstAt ? att.count + 1 : 1;
    await prisma.loginAttempt.upsert({
      where: { key },
      update: { count, firstAt: windowStart, lockedUntil: count >= MAX_TRIES ? new Date(now.getTime() + LOCK_MIN * 60000) : null },
      create: { key, count, firstAt: windowStart },
    });
    const left = MAX_TRIES - count;
    return { error: left > 0 ? `Clave incorrecta. Te quedan ${left} intento(s).` : `Demasiados intentos. Espera ${LOCK_MIN} minutos.` };
  }
  await prisma.loginAttempt.deleteMany({ where: { key } });
  await createSession();
  redirect("/admin");
}

export async function logout() {
  destroySession();
  redirect("/admin/login");
}

// Cierra la sesión en todos los celulares y computadores (por ejemplo, si se pierde un celular)
export async function logoutEverywhere() {
  await requireAdmin();
  await revokeAllSessions();
  destroySession();
  redirect("/admin/login");
}

export async function changePassword(_prev, fd) {
  await requireAdmin();
  const settings = await prisma.setting.findUnique({ where: { id: 1 } });
  if (!(await verifyPassword(str(fd, "current"), settings.adminPasswordHash))) return { error: "La clave actual no es correcta." };
  const next = String(fd.get("next") || "");
  if (next.length < 10) return { error: "La clave nueva debe tener al menos 10 caracteres." };
  if (next !== String(fd.get("confirm") || "")) return { error: "Las claves nuevas no coinciden." };
  await prisma.setting.update({
    where: { id: 1 },
    data: { adminPasswordHash: await hashPassword(next), sessionVersion: { increment: 1 } },
  });
  await createSession(); // este dispositivo sigue conectado; los demás deben volver a entrar
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Citas
// ---------------------------------------------------------------------------
// Cambia el estado de una cita. Al reactivar revisa que el horario siga libre; al cancelar libera el cupón.
// Devuelve { error } si no se pudo (por ejemplo, otra cita ya ocupa ese horario).
export async function setStatus(fd) {
  await requireAdmin();
  const status = str(fd, "status");
  if (!["PENDING", "CONFIRMED", "CANCELLED", "NOSHOW", "DONE"].includes(status)) return { error: "Estado inválido." };
  const reason = str(fd, "reason").slice(0, 160);
  const r = await changeStatus(int(fd, "id"), status, { reason: reason ? `Cancelada por el estudio: ${reason}` : "Cancelada por el estudio" });
  refresh();
  return r.error ? { error: r.error } : { ok: true };
}

export async function markReminderSent(fd) {
  await requireAdmin();
  await prisma.appointment.update({ where: { id: int(fd, "id") }, data: { reminderSent: true } });
  refresh();
}

export async function markTermsSent(fd) {
  await requireAdmin();
  await prisma.appointment.update({ where: { id: int(fd, "id") }, data: { termsSentAt: new Date() } });
  refresh();
}

// Abono: registrar el valor recibido (y opcionalmente confirmar la cita de una vez)
export async function registerDeposit(fd) {
  await requireAdmin();
  const id = int(fd, "id");
  const amount = Math.max(0, int(fd, "amount", 0));
  const data = amount > 0 ? { depositReceived: true, depositAmount: amount, depositAt: new Date() } : { depositReceived: false, depositAmount: 0, depositAt: null };
  if (amount > 0 && on(fd, "confirm")) {
    const a = await prisma.appointment.findUnique({ where: { id }, select: { status: true } });
    if (a?.status === "PENDING") Object.assign(data, { status: "CONFIRMED", confirmedAt: new Date() });
  }
  await prisma.appointment.update({ where: { id }, data });
  refresh();
}

// Cobros adicionales dentro de una cita (por ejemplo, pegar dos uñas). Se suman al valor de la cita,
// así cuentan en el saldo, en Análisis, en la ficha de la clienta y en la exportación.
// Un valor negativo sirve como ajuste o rebaja.
export async function addCharge(_prev, fd) {
  await requireAdmin();
  const id = int(fd, "id");
  const label = str(fd, "label").slice(0, 80);
  const amount = Math.round(Number(String(fd.get("amount") ?? "").replace(/[^\d-]/g, "")));
  if (!label) return { error: "Escribe qué se cobró (por ejemplo, “Pegar 2 uñas”)." };
  if (!Number.isFinite(amount) || amount === 0) return { error: "Escribe el valor del cobro." };
  if (Math.abs(amount) > 5000000) return { error: "El valor es demasiado alto." };
  const a = await prisma.appointment.findUnique({ where: { id }, select: { price: true, charges: true } });
  if (!a) return { error: "La cita no existe." };
  const charges = appointmentCharges(a);
  if (charges.length >= 20) return { error: "Máximo 20 cobros por cita." };
  if (a.price + amount < 0) return { error: "El ajuste deja la cita con valor negativo." };
  charges.push({ id: Math.random().toString(36).slice(2, 10), label, amount, at: new Date().toISOString() });
  await prisma.appointment.update({ where: { id }, data: { charges, price: a.price + amount } });
  refresh();
  return { ok: true };
}

export async function deleteCharge(fd) {
  await requireAdmin();
  const id = int(fd, "id");
  const chargeId = str(fd, "chargeId");
  const a = await prisma.appointment.findUnique({ where: { id }, select: { price: true, charges: true } });
  if (!a) return;
  const charges = appointmentCharges(a);
  const gone = charges.find((c) => c.id === chargeId);
  if (!gone) return;
  await prisma.appointment.update({
    where: { id },
    data: { charges: charges.filter((c) => c.id !== chargeId), price: Math.max(0, a.price - gone.amount) },
  });
  refresh();
}

export async function createManualAppointment(_prev, fd) {
  await requireAdmin();
  const date = str(fd, "date");
  const time = str(fd, "time");
  if (!isHhmm(time)) return { error: "Hora inválida" };
  const res = await createAppointment({
    serviceIds: fd.getAll("serviceIds").map(String),
    date,
    min: hhmmToMin(time),
    name: str(fd, "name"),
    phone: str(fd, "phone"),
    notes: str(fd, "notes"),
    admin: true,
    force: on(fd, "force"),
  });
  if (res.error) return { error: res.error, needsForce: !!res.needsForce, suggestions: res.suggestions || [], nonce: Date.now() };
  refresh();
  redirect(`/admin?fecha=${date}#cita-${res.appointment.id}`);
}

export async function editAppointment(_prev, fd) {
  await requireAdmin();
  const date = str(fd, "date");
  const time = str(fd, "time");
  if (!isHhmm(time)) return { error: "Hora inválida" };
  const res = await updateAppointment({
    id: int(fd, "id"),
    serviceIds: fd.getAll("serviceIds").map(String),
    date,
    min: hhmmToMin(time),
    name: str(fd, "name"),
    phone: str(fd, "phone"),
    notes: str(fd, "notes"),
    force: on(fd, "force"),
  });
  if (res.error) return { error: res.error, needsForce: !!res.needsForce, suggestions: res.suggestions || [], nonce: Date.now() };
  refresh();
  redirect(`/admin?fecha=${date}#cita-${res.appointment.id}`);
}

// ---------------------------------------------------------------------------
// Clientas
// ---------------------------------------------------------------------------
export async function saveClientProfile(fd) {
  await requireAdmin();
  const phone = str(fd, "phone");
  const m = str(fd, "bMonth");
  const d = str(fd, "bDay");
  const birthday = /^\d{2}$/.test(m) && /^\d{2}$/.test(d) ? `${m}-${d}` : "";
  await ensureProfile(phone, { notes: str(fd, "notes").slice(0, 1500), birthday });
  refresh();
}

export async function deleteClientData(fd) {
  await requireAdmin();
  if (str(fd, "confirmText").toUpperCase() !== "ELIMINAR") return;
  await anonymizeClient(str(fd, "phone"));
  refresh();
  redirect("/admin/clientas?eliminada=1");
}

export async function markInvited(fd) {
  await requireAdmin();
  await ensureProfile(str(fd, "phone"), { lastInvitedAt: new Date() });
  refresh();
}

export async function setWaitlistStatus(fd) {
  await requireAdmin();
  const status = str(fd, "status");
  const id = int(fd, "id");
  if (status === "BORRAR") await prisma.waitlistEntry.delete({ where: { id } }).catch(() => {});
  else if (["ESPERANDO", "CONTACTADA"].includes(status)) await prisma.waitlistEntry.update({ where: { id }, data: { status } });
  refresh();
}

// ---------------------------------------------------------------------------
// Servicios
// ---------------------------------------------------------------------------
export async function saveService(fd) {
  await requireAdmin();
  const id = int(fd, "id", 0);
  const hhmmOrEmpty = (k) => (isHhmm(str(fd, k)) ? str(fd, k) : "");
  const data = {
    name: str(fd, "name").slice(0, 80),
    description: str(fd, "description").slice(0, 200),
    // Duración en horas + minutos (o "durationMin" directo, por compatibilidad)
    durationMin: Math.min(12 * 60, Math.max(5, fd.has("durH") ? int(fd, "durH", 1) * 60 + int(fd, "durM", 0) : int(fd, "durationMin", 60))),
    price: Math.max(0, int(fd, "price", 0)),
    image: isUrl(str(fd, "image")) ? str(fd, "image").slice(0, 500) : "",
    active: on(fd, "active"),
    sortOrder: int(fd, "sortOrder", 0),
    isExtra: on(fd, "isExtra"),
    priceFrom: on(fd, "priceFrom"),
    rebookWeeks: Math.min(52, Math.max(0, int(fd, "rebookWeeks", 0))),
    startFrom: hhmmOrEmpty("startFrom"),
    startTo: hhmmOrEmpty("startTo"),
    maxPerDay: Math.min(50, Math.max(0, int(fd, "maxPerDay", 0))),
    onlineBooking: fd.has("hasOnlineField") ? on(fd, "onlineBooking") : true,
  };
  if (data.isExtra) data.durationMin = Math.min(12 * 60, Math.max(0, fd.has("durH") ? int(fd, "durH", 0) * 60 + int(fd, "durM", 0) : data.durationMin));
  if (!data.name) return;
  if (id) await prisma.service.update({ where: { id }, data });
  else await prisma.service.create({ data });
  refresh();
}

export async function deleteService(fd) {
  await requireAdmin();
  await prisma.service.delete({ where: { id: int(fd, "id") } });
  refresh();
}

// ---------------------------------------------------------------------------
// Página web
// ---------------------------------------------------------------------------
export async function saveLanding(_prev, fd) {
  await requireAdmin();
  const url = (k) => (isUrl(str(fd, k)) ? str(fd, k).slice(0, 500) : "");
  const data = {
    logoImage: url("logoImage"),
    heroLightText: str(fd, "heroTone") !== "dark",
    heroImage: url("heroImage"),
    heroTitle: str(fd, "heroTitle").slice(0, 80),
    welcome: str(fd, "welcome").slice(0, 200),
    tagline: str(fd, "tagline").slice(0, 60),
    ctaText: str(fd, "ctaText").slice(0, 40) || "Reservar mi cita",
    promoText: str(fd, "promoText").slice(0, 160),
    aboutTitle: str(fd, "aboutTitle").slice(0, 60),
    aboutText: str(fd, "aboutText").slice(0, 1200),
    aboutImage: url("aboutImage"),
    instagram: str(fd, "instagram").replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/\/$/, "").slice(0, 60),
    tiktok: str(fd, "tiktok").replace(/^@/, "").slice(0, 60),
    mapsUrl: url("mapsUrl"),
  };
  await prisma.setting.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  refresh();
  return { ok: true };
}

export async function addGalleryImage(fd) {
  await requireAdmin();
  const url = str(fd, "url");
  if (!url || !isUrl(url)) return;
  const last = await prisma.galleryImage.findFirst({ orderBy: { sortOrder: "desc" } });
  await prisma.galleryImage.create({ data: { url: url.slice(0, 500), caption: str(fd, "caption").slice(0, 80), sortOrder: (last?.sortOrder ?? 0) + 1 } });
  refresh();
}

export async function deleteGalleryImage(fd) {
  await requireAdmin();
  await prisma.galleryImage.delete({ where: { id: int(fd, "id") } }).catch(() => {});
  refresh();
}

export async function saveTestimonial(fd) {
  await requireAdmin();
  const id = int(fd, "id", 0);
  const data = {
    name: str(fd, "name").slice(0, 60),
    text: str(fd, "text").slice(0, 400),
    rating: Math.min(5, Math.max(1, int(fd, "rating", 5))),
    active: on(fd, "active"),
    sortOrder: int(fd, "sortOrder", 0),
  };
  if (!data.text) return; // el nombre es opcional (vacío = "Clienta de <salón>")
  if (id) await prisma.testimonial.update({ where: { id }, data });
  else await prisma.testimonial.create({ data });
  refresh();
}

export async function deleteTestimonial(fd) {
  await requireAdmin();
  await prisma.testimonial.delete({ where: { id: int(fd, "id") } }).catch(() => {});
  refresh();
}

export async function saveFaq(fd) {
  await requireAdmin();
  const id = int(fd, "id", 0);
  const data = {
    question: str(fd, "question").slice(0, 160),
    answer: str(fd, "answer").slice(0, 800),
    sortOrder: int(fd, "sortOrder", 0),
    active: on(fd, "active"),
  };
  if (!data.question || !data.answer) return;
  if (id) await prisma.faq.update({ where: { id }, data });
  else await prisma.faq.create({ data });
  refresh();
}

export async function deleteFaq(fd) {
  await requireAdmin();
  await prisma.faq.delete({ where: { id: int(fd, "id") } }).catch(() => {});
  refresh();
}

// Preguntas sugeridas para empezar (se pueden editar o borrar)
export async function seedFaqs() {
  await requireAdmin();
  if ((await prisma.faq.count()) > 0) return;
  const s = await prisma.setting.findUnique({ where: { id: 1 } });
  const rows = [
    ["¿Cuánto dura el esmaltado semipermanente?", "Entre 2 y 3 semanas, según el cuidado y el crecimiento de tus uñas."],
    ["¿Hacen retiro de uñas de otro salón?", "Sí. Escríbelo en las notas al reservar para apartar el tiempo necesario; puede tener un costo adicional."],
    ["¿Puedo reservar varios servicios en la misma cita?", "Sí. Al reservar puedes elegir hasta 5 servicios y la cita dura la suma de todos."],
    ["¿Cómo pago el abono?", s?.payInfo ? "Por transferencia a los datos que aparecen al reservar. Envía el comprobante por WhatsApp o súbelo desde el enlace de tu cita." : "Te enviamos los datos de pago por WhatsApp al confirmar tu cita."],
    ["¿Qué pasa si llego tarde?", `Tienes ${s?.lateToleranceMin ?? 10} minutos de tolerancia. Después, el servicio se ajusta al tiempo que queda para no retrasar a las demás clientas.`],
    ["¿Puedo cancelar o cambiar mi cita?", `Sí, desde el enlace de tu cita, con ${s?.cancelLimitHrs ?? 12} horas de anticipación y sin perder tu abono.`],
  ];
  await prisma.faq.createMany({ data: rows.map(([question, answer], i) => ({ question, answer, sortOrder: i + 1 })) });
  refresh();
}

// ---------------------------------------------------------------------------
// Horario
// ---------------------------------------------------------------------------
export async function saveWorkDays(fd) {
  await requireAdmin();
  for (let wd = 0; wd < 7; wd++) {
    let start = str(fd, `start_${wd}`);
    let end = str(fd, `end_${wd}`);
    if (!isHhmm(start)) start = "09:00";
    if (!isHhmm(end) || hhmmToMin(end) <= hhmmToMin(start)) end = "18:00";
    const data = { isOpen: on(fd, `open_${wd}`), start, end };
    await prisma.workDay.upsert({ where: { weekday: wd }, update: data, create: { weekday: wd, ...data } });
  }
  refresh();
}

export async function addBreak(fd) {
  await requireAdmin();
  const start = str(fd, "start");
  const end = str(fd, "end");
  if (!isHhmm(start) || !isHhmm(end) || hhmmToMin(end) <= hhmmToMin(start)) return;
  const w = str(fd, "weekday");
  await prisma.break.create({
    data: { weekday: w === "" ? null : int(fd, "weekday"), start, end, label: str(fd, "label").slice(0, 40) || "Descanso" },
  });
  refresh();
}

export async function deleteBreak(fd) {
  await requireAdmin();
  await prisma.break.delete({ where: { id: int(fd, "id") } });
  refresh();
}

export async function addClosure(_prev, fd) {
  await requireAdmin();
  const startDate = str(fd, "startDate");
  const endDate = str(fd, "endDate") || startDate;
  if (!isDateStr(startDate) || !isDateStr(endDate)) return { error: "Elige una fecha válida." };
  if (endDate < startDate) return { error: "La fecha “hasta” no puede ser antes de la fecha “desde”." };
  const st = str(fd, "startTime");
  const et = str(fd, "endTime");
  // Sin horas = día completo. Con horas: deben ir las dos y la final después de la inicial.
  if ((st && !et) || (!st && et)) return { error: "Escribe la hora de inicio y la de fin, o deja ambas vacías para bloquear el día completo." };
  if (st && et && (!isHhmm(st) || !isHhmm(et) || hhmmToMin(et) <= hhmmToMin(st))) {
    return { error: "La hora de fin debe ser después de la hora de inicio." };
  }
  const partial = !!(st && et);
  const startMin = partial ? hhmmToMin(st) : null;
  const endMin = partial ? hhmmToMin(et) : null;
  await prisma.closure.create({ data: { startDate, endDate, startMin, endMin, reason: str(fd, "reason").slice(0, 80) } });

  // Citas activas que quedan dentro del bloqueo: se avisan para reprogramarlas
  const appts = await prisma.appointment.findMany({
    where: { status: { in: ["PENDING", "CONFIRMED"] }, start: { lt: toDate(addDays(endDate, 1), 0) }, end: { gt: toDate(startDate, 0) } },
    orderBy: { start: "asc" },
    select: { id: true, start: true, end: true, clientName: true, phone: true, token: true },
  });
  const affected = appts
    .filter((a) => {
      if (!partial) return true;
      const p = localParts(a.start);
      const e = p.min + Math.round((a.end - a.start) / 60000);
      return p.min < endMin && e > startMin;
    })
    .map((a) => {
      const p = localParts(a.start);
      return { id: a.id, name: a.clientName, phone: a.phone, token: a.token, date: p.dateStr, min: p.min };
    });
  refresh();
  return { ok: true, affected };
}

export async function deleteClosure(fd) {
  await requireAdmin();
  await prisma.closure.delete({ where: { id: int(fd, "id") } });
  refresh();
}

export async function toggleHolidayOpen(fd) {
  await requireAdmin();
  const date = str(fd, "date");
  if (!isDateStr(date)) return;
  const ex = await prisma.holidayOverride.findUnique({ where: { date } });
  if (ex) await prisma.holidayOverride.delete({ where: { date } });
  else await prisma.holidayOverride.create({ data: { date } });
  refresh();
}

// ---------------------------------------------------------------------------
// Promociones: cupones, fidelidad, referidas, cumpleaños
// ---------------------------------------------------------------------------
export async function saveCoupon(_prev, fd) {
  await requireAdmin();
  const id = int(fd, "id", 0);
  const code = normalizeCode(str(fd, "code"));
  if (code.length < 3) return { error: "El código debe tener al menos 3 letras o números." };
  const percent = Math.min(100, Math.max(0, int(fd, "percent", 0)));
  const amount = Math.max(0, int(fd, "amount", 0));
  if (!percent && !amount) return { error: "Escribe un porcentaje o un valor de descuento." };
  const data = {
    code,
    percent,
    amount: percent ? 0 : amount,
    validFrom: isDateStr(str(fd, "validFrom")) ? str(fd, "validFrom") : "",
    validTo: isDateStr(str(fd, "validTo")) ? str(fd, "validTo") : "",
    maxUses: Math.max(0, int(fd, "maxUses", 0)),
    firstVisitOnly: on(fd, "firstVisitOnly"),
    active: on(fd, "active"),
  };
  try {
    if (id) await prisma.coupon.update({ where: { id }, data });
    else await prisma.coupon.create({ data });
  } catch {
    return { error: "Ya existe un cupón con ese código." };
  }
  refresh();
  return { ok: true };
}

export async function deleteCoupon(fd) {
  await requireAdmin();
  await prisma.coupon.delete({ where: { id: int(fd, "id") } }).catch(() => {});
  refresh();
}

export async function savePromoSettings(_prev, fd) {
  await requireAdmin();
  const googleReviewUrl = str(fd, "googleReviewUrl");
  if (googleReviewUrl && !/^https:\/\//i.test(googleReviewUrl)) return { error: "El enlace de Google debe empezar por https://" };
  await prisma.setting.update({
    where: { id: 1 },
    data: {
      loyaltyEvery: Math.min(50, Math.max(0, int(fd, "loyaltyEvery", 0))),
      loyaltyReward: str(fd, "loyaltyReward").slice(0, 120),
      referralReward: str(fd, "referralReward").slice(0, 160),
      birthdayMessage: str(fd, "birthdayMessage").slice(0, 400),
      googleReviewUrl: googleReviewUrl.slice(0, 500),
    },
  });
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Otros ingresos (productos, propinas)
// ---------------------------------------------------------------------------
export async function addIncome(fd) {
  await requireAdmin();
  const date = isDateStr(str(fd, "date")) ? str(fd, "date") : todayStr();
  const amount = Math.max(0, int(fd, "amount", 0));
  const concept = str(fd, "concept").slice(0, 120);
  const kind = ["producto", "propina", "otro"].includes(str(fd, "kind")) ? str(fd, "kind") : "otro";
  if (!amount || !concept) return;
  await prisma.income.create({ data: { date, amount, concept, kind } });
  refresh();
}

export async function deleteIncome(fd) {
  await requireAdmin();
  await prisma.income.delete({ where: { id: int(fd, "id") } }).catch(() => {});
  refresh();
}

// ---------------------------------------------------------------------------
// Ajustes
// ---------------------------------------------------------------------------
export async function saveSettings(_prev, fd) {
  await requireAdmin();
  const colors = ["primaryColor", "accentColor", "bgColor", "inkColor"];
  for (const c of colors) if (!isHex(str(fd, c))) return { error: "Color inválido" };
  const data = {
    salonName: str(fd, "salonName").slice(0, 60) || "Mi salón",
    address: str(fd, "address").slice(0, 160),
    whatsapp: normalizePhone(str(fd, "whatsapp")).slice(0, 15), // 3001234567 → 573001234567
    payInfo: str(fd, "payInfo").slice(0, 500),
    payQrImage: isUrl(str(fd, "payQrImage")) ? str(fd, "payQrImage").slice(0, 500) : "",
    primaryColor: str(fd, "primaryColor"),
    accentColor: str(fd, "accentColor"),
    bgColor: str(fd, "bgColor"),
    inkColor: str(fd, "inkColor"),
    minNoticeHours: Math.max(0, int(fd, "minNoticeHours", 2)),
    maxAdvanceDays: Math.min(365, Math.max(1, int(fd, "maxAdvanceDays", 45))),
    slotStepMin: [15, 30, 60].includes(int(fd, "slotStepMin")) ? int(fd, "slotStepMin") : 30,
    cancelLimitHrs: Math.max(0, int(fd, "cancelLimitHrs", 12)),
    closeOnHolidays: on(fd, "closeOnHolidays"),
    bufferMin: Math.min(60, Math.max(0, int(fd, "bufferMin", 0))),
    maxPendingPerPhone: Math.min(10, Math.max(0, int(fd, "maxPendingPerPhone", 2))),
    autoExpirePending: on(fd, "autoExpirePending"),
    maxReschedules: Math.min(10, Math.max(0, int(fd, "maxReschedules", 1))),
    noShowBlockCount: Math.min(10, Math.max(0, int(fd, "noShowBlockCount", 2))),
    legalName: str(fd, "legalName").slice(0, 120),
    legalId: str(fd, "legalId").slice(0, 60),
    legalEmail: str(fd, "legalEmail").slice(0, 120),
    depositAmount: Math.max(0, int(fd, "depositAmount", 0)),
    proofHours: Math.max(1, int(fd, "proofHours", 6)),
    lateToleranceMin: Math.max(0, int(fd, "lateToleranceMin", 10)),
    noShowMin: Math.max(1, int(fd, "noShowMin", 20)),
    warrantyDays: Math.max(1, int(fd, "warrantyDays", 5)),
  };
  if (data.legalEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.legalEmail)) return { error: "El correo no es válido." };
  if (data.noShowMin <= data.lateToleranceMin) return { error: "El retraso de inasistencia debe ser mayor que la tolerancia." };
  await prisma.setting.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  refresh();
  return { ok: true };
}

export async function clearErrors() {
  await requireAdmin();
  await prisma.errorLog.deleteMany({});
  refresh();
}
