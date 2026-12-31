// Pruebas de la lógica de la agenda (sin base de datos): npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { HARD_CONFLICTS, conflictAt, slotsForDate, slotsForSelection, withoutAppointment, workMinutes, dayStatus } from "../src/lib/availability.js";
import { holidayMap } from "../src/lib/holidays.js";
import { isDateStr, toDate, weekdayOf } from "../src/lib/time.js";

const MON = "2027-03-01"; // lunes
const HOLIDAY = "2027-07-20"; // martes, Día de la Independencia
const H = (h, m = 0) => h * 60 + m;

function ctx({ appts = [], breaks = [], closures = [], buffer = 0, openHolidays = [], closeOnHolidays = true } = {}) {
  return {
    settings: { minNoticeHours: 0, slotStepMin: 30, closeOnHolidays },
    workDays: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, isOpen: true, start: "09:00", end: "18:00" })),
    breaks,
    closures,
    openHolidays: new Set(openHolidays),
    holidays: holidayMap(2027, 2027),
    appts,
    buffer,
  };
}
const appt = (id, date, from, to, serviceId = 1) => ({ id, start: toDate(date, from), end: toDate(date, to), items: [{ id: serviceId }], serviceId });

test("solo se aceptan fechas reales", () => {
  assert.equal(isDateStr("2027-03-01"), true);
  assert.equal(isDateStr("2028-02-29"), true); // bisiesto
  assert.equal(isDateStr("2027-02-29"), false);
  assert.equal(isDateStr("2025-02-31"), false);
  assert.equal(isDateStr("2027-13-01"), false);
  assert.equal(isDateStr("2027-3-1"), false);
  assert.equal(isDateStr(null), false);
});

test("las fechas de prueba son las esperadas", () => {
  assert.equal(weekdayOf(MON), 1);
  assert.ok(holidayMap(2027, 2027)[HOLIDAY], "20 de julio debe ser festivo");
});

test("bloqueo 12–14 + cita 11–12: un servicio de 2 h 30 min no se cruza con nada", () => {
  const c = ctx({ appts: [appt(1, MON, H(11), H(12))], closures: [{ startDate: MON, endDate: MON, startMin: H(12), endMin: H(14) }] });
  assert.deepEqual(slotsForDate(c, MON, 150, { ignoreNotice: true }), [H(14), H(14, 30), H(15), H(15, 30)]);
  assert.equal(conflictAt(c, MON, H(9), 150).kind, "appointment");
  assert.equal(conflictAt(c, MON, H(13), 60).kind, "block");
  assert.equal(conflictAt(c, MON, H(14), 150), null);
});

test("caso real: cita 9–10, bloqueo 11–13 y cita a la 1 p. m.: a las 10 solo cabe 1 hora", () => {
  const c = ctx({
    appts: [appt(1, MON, H(9), H(10)), appt(2, MON, H(13), H(14))],
    closures: [{ startDate: MON, endDate: MON, startMin: H(11), endMin: H(13), reason: "Bloqueo" }],
  });
  assert.equal(conflictAt(c, MON, H(10), 60), null); // un servicio de 1 h: 10–11, cabe
  for (const dur of [75, 90, 135, 150]) {
    const r = conflictAt(c, MON, H(10), dur); // dos o más servicios: pasan de las 11
    assert.ok(r && HARD_CONFLICTS.includes(r.kind), `${dur} min a las 10 debe chocar`);
    assert.equal(r.kind, "block");
    assert.ok(!slotsForDate(c, MON, dur, { ignoreNotice: true }).includes(H(10)));
  }
  // Con 2 h 15 min solo hay horas desde las 2 p. m.
  assert.deepEqual(slotsForDate(c, MON, 135, { ignoreNotice: true }), [H(14), H(14, 30), H(15), H(15, 30)]);
});

test("el descanso de almuerzo no se puede ocupar con varios servicios", () => {
  const c = ctx({ breaks: [{ weekday: null, start: "12:30", end: "13:30", label: "Almuerzo" }] });
  assert.equal(conflictAt(c, MON, H(10), 135), null); // 10:00–12:15, termina antes del almuerzo
  assert.equal(conflictAt(c, MON, H(10), 165).kind, "break"); // 10:00–12:45, lo invade
  assert.equal(conflictAt(c, MON, H(11), 120).kind, "break");
  assert.ok(HARD_CONFLICTS.includes("break") && HARD_CONFLICTS.includes("block") && HARD_CONFLICTS.includes("appointment"));
});

test("un bloqueo de día completo cuenta como bloqueo (no se puede forzar)", () => {
  const c = ctx({ closures: [{ startDate: MON, endDate: MON, startMin: null, endMin: null, reason: "Vacaciones" }] });
  assert.equal(conflictAt(c, MON, H(10), 60).kind, "block");
  assert.equal(conflictAt(ctx(), "2027-03-07", H(10), 60).kind, "closed"); // domingo libre: sí se puede confirmar
});

