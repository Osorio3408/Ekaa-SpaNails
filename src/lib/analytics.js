// Cálculos del panel de análisis. Todo en hora de Colombia (UTC-5).
import { prisma } from "./db";
import { loadContext, workMinutes } from "./availability";
import { appointmentItems, chargesTotal } from "./booking";
import { addDays, localParts, toDate, todayStr } from "./time";

export const PERIODS = {
  mes: "Este mes",
  "mes-pasado": "Mes pasado",
  "30d": "Últimos 30 días",
  "90d": "Últimos 90 días",
  ano: "Este año",
};

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const daysBetween = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000);

// Rango [from, to] (fechas locales, inclusivas) y el periodo anterior de igual duración
export function periodRange(key) {
  const today = todayStr();
  const [y, m] = today.split("-").map(Number);
  const pad = (n) => String(n).padStart(2, "0");
  let from;
  let to = today;
  if (key === "mes-pasado") {
    const py = m === 1 ? y - 1 : y;
    const pm = m === 1 ? 12 : m - 1;
    from = `${py}-${pad(pm)}-01`;
    to = addDays(`${y}-${pad(m)}-01`, -1);
  } else if (key === "30d") from = addDays(today, -29);
  else if (key === "90d") from = addDays(today, -89);
  else if (key === "ano") from = `${y}-01-01`;
  else from = `${y}-${pad(m)}-01`; // mes
  const len = daysBetween(from, to) + 1;
  return { from, to, len, prevFrom: addDays(from, -len), prevTo: addDays(from, -1) };
}

const pct = (a, b) => (b > 0 ? a / b : null);
const change = (cur, prev) => (prev > 0 ? (cur - prev) / prev : cur > 0 ? null : 0);

function summarize(appts) {
  const done = appts.filter((a) => a.status === "DONE");
  const noShow = appts.filter((a) => a.status === "NOSHOW").length;
  const cancelled = appts.filter((a) => a.status === "CANCELLED").length;
  const revenue = done.reduce((t, a) => t + a.price, 0);
  return {
    total: appts.length,
    done: done.length,
    revenue,
    avgTicket: done.length ? Math.round(revenue / done.length) : 0,
    noShow,
    cancelled,
    noShowRate: pct(noShow, done.length + noShow),
    cancelRate: pct(cancelled, appts.length),
  };
}

