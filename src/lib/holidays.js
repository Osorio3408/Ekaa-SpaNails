// Festivos de Colombia (Ley Emiliani) calculados automáticamente.
function ymd(d) {
  return d.toISOString().slice(0, 10);
}
function utc(y, m, d) {
  return new Date(Date.UTC(y, m - 1, d));
}
function addD(d, n) {
  return new Date(d.getTime() + n * 86400000);
}
function nextMonday(d) {
  const wd = d.getUTCDay();
  return wd === 1 ? d : addD(d, (8 - wd) % 7);
}
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return utc(y, month, day);
}

const cache = {};
export function holidaysOfYear(y) {
  if (cache[y]) return cache[y];
  const list = [];
  const fixed = (m, d, name) => list.push([ymd(utc(y, m, d)), name]);
  const moved = (m, d, name) => list.push([ymd(nextMonday(utc(y, m, d))), name]);
  fixed(1, 1, "Año Nuevo");
  moved(1, 6, "Reyes Magos");
  moved(3, 19, "San José");
  const e = easter(y);
  list.push([ymd(addD(e, -3)), "Jueves Santo"]);
  list.push([ymd(addD(e, -2)), "Viernes Santo"]);
  fixed(5, 1, "Día del Trabajo");
  list.push([ymd(addD(e, 43)), "Ascensión del Señor"]);
  list.push([ymd(addD(e, 64)), "Corpus Christi"]);
  list.push([ymd(addD(e, 71)), "Sagrado Corazón"]);
  moved(6, 29, "San Pedro y San Pablo");
  fixed(7, 20, "Independencia de Colombia");
  fixed(8, 7, "Batalla de Boyacá");
  moved(8, 15, "Asunción de la Virgen");
  moved(10, 12, "Día de la Raza");
  moved(11, 1, "Todos los Santos");
  moved(11, 11, "Independencia de Cartagena");
  fixed(12, 8, "Inmaculada Concepción");
  fixed(12, 25, "Navidad");
  list.sort((a, b) => a[0].localeCompare(b[0]));
  cache[y] = list.map(([date, name]) => ({ date, name }));
  return cache[y];
}

export function holidayMap(fromYear, toYear) {
  const map = {};
  for (let y = fromYear; y <= toYear; y++) for (const h of holidaysOfYear(y)) map[h.date] = h.name;
  return map;
}
