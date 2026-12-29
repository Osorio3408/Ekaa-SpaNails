// Colombia es UTC-5 todo el año (sin horario de verano).
export const TZ_OFFSET_MIN = 300;

export function toDate(dateStr, min = 0) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 0, min + TZ_OFFSET_MIN));
}

export function localParts(date) {
  const l = new Date(date.getTime() - TZ_OFFSET_MIN * 60000);
  return {
    dateStr: l.toISOString().slice(0, 10),
    min: l.getUTCHours() * 60 + l.getUTCMinutes(),
    weekday: l.getUTCDay(),
  };
}

export const todayStr = () => localParts(new Date()).dateStr;

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export const weekdayOf = (dateStr) => new Date(dateStr + "T12:00:00Z").getUTCDay();

// Fecha real "AAAA-MM-DD" (rechaza fechas imposibles como 2025-02-31, que JS convertiría en otro día)
export const isDateStr = (s) => {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T12:00:00Z");
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
};

export function hhmmToMin(s) {
  const [h, m] = String(s).split(":").map(Number);
  return h * 60 + (m || 0);
}

export function minToHhmm(min) {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

export function formatTime(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const suffix = h >= 12 ? "p. m." : "a. m.";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatDateLong(dateStr) {
  const s = new Date(dateStr + "T12:00:00Z").toLocaleDateString("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatDateShort(dateStr) {
  return new Date(dateStr + "T12:00:00Z").toLocaleDateString("es-CO", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export const formatMoney = (n) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n || 0);

export function formatDuration(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