export async function computeStats(key) {
  const r = periodRange(key);
  const today = todayStr();
  const range = (f, t) => ({ gte: toDate(f, 0), lt: toDate(addDays(t, 1), 0) });

  const [appts, prevAppts, firstByPhone, reviews, upcoming, services, incomes, prevIncomes] = await Promise.all([
    prisma.appointment.findMany({ where: { start: range(r.from, r.to) }, orderBy: { start: "asc" } }),
    prisma.appointment.findMany({ where: { start: range(r.prevFrom, r.prevTo) } }),
    prisma.appointment.groupBy({ by: ["phone"], where: { status: { not: "CANCELLED" } }, _min: { start: true } }),
    prisma.testimonial.findMany({ where: { source: "cliente", createdAt: range(r.from, r.to) }, select: { rating: true } }),
    prisma.appointment.findMany({
      where: { status: { in: ["PENDING", "CONFIRMED"] }, start: { gte: new Date(), lt: toDate(addDays(today, 8), 0) } },
      select: { price: true, status: true },
    }),
    prisma.service.findMany({ select: { id: true, name: true } }),
    prisma.income.findMany({ where: { date: { gte: r.from, lte: r.to } }, orderBy: [{ date: "desc" }, { id: "desc" }] }),
    prisma.income.findMany({ where: { date: { gte: r.prevFrom, lte: r.prevTo } }, select: { amount: true } }),
  ]);

  const cur = summarize(appts);
  const prev = summarize(prevAppts);
  // Ingresos totales = citas realizadas + otros ingresos (productos, propinas)
  const otherIncome = incomes.reduce((t, i) => t + i.amount, 0);
  const prevOther = prevIncomes.reduce((t, i) => t + i.amount, 0);
  cur.totalIncome = cur.revenue + otherIncome;
  prev.totalIncome = prev.revenue + prevOther;
  // Abonos: recibidos y perdidos por inasistencia (Términos, numeral 8)
  const deposits = {
    received: appts.filter((a) => a.depositReceived).reduce((t, a) => t + a.depositAmount, 0),
    lost: appts.filter((a) => a.depositReceived && a.status === "NOSHOW").reduce((t, a) => t + a.depositAmount, 0),
    count: appts.filter((a) => a.depositReceived).length,
  };
  const discounts = appts.filter((a) => a.status !== "CANCELLED").reduce((t, a) => t + (a.discount || 0), 0);
  // Cobros adicionales de las citas realizadas (ya incluidos en los ingresos)
  const extraCharges = appts.filter((a) => a.status === "DONE").reduce((t, a) => t + Math.max(0, chargesTotal(a)), 0);

  // ---- Ocupación: minutos agendados / minutos en que se atiende (hasta hoy) ----
  const occTo = r.to < today ? r.to : today;
  let workMin = 0;
  if (r.from <= occTo) {
    const ctx = await loadContext(r.from, occTo);
    for (let d = r.from; d <= occTo; d = addDays(d, 1)) workMin += workMinutes(ctx, d);
  }
  const occEnd = toDate(addDays(occTo, 1), 0);
  const bookedMin = appts
    .filter((a) => a.status !== "CANCELLED" && a.start < occEnd)
    .reduce((t, a) => t + Math.round((a.end - a.start) / 60000), 0);
  const occupancy = workMin ? Math.min(1, bookedMin / workMin) : null;

  // ---- Ingresos en el tiempo (por día, semana o mes según el largo del periodo) ----
  const bucketBy = r.len <= 31 ? "dia" : r.len <= 120 ? "semana" : "mes";
  const bucketKey = (dateStr) => {
    if (bucketBy === "dia") return dateStr;
    if (bucketBy === "mes") return dateStr.slice(0, 7);
    const wd = (new Date(dateStr + "T12:00:00Z").getUTCDay() + 6) % 7; // lunes = 0
    return addDays(dateStr, -wd);
  };
  const buckets = new Map();
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) {
    const k = bucketKey(d);
    if (!buckets.has(k)) buckets.set(k, { key: k, revenue: 0, count: 0 });
  }
  for (const a of appts) {
    if (a.status !== "DONE") continue;
    const b = buckets.get(bucketKey(localParts(a.start).dateStr));
    if (b) {
      b.revenue += a.price;
      b.count++;
    }
  }
  const label = (k) => {
    if (bucketBy === "mes") return MONTHS[Number(k.slice(5, 7)) - 1];
    const [, mm, dd] = k.split("-").map(Number);
    return `${dd} ${MONTHS[mm - 1]}`;
  };
  const timeline = [...buckets.values()].map((b) => ({ ...b, label: label(b.key) }));

  // ---- Días de la semana y horas con más citas (no canceladas) ----
  const active = appts.filter((a) => a.status !== "CANCELLED");
  const weekdays = Array.from({ length: 7 }, (_, i) => ({ wd: i, count: 0 })); // 0 = domingo
  const hours = new Map();
  for (const a of active) {
    const p = localParts(a.start);
    weekdays[p.weekday].count++;
    const h = Math.floor(p.min / 60);
    hours.set(h, (hours.get(h) || 0) + 1);
  }
  const hourList = [...hours.entries()].sort((a, b) => a[0] - b[0]).map(([h, count]) => ({ h, count }));

  // ---- Servicios: veces pedidos e ingresos (de las citas realizadas) ----
  const svc = new Map();
  for (const a of appts) {
    if (a.status === "CANCELLED") continue;
    for (const it of appointmentItems(a)) {
      const k = it.id ?? it.name;
      const name = services.find((s) => s.id === it.id)?.name || it.name;
      const row = svc.get(k) || { name, count: 0, revenue: 0 };
      row.count++;
      if (a.status === "DONE") row.revenue += it.price || 0;
      svc.set(k, row);
    }
  }
  const topServices = [...svc.values()].sort((a, b) => b.count - a.count || b.revenue - a.revenue).slice(0, 6);
  const combos = active.filter((a) => appointmentItems(a).length > 1).length;

  // ---- Clientas: nuevas vs. que regresan, y las que más visitan ----
  const firstSeen = new Map(firstByPhone.map((x) => [x.phone, x._min.start]));
  const fromDate = toDate(r.from, 0);
  const phones = new Set(active.map((a) => a.phone));
  let newClients = 0;
  for (const ph of phones) if (firstSeen.get(ph) >= fromDate) newClients++;
  const byClient = new Map();
  for (const a of appts) {
    const c = byClient.get(a.phone) || { name: a.clientName, visits: 0, spent: 0, noShow: 0 };
    if (a.status === "DONE") {
      c.visits++;
      c.spent += a.price;
    }
    if (a.status === "NOSHOW") c.noShow++;
    byClient.set(a.phone, c);
  }
  const topClients = [...byClient.values()].filter((c) => c.visits > 0).sort((a, b) => b.spent - a.spent).slice(0, 5);
  const riskClients = [...byClient.values()].filter((c) => c.noShow > 0).length;

  // ---- Reseñas y canales ----
  const avgRating = reviews.length ? reviews.reduce((t, x) => t + x.rating, 0) / reviews.length : null;
  const online = active.filter((a) => a.termsAcceptedAt).length;

  // ---- Próximos 7 días ----
  const next7 = {
    count: upcoming.length,
    value: upcoming.reduce((t, a) => t + a.price, 0),
    pending: upcoming.filter((a) => a.status === "PENDING").length,
  };

  // ---- Recomendaciones automáticas ----
  const tips = [];
  const WD = ["domingos", "lunes", "martes", "miércoles", "jueves", "viernes", "sábados"];
  const openWeekdays = weekdays.filter((w) => w.count > 0);
  if (openWeekdays.length >= 2) {
    const best = [...openWeekdays].sort((a, b) => b.count - a.count)[0];
    const worst = [...openWeekdays].sort((a, b) => a.count - b.count)[0];
    if (best.count > worst.count) {
      tips.push(`Tus días más fuertes son los ${WD[best.wd]}. Los ${WD[worst.wd]} son los más flojos: una promoción ese día puede llenar la agenda.`);
    }
  }
  if (cur.noShowRate != null && cur.noShowRate >= 0.1) {
    tips.push(`El ${Math.round(cur.noShowRate * 100)} % de las citas terminó en inasistencia. Pedir siempre el abono y enviar el recordatorio el día anterior ayuda a bajarlo.`);
  }
  if (occupancy != null && occupancy < 0.5 && workMin > 0) {
    tips.push(`La agenda estuvo ocupada al ${Math.round(occupancy * 100)} %. Hay espacio para más citas: comparte el enlace de reserva en tus redes.`);
  } else if (occupancy != null && occupancy >= 0.85) {
    tips.push(`La agenda estuvo ocupada al ${Math.round(occupancy * 100)} %. Podrías abrir más horas o ajustar precios en los servicios más pedidos.`);
  }
  if (topServices[0]) tips.push(`El servicio más pedido es "${topServices[0].name}" (${topServices[0].count} veces).`);
  if (next7.pending > 0) tips.push(`Tienes ${next7.pending} cita(s) de los próximos 7 días sin confirmar. Revisa si ya llegó el comprobante del abono.`);
  if (riskClients > 0) tips.push(`${riskClients} clienta(s) faltaron sin avisar en este periodo. Las encuentras resaltadas en Ajustes → Clientas.`);
  if (cur.done > 0 && reviews.length === 0) tips.push("Aún no recibes reseñas en este periodo. Envía el enlace de reseña desde la Agenda al terminar cada cita.");

  return {
    range: r,
    bucketBy,
    cur,
    prev,
    changes: {
      revenue: change(cur.revenue, prev.revenue),
      totalIncome: change(cur.totalIncome, prev.totalIncome),
      done: change(cur.done, prev.done),
      avgTicket: change(cur.avgTicket, prev.avgTicket),
    },
    incomes,
    otherIncome,
    deposits,
    discounts,
    extraCharges,
    occupancy,
    bookedMin,
    workMin,
    timeline,
    weekdays,
    hourList,
    topServices,
    combos,
    clients: { total: phones.size, newClients, returning: phones.size - newClients },
    topClients,
    reviews: { count: reviews.length, avg: avgRating },
    channels: { online, manual: active.length - online },
    next7,
    tips,
  };
}
