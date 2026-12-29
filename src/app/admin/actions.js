"use server";

import { timingSafeEqual } from "crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { createSession, destroySession, requireAdmin } from "@/lib/auth";
import { createAppointment } from "@/lib/booking";
import { hhmmToMin, isDateStr } from "@/lib/time";

const refresh = () => revalidatePath("/", "layout");
const str = (fd, k) => String(fd.get(k) ?? "").trim();
const int = (fd, k, d = 0) => {
  const n = parseInt(fd.get(k), 10);
  return Number.isFinite(n) ? n : d;
};
const isHex = (s) => /^#[0-9a-f]{6}$/i.test(s);
const isHhmm = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

export async function login(_prev, fd) {
  const given = Buffer.from(str(fd, "password"));
  const real = Buffer.from(process.env.ADMIN_PASSWORD || "");
  const ok = real.length > 0 && given.length === real.length && timingSafeEqual(given, real);
  if (!ok) return { error: "Clave incorrecta" };
  await createSession();
  redirect("/admin");
}

export async function logout() {
  destroySession();
  redirect("/admin/login");
}

export async function setStatus(fd) {
  await requireAdmin();
  const status = str(fd, "status");
  if (!["PENDING", "CONFIRMED", "CANCELLED", "NOSHOW", "DONE"].includes(status)) return;
  await prisma.appointment.update({ where: { id: int(fd, "id") }, data: { status } });
  refresh();
}

export async function markReminderSent(fd) {
  await requireAdmin();
  await prisma.appointment.update({ where: { id: int(fd, "id") }, data: { reminderSent: true } });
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
    force: fd.get("force") === "on",
  });
  if (res.error) return { error: res.error, needsForce: !!res.needsForce };
  refresh();
  redirect(`/admin?fecha=${date}`);
}

export async function saveService(fd) {
  await requireAdmin();
  const id = int(fd, "id", 0);
  const data = {
    name: str(fd, "name").slice(0, 80),
    description: str(fd, "description").slice(0, 200),
    // Duración en horas + minutos (o "durationMin" directo, por compatibilidad)
    durationMin: Math.min(
      12 * 60,
      Math.max(5, fd.has("durH") ? int(fd, "durH", 1) * 60 + int(fd, "durM", 0) : int(fd, "durationMin", 60))
    ),
    price: Math.max(0, int(fd, "price", 0)),
    image: /^(https?:\/\/|\/(?!\/))/i.test(str(fd, "image")) ? str(fd, "image").slice(0, 500) : "",
    active: fd.get("active") === "on",
    sortOrder: int(fd, "sortOrder", 0),
  };
  if (!data.name) return;
  if (id) await prisma.service.update({ where: { id }, data });
  else await prisma.service.create({ data });
  refresh();
}

export async function saveLanding(_prev, fd) {
  await requireAdmin();
  const url = (k) => {
    const v = str(fd, k);
    return v === "" || /^(https?:\/\/|\/(?!\/))/i.test(v) ? v.slice(0, 500) : "";
  };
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
  if (!/^(https?:\/\/|\/(?!\/))/i.test(url)) return;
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
    active: fd.get("active") === "on",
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

export async function deleteService(fd) {
  await requireAdmin();
  await prisma.service.delete({ where: { id: int(fd, "id") } });
  refresh();
}

export async function saveWorkDays(fd) {
  await requireAdmin();
  for (let wd = 0; wd < 7; wd++) {
    let start = str(fd, `start_${wd}`);
    let end = str(fd, `end_${wd}`);
    if (!isHhmm(start)) start = "09:00";
    if (!isHhmm(end) || hhmmToMin(end) <= hhmmToMin(start)) end = "18:00";
    const data = { isOpen: fd.get(`open_${wd}`) === "on", start, end };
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

export async function addClosure(fd) {
  await requireAdmin();
  const startDate = str(fd, "startDate");
  let endDate = str(fd, "endDate") || startDate;
  if (!isDateStr(startDate) || !isDateStr(endDate)) return;
  if (endDate < startDate) endDate = startDate;
  const st = str(fd, "startTime");
  const et = str(fd, "endTime");
  const partial = isHhmm(st) && isHhmm(et) && hhmmToMin(et) > hhmmToMin(st);
  await prisma.closure.create({
    data: {
      startDate,
      endDate,
      startMin: partial ? hhmmToMin(st) : null,
      endMin: partial ? hhmmToMin(et) : null,
      reason: str(fd, "reason").slice(0, 80),
    },
  });
  refresh();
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

export async function saveSettings(_prev, fd) {
  await requireAdmin();
  const colors = ["primaryColor", "accentColor", "bgColor", "inkColor"];
  for (const c of colors) if (!isHex(str(fd, c))) return { error: "Color inválido" };
  const data = {
    salonName: str(fd, "salonName").slice(0, 60) || "Mi salón",
    address: str(fd, "address").slice(0, 160),
    whatsapp: str(fd, "whatsapp").replace(/\D/g, "").slice(0, 15),
    payInfo: str(fd, "payInfo").slice(0, 500),
    primaryColor: str(fd, "primaryColor"),
    accentColor: str(fd, "accentColor"),
    bgColor: str(fd, "bgColor"),
    inkColor: str(fd, "inkColor"),
    minNoticeHours: Math.max(0, int(fd, "minNoticeHours", 2)),
    maxAdvanceDays: Math.min(365, Math.max(1, int(fd, "maxAdvanceDays", 45))),
    slotStepMin: [15, 30, 60].includes(int(fd, "slotStepMin")) ? int(fd, "slotStepMin") : 30,
    cancelLimitHrs: Math.max(0, int(fd, "cancelLimitHrs", 12)),
    closeOnHolidays: fd.get("closeOnHolidays") === "on",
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