test("los descansos se respetan", () => {
  const c = ctx({ breaks: [{ weekday: null, start: "13:00", end: "14:00", label: "Almuerzo" }] });
  assert.equal(conflictAt(c, MON, H(12, 30), 60).kind, "break");
  assert.ok(!slotsForDate(c, MON, 60, { ignoreNotice: true }).includes(H(12, 30)));
  assert.ok(slotsForDate(c, MON, 60, { ignoreNotice: true }).includes(H(14)));
  // descanso de otro día no aplica
  const other = ctx({ breaks: [{ weekday: 3, start: "13:00", end: "14:00", label: "x" }] });
  assert.equal(conflictAt(other, MON, H(12, 30), 60), null);
});

test("tiempo de limpieza entre citas", () => {
  const c = ctx({ appts: [appt(1, MON, H(10), H(11))], buffer: 15 });
  assert.equal(conflictAt(c, MON, H(11), 60).kind, "appointment");
  assert.equal(conflictAt(c, MON, H(11, 15), 60), null);
  assert.equal(conflictAt(c, MON, H(9), 45), null); // termina 9:45, justo cuando empieza la limpieza
  assert.equal(conflictAt(c, MON, H(9), 60).kind, "appointment"); // 9:00–10:00 invade la limpieza previa
  const slots = slotsForDate(c, MON, 60, { ignoreNotice: true });
  assert.ok(!slots.includes(H(11)));
  assert.ok(slots.includes(H(11, 30)));
});

test("la cita debe caber completa en el horario", () => {
  const c = ctx();
  assert.equal(conflictAt(c, MON, H(17, 30), 60).kind, "hours");
  assert.equal(conflictAt(c, MON, H(8, 30), 60).kind, "hours");
  assert.equal(conflictAt(c, MON, H(17), 60), null);
  assert.equal(Math.max(...slotsForDate(c, MON, 60, { ignoreNotice: true })), H(17));
});

test("festivos cerrados salvo que se abran", () => {
  assert.equal(dayStatus(ctx(), HOLIDAY).open, false);
  assert.equal(conflictAt(ctx(), HOLIDAY, H(10), 60).kind, "closed");
  assert.equal(dayStatus(ctx({ openHolidays: [HOLIDAY] }), HOLIDAY).open, true);
  assert.equal(dayStatus(ctx({ closeOnHolidays: false }), HOLIDAY).open, true);
});

test("bloqueo de día completo y días cerrados", () => {
  const c = ctx({ closures: [{ startDate: MON, endDate: MON, startMin: null, endMin: null, reason: "Vacaciones" }] });
  assert.equal(dayStatus(c, MON).open, false);
  assert.equal(dayStatus(c, MON).kind, "block");
  assert.deepEqual(slotsForDate(c, MON, 60, { ignoreNotice: true }), []);
  assert.equal(dayStatus(ctx(), "2027-03-07").open, false); // domingo
});

test("reglas por servicio: hora de inicio y máximo por día", () => {
  const late = { id: 2, startTo: "10:00" };
  const c = ctx();
  const slots = slotsForSelection(c, MON, { services: [late], durationMin: 60 }, { ignoreNotice: true });
  assert.deepEqual(slots, [H(9), H(9, 30), H(10)]);
  assert.equal(conflictAt(c, MON, H(11), 60, [late]).kind, "rule");

  const once = { id: 5, maxPerDay: 1 };
  const full = ctx({ appts: [appt(9, MON, H(9), H(10), 5)] });
  assert.deepEqual(slotsForSelection(full, MON, { services: [once], durationMin: 60 }, { ignoreNotice: true }), []);
  assert.equal(conflictAt(full, MON, H(14), 60, [once]).kind, "rule");
});

test("al reprogramar, la cita no choca consigo misma", () => {
  const c = ctx({ appts: [appt(7, MON, H(10), H(11))] });
  assert.equal(conflictAt(c, MON, H(10), 60).kind, "appointment");
  assert.equal(conflictAt(withoutAppointment(c, 7), MON, H(10), 60), null);
});

test("minutos de trabajo descuentan descansos y bloqueos sin contar dos veces", () => {
  const c = ctx({
    breaks: [{ weekday: null, start: "13:00", end: "14:00", label: "Almuerzo" }],
    closures: [{ startDate: MON, endDate: MON, startMin: H(12), endMin: H(14) }],
  });
  assert.equal(workMinutes(c, MON), 9 * 60 - 120);
  assert.equal(workMinutes(c, HOLIDAY), 0);
});
