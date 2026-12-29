"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Rows3 } from "lucide-react";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const STORAGE_KEY = "ekaa-vista-dias";

const d12 = (s) => new Date(s + "T12:00:00Z");
const pad = (n) => String(n).padStart(2, "0");

// Selector de día con dos vistas que la clienta puede alternar:
// - "Días": tira horizontal con solo los días disponibles (rápida con el pulgar).
// - "Calendario": mes completo, para planear con más tiempo.
// La preferencia se recuerda en el celular de la clienta.
export default function DayPicker({ dayKeys, date, onSelect }) {
  const [mode, setMode] = useState("dias");
  const available = useMemo(() => new Set(dayKeys), [dayKeys]);

  useEffect(() => {
    const saved = typeof window !== "undefined" && window.localStorage.getItem(STORAGE_KEY);
    if (saved === "calendario" || saved === "dias") setMode(saved);
  }, []);

  function changeMode(m) {
    setMode(m);
    try {
      window.localStorage.setItem(STORAGE_KEY, m);
    } catch {}
  }

  return (
    <div className="mt-5">
      <div className="grid grid-cols-2 rounded-2xl bg-primary/10 p-1 text-sm font-semibold" role="tablist" aria-label="Vista de días">
        {[
          ["dias", "Días", Rows3],
          ["calendario", "Calendario", CalendarDays],
        ].map(([m, label, Icon]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => changeMode(m)}
            className={`flex h-10 items-center justify-center gap-2 rounded-xl transition ${mode === m ? "bg-white text-primary shadow" : "text-ink/60"}`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {mode === "dias" ? (
        <Strip dayKeys={dayKeys} date={date} onSelect={onSelect} />
      ) : (
        <MonthCalendar dayKeys={dayKeys} available={available} date={date} onSelect={onSelect} />
      )}
    </div>
  );
}

function Strip({ dayKeys, date, onSelect }) {
  const selectedRef = useRef(null);
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [date]);

  return (
    <div className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-2">
      {dayKeys.map((d) => {
        const dt = d12(d);
        const active = d === date;
        return (
          <button
            key={d}
            ref={active ? selectedRef : null}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(d)}
            className={`flex min-w-[64px] flex-col items-center rounded-2xl px-3 py-3 ring-1 transition ${
              active ? "bg-primary text-white shadow-soft ring-primary" : "bg-white ring-primary/20"
            }`}
          >
            <span className="text-xs uppercase">{dt.toLocaleDateString("es-CO", { weekday: "short", timeZone: "UTC" }).replace(".", "")}</span>
            <span className="text-xl font-semibold">{dt.getUTCDate()}</span>
            <span className="text-xs">{dt.toLocaleDateString("es-CO", { month: "short", timeZone: "UTC" }).replace(".", "")}</span>
          </button>
        );
      })}
    </div>
  );
}

function MonthCalendar({ dayKeys, available, date, onSelect }) {
  // Meses entre el primer y el último día disponible
  const months = useMemo(() => {
    const first = dayKeys[0].slice(0, 7);
    const last = dayKeys[dayKeys.length - 1].slice(0, 7);
    const list = [];
    let [y, m] = first.split("-").map(Number);
    while (`${y}-${pad(m)}` <= last) {
      list.push([y, m]);
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }
    return list;
  }, [dayKeys]);

  const startIdx = Math.max(0, date ? months.findIndex(([y, m]) => date.startsWith(`${y}-${pad(m)}`)) : 0);
  const [idx, setIdx] = useState(startIdx);
  const [y, m] = months[Math.min(idx, months.length - 1)];

  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (d12(`${y}-${pad(m)}-01`).getUTCDay() + 6) % 7; // semana desde lunes
  const cells = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const countInMonth = dayKeys.filter((d) => d.startsWith(`${y}-${pad(m)}`)).length;

  return (
    <div className="mt-4 rounded-3xl bg-white p-3 shadow-soft ring-1 ring-primary/10">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setIdx((i) => Math.max(0, i - 1))}
          disabled={idx === 0}
          className="flex h-10 w-10 items-center justify-center rounded-full text-primary transition hover:bg-primary/10 disabled:opacity-30"
          aria-label="Mes anterior"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="text-center">
          <p className="font-serif text-lg capitalize">
            {MONTHS[m - 1]} {y}
          </p>
          <p className="text-[11px] text-ink/60">{countInMonth} día(s) con cupo</p>
        </div>
        <button
          type="button"
          onClick={() => setIdx((i) => Math.min(months.length - 1, i + 1))}
          disabled={idx >= months.length - 1}
          className="flex h-10 w-10 items-center justify-center rounded-full text-primary transition hover:bg-primary/10 disabled:opacity-30"
          aria-label="Mes siguiente"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="grid grid-cols-7 text-center text-[11px] font-semibold uppercase text-ink/55">
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
          <span key={i} className="py-1">{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (!day) return <span key={`e${i}`} />;
          const ds = `${y}-${pad(m)}-${pad(day)}`;
          const open = available.has(ds);
          const selected = ds === date;
          return (
            <button
              key={ds}
              type="button"
              disabled={!open}
              aria-pressed={selected}
              onClick={() => onSelect(ds)}
              aria-label={open ? `Elegir ${day} de ${MONTHS[m - 1]}` : `${day} de ${MONTHS[m - 1]}, sin cupo`}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition ${
                selected
                  ? "bg-primary font-bold text-white shadow-soft"
                  : open
                  ? "bg-primary/10 font-semibold text-primary active:scale-95 hover:bg-primary/20"
                  : "text-ink/25"
              }`}
            >
              {day}
              {open && !selected && <span className="absolute bottom-1.5 h-1 w-1 rounded-full bg-primary" />}
            </button>
          );
        })}
      </div>
      <p className="mt-3 flex items-center justify-center gap-4 text-[11px] text-ink/60">
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-primary/20" /> Con cupo</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-ink/10" /> Sin cupo</span>
      </p>
    </div>
  );
}
