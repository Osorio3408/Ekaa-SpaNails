import { X } from "lucide-react";
import { prisma } from "@/lib/db";
import { holidaysOfYear } from "@/lib/holidays";
import { WEEKDAYS, formatDateShort, minToHhmm, todayStr } from "@/lib/time";
import { addBreak, addClosure, deleteBreak, deleteClosure, saveWorkDays, toggleHolidayOpen } from "../../actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SubmitButton } from "@/components/submit-button";

export const dynamic = "force-dynamic";

const ORDER = [1, 2, 3, 4, 5, 6, 0];
const DEFAULT = { isOpen: true, start: "09:00", end: "18:00" };

export default async function SchedulePage() {
  const today = todayStr();
  const year = Number(today.slice(0, 4));
  const [days, breaks, closures, overrides] = await Promise.all([
    prisma.workDay.findMany(),
    prisma.break.findMany({ orderBy: [{ weekday: "asc" }, { start: "asc" }] }),
    prisma.closure.findMany({ where: { endDate: { gte: today } }, orderBy: { startDate: "asc" } }),
    prisma.holidayOverride.findMany(),
  ]);
  const open = new Set(overrides.map((o) => o.date));
  const holidays = [...holidaysOfYear(year), ...holidaysOfYear(year + 1)].filter((h) => h.date >= today).slice(0, 12);

  return (
    <main className="space-y-8 px-5 pt-6">
      <h1 className="font-serif text-2xl text-primary">Horario</h1>

      <section>
        <h2 className="mb-2 font-semibold">Horario semanal</h2>
        <form action={saveWorkDays} className="card space-y-3">
          {ORDER.map((wd) => {
            const d = days.find((x) => x.weekday === wd) || (wd === 0 ? { ...DEFAULT, isOpen: false } : DEFAULT);
            return (
              <div key={wd} className="flex items-center gap-2">
                <label className="flex w-[7.5rem] shrink-0 items-center gap-2 text-sm font-medium">
                  <Switch name={`open_${wd}`} defaultChecked={d.isOpen} className="scale-90" />
                  {WEEKDAYS[wd].slice(0, 3)}
                </label>
                <Input type="time" name={`start_${wd}`} defaultValue={d.start} className="!h-11 !px-2" />
                <span>–</span>
                <Input type="time" name={`end_${wd}`} defaultValue={d.end} className="!h-11 !px-2" />
              </div>
            );
          })}
          <SubmitButton className="w-full" pendingText="Guardando…">Guardar horario</SubmitButton>
        </form>
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Descansos (almuerzo, etc.)</h2>
        <div className="space-y-2">
          {breaks.map((b) => (
            <form key={b.id} action={deleteBreak} className="card flex items-center justify-between !p-3">
              <input type="hidden" name="id" value={b.id} />
              <p className="text-sm">
                <span className="font-semibold">{b.label}</span> · {b.weekday == null ? "Todos los días" : WEEKDAYS[b.weekday]} · {b.start}–{b.end}
              </p>
              <SubmitButton variant="danger" size="icon" aria-label="Quitar"><X /></SubmitButton>
            </form>
          ))}
        </div>
        <form action={addBreak} className="card mt-3 space-y-3">
          <Input name="label" placeholder="Nombre (ej: Almuerzo)" />
          <Select name="weekday" defaultValue="">
            <option value="">Todos los días</option>
            {ORDER.map((wd) => (
              <option key={wd} value={wd}>{WEEKDAYS[wd]}</option>
            ))}
          </Select>
          <div className="flex items-center gap-2">
            <Input type="time" name="start" defaultValue="12:30" required />
            <span>–</span>
            <Input type="time" name="end" defaultValue="13:30" required />
          </div>
          <SubmitButton className="w-full" pendingText="Agregando…">Agregar descanso</SubmitButton>
        </form>
      </section>

      <section>
        <h2 className="mb-1 font-semibold">Bloqueos y vacaciones</h2>
        <p className="mb-2 text-sm text-ink/60">Días u horas en que no atiendes. Deja las horas vacías para bloquear el día completo.</p>
        <div className="space-y-2">
          {closures.map((c) => (
            <form key={c.id} action={deleteClosure} className="card flex items-center justify-between !p-3">
              <input type="hidden" name="id" value={c.id} />
              <p className="text-sm">
                <span className="font-semibold">{c.startDate === c.endDate ? formatDateShort(c.startDate) : `${formatDateShort(c.startDate)} → ${formatDateShort(c.endDate)}`}</span>
                {c.startMin != null && ` · ${minToHhmm(c.startMin)}–${minToHhmm(c.endMin)}`}
                {c.reason && <span className="text-ink/60"> · {c.reason}</span>}
              </p>
              <SubmitButton variant="danger" size="icon" aria-label="Quitar"><X /></SubmitButton>
            </form>
          ))}
        </div>
        <form action={addClosure} className="card mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Desde</Label>
              <Input type="date" name="startDate" min={today} required />
            </div>
            <div>
              <Label>Hasta (opcional)</Label>
              <Input type="date" name="endDate" min={today} />
            </div>
            <div>
              <Label>Hora inicio</Label>
              <Input type="time" name="startTime" />
            </div>
            <div>
              <Label>Hora fin</Label>
              <Input type="time" name="endTime" />
            </div>
          </div>
          <Input name="reason" placeholder="Motivo (opcional)" />
          <SubmitButton className="w-full" pendingText="Agregando…">Agregar bloqueo</SubmitButton>
        </form>
      </section>

      <section>
        <h2 className="mb-1 font-semibold">Próximos festivos</h2>
        <p className="mb-2 text-sm text-ink/60">Por defecto no se agenda en festivos. Si trabajas uno, ábrelo aquí.</p>
        <div className="space-y-2">
          {holidays.map((h) => (
            <form key={h.date} action={toggleHolidayOpen} className="card flex items-center justify-between !p-3">
              <input type="hidden" name="date" value={h.date} />
              <p className="text-sm">
                <span className="font-semibold">{formatDateShort(h.date)}</span> · {h.name}
              </p>
              <SubmitButton variant={open.has(h.date) ? "default" : "outline"} size="xs">
                {open.has(h.date) ? "Abierto" : "Cerrado"}
              </SubmitButton>
            </form>
          ))}
        </div>
      </section>
    </main>
  );
}
