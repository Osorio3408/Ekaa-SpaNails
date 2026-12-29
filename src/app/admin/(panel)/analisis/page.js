import { guardPage } from "@/lib/auth";
import Link from "next/link";
import {
  ArrowDownRight, ArrowUpRight, CalendarCheck, CalendarClock, Gauge, Lightbulb, Minus, Receipt, Star, UserCheck, UserPlus, UserX, Wallet,
} from "lucide-react";
import { Download, Trash2 } from "lucide-react";
import { PERIODS, computeStats } from "@/lib/analytics";
import { formatDateShort, formatDuration, formatMoney, formatTime, todayStr } from "@/lib/time";
import { addIncome, deleteIncome } from "../../actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/submit-button";

export const dynamic = "force-dynamic";

const WD_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const WD_ORDER = [1, 2, 3, 4, 5, 6, 0];
const compact = (n) =>
  n >= 1_000_000
    ? `$${(n / 1_000_000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M`
    : n >= 1000
    ? `$${Math.round(n / 1000).toLocaleString("es-CO")} mil`
    : formatMoney(n);
const percent = (v) => (v == null ? "—" : `${Math.round(v * 100)} %`);

function Delta({ value, inverse = false }) {
  if (value == null) return <span className="text-xs text-ink/40">Sin datos previos</span>;
  const up = value > 0.005;
  const down = value < -0.005;
  const good = inverse ? down : up;
  const bad = inverse ? up : down;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${good ? "text-emerald-700" : bad ? "text-red-600" : "text-ink/50"}`}>
      <Icon className="h-3.5 w-3.5" />
      {Math.abs(Math.round(value * 100))} %<span className="ml-1 font-normal text-ink/40">vs. anterior</span>
    </span>
  );
}

function Kpi({ icon: Icon, label, value, children, tone = "primary" }) {
  const tones = { primary: "bg-primary/10 text-primary", gold: "bg-gold/15 text-gold", red: "bg-red-50 text-red-600", green: "bg-emerald-50 text-emerald-700" };
  return (
    <div className="card flex flex-col gap-2 !p-4">
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tones[tone]}`}>
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <span className="text-xs font-medium text-ink/55">{label}</span>
      <span className="font-serif text-2xl leading-none text-ink">{value}</span>
      {children}
    </div>
  );
}

function Section({ title, subtitle, children, className = "" }) {
  return (
    // min-w-0: sin esto, una gráfica ancha estira la columna de la cuadrícula y la página se sale del celular
    <section className={`card min-w-0 !p-5 ${className}`}>
      <h2 className="font-semibold">{title}</h2>
      {subtitle && <p className="mt-0.5 text-xs text-ink/50">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

// Barras verticales (ingresos en el tiempo, días, horas)
function Columns({ data, valueKey, labelKey, format = (v) => v, highlightMax = true, height = "h-36" }) {
  const max = Math.max(1, ...data.map((d) => d[valueKey]));
  // Con muchas barras la gráfica se hace más ancha y se desliza de lado, para que las etiquetas se lean
  const many = data.length > 8;
  return (
    <div className="overflow-x-auto">
      <div className={`flex ${height} items-end justify-center gap-1 ${many ? "min-w-[36rem]" : ""}`}>
        {data.map((d, i) => {
          const v = d[valueKey];
          const isMax = highlightMax && v === max && v > 0;
          return (
            <div
              key={i}
              className="group flex h-full min-w-0 max-w-16 flex-1 flex-col items-center justify-end gap-1"
              title={`${d[labelKey]}: ${format(v)}`}
            >
              <span className={`text-[10px] font-semibold ${v ? "text-ink/60" : "text-transparent"} ${many ? "hidden group-hover:block" : ""}`}>
                {v ? format(v) : 0}
              </span>
              <div
                className={`w-full rounded-t-lg transition-all ${isMax ? "bg-primary" : v ? "bg-primary/35" : "bg-primary/10"}`}
                style={{ height: `${Math.max(3, (v / max) * 100)}%` }}
              />
              <span className="w-full truncate text-center text-[10px] text-ink/50">{d[labelKey]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Barras horizontales (servicios, clientas)
function Bars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r, i) => (
        <li key={i}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-medium">{r.label}</span>
            <span className="shrink-0 text-xs text-ink/60">{r.right}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-primary/10">
            <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(4, (r.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function AnalyticsPage({ searchParams }) {
  await guardPage();
  const key = PERIODS[searchParams?.periodo] ? searchParams.periodo : "mes";
  const s = await computeStats(key);
  const { cur } = s;
  const empty = cur.total === 0;

  const statusParts = [
    ["Realizadas", cur.done, "bg-primary"],
    ["Pendientes/confirmadas", cur.total - cur.done - cur.noShow - cur.cancelled, "bg-gold"],
    ["No asistió", cur.noShow, "bg-red-400"],
    ["Canceladas", cur.cancelled, "bg-ink/25"],
  ].filter(([, n]) => n > 0);

  return (
    <main className="px-5 pt-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl text-primary">Análisis</h1>
          <p className="mt-0.5 text-xs text-ink/50">
            {formatDateShort(s.range.from)} – {formatDateShort(s.range.to)}
          </p>
        </div>
      </div>

      {/* Selector de periodo */}
      <nav className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1" aria-label="Periodo">
        {Object.entries(PERIODS).map(([k, label]) => (
          <Link
            key={k}
            href={`/admin/analisis?periodo=${k}`}
            scroll={false}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
              k === key ? "bg-primary text-white shadow-soft" : "bg-white text-ink/60 ring-1 ring-primary/15"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {empty && (
        <p className="card mt-4 text-center text-sm text-ink/60">
          No hay citas en este periodo. Elige otro periodo o vuelve cuando tengas más citas registradas.
        </p>
      )}

      {/* Indicadores principales */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4 [&>*]:min-w-0">
        <Kpi icon={Wallet} label="Ingresos totales" value={compact(cur.totalIncome)}>
          <Delta value={s.changes.totalIncome} />
          <span className="text-[11px] text-ink/55">
            Citas {compact(cur.revenue)}
            {s.otherIncome ? ` · otros ${compact(s.otherIncome)}` : ""}
          </span>
        </Kpi>
        <Kpi icon={CalendarCheck} label="Citas realizadas" value={cur.done}>
          <Delta value={s.changes.done} />
        </Kpi>
        <Kpi icon={Receipt} label="Ticket promedio" value={compact(cur.avgTicket)} tone="gold">
          <Delta value={s.changes.avgTicket} />
        </Kpi>
        <Kpi icon={Gauge} label="Ocupación de la agenda" value={percent(s.occupancy)} tone="green">
          <span className="text-xs text-ink/40">
            {formatDuration(s.bookedMin)} de {formatDuration(s.workMin)}
          </span>
        </Kpi>
        <Kpi icon={UserX} label="Inasistencias" value={percent(cur.noShowRate)} tone={cur.noShowRate >= 0.1 ? "red" : "primary"}>
          <span className="text-xs text-ink/40">{cur.noShow} cita(s)</span>
        </Kpi>
        <Kpi icon={CalendarClock} label="Cancelaciones" value={percent(cur.cancelRate)} tone="gold">
          <span className="text-xs text-ink/40">{cur.cancelled} cita(s)</span>
        </Kpi>
        <Kpi icon={UserPlus} label="Clientas nuevas" value={s.clients.newClients} tone="green">
          <span className="text-xs text-ink/40">{s.clients.returning} regresaron</span>
        </Kpi>
        <Kpi icon={Star} label="Reseñas recibidas" value={s.reviews.avg ? `${s.reviews.avg.toFixed(1)} ★` : "—"} tone="gold">
          <span className="text-xs text-ink/40">{s.reviews.count} reseña(s)</span>
        </Kpi>
      </div>

      {/* Recomendaciones */}
      {s.tips.length > 0 && (
        <section className="mt-4 rounded-3xl bg-gold/10 p-5 ring-1 ring-gold/25">
          <h2 className="flex items-center gap-2 font-semibold">
            <Lightbulb className="h-5 w-5 text-gold" /> Lo que dicen tus datos
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-ink/80">
            {s.tips.map((t, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* Próximos 7 días */}
        <Section title="Próximos 7 días" subtitle="Citas agendadas que aún no se han realizado">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-primary/5 p-3">
              <p className="font-serif text-2xl">{s.next7.count}</p>
              <p className="text-[11px] text-ink/55">citas</p>
            </div>
            <div className="rounded-2xl bg-primary/5 p-3">
              <p className="whitespace-nowrap font-serif text-xl leading-8">{compact(s.next7.value)}</p>
              <p className="text-[11px] text-ink/55">por cobrar</p>
            </div>
            <Link href="/admin" className="rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-200">
              <p className="font-serif text-2xl text-amber-800">{s.next7.pending}</p>
              <p className="text-[11px] text-amber-800/80">sin confirmar</p>
            </Link>
          </div>
        </Section>

        {/* Estado de las citas */}
        <Section title="Estado de las citas" subtitle={`${cur.total} cita(s) en el periodo`}>
          {cur.total ? (
            <>
              <div className="flex h-3 overflow-hidden rounded-full bg-primary/10">
                {statusParts.map(([label, n, color]) => (
                  <div key={label} className={color} style={{ width: `${(n / cur.total) * 100}%` }} title={`${label}: ${n}`} />
                ))}
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-2 text-xs">
                {statusParts.map(([label, n, color]) => (
                  <li key={label} className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${color}`} />
                    <span className="text-ink/70">{label}</span>
                    <span className="ml-auto font-semibold">{n}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 border-t border-primary/10 pt-3 text-xs text-ink/55">
                {s.channels.online} reservadas en línea · {s.channels.manual} agendadas por ti
              </p>
            </>
          ) : (
            <p className="text-sm text-ink/50">Sin citas.</p>
          )}
        </Section>

        {/* Ingresos en el tiempo */}
        <Section
          title="Ingresos"
          subtitle={`Citas realizadas por ${s.bucketBy === "dia" ? "día" : s.bucketBy === "semana" ? "semana (desde el lunes)" : "mes"}`}
          className="lg:col-span-2"
        >
          <Columns data={s.timeline} valueKey="revenue" labelKey="label" format={compact} />
        </Section>

        {/* Días de la semana */}
        <Section title="Días con más citas" subtitle="Para saber qué días promocionar o reforzar">
          <Columns
            data={WD_ORDER.map((wd) => ({ label: WD_SHORT[wd], count: s.weekdays[wd].count }))}
            valueKey="count"
            labelKey="label"
            height="h-32"
          />
        </Section>

        {/* Horas */}
        <Section title="Horas más pedidas" subtitle="Hora de inicio de las citas">
          {s.hourList.length ? (
            <Columns
              data={s.hourList.map((x) => ({ label: formatTime(x.h * 60).replace(":00", "").replace(" ", "\u00a0"), count: x.count }))}
              valueKey="count"
              labelKey="label"
              height="h-32"
            />
          ) : (
            <p className="text-sm text-ink/50">Sin citas.</p>
          )}
        </Section>

        {/* Servicios */}
        <Section title="Servicios más pedidos" subtitle={s.combos ? `${s.combos} cita(s) combinaron varios servicios` : "Veces pedidos e ingresos generados"}>
          {s.topServices.length ? (
            <Bars rows={s.topServices.map((x) => ({ label: x.name, value: x.count, right: `${x.count} · ${compact(x.revenue)}` }))} />
          ) : (
            <p className="text-sm text-ink/50">Sin datos.</p>
          )}
        </Section>

        {/* Clientas */}
        <Section title="Clientas que más te visitan" subtitle={`${s.clients.total} clienta(s) en el periodo`}>
          {s.topClients.length ? (
            <Bars rows={s.topClients.map((c) => ({ label: c.name, value: c.spent, right: `${c.visits} visita(s) · ${compact(c.spent)}` }))} />
          ) : (
            <p className="text-sm text-ink/50">Aún no hay citas realizadas.</p>
          )}
          <Link href="/admin/clientas" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
            <UserCheck className="h-4 w-4" /> Ver todas las clientas
          </Link>
        </Section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* Abonos y descuentos */}
        <Section title="Abonos, descuentos y adicionales" subtitle="Abonos registrados y cobros hechos durante las citas del periodo">
          <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
            <div className="rounded-2xl bg-emerald-50 p-3">
              <p className="whitespace-nowrap font-serif text-lg">{compact(s.deposits.received)}</p>
              <p className="text-[11px] text-ink/60">{s.deposits.count} abono(s)</p>
            </div>
            <div className="rounded-2xl bg-red-50 p-3">
              <p className="whitespace-nowrap font-serif text-lg">{compact(s.deposits.lost)}</p>
              <p className="text-[11px] text-ink/60">por inasistencia</p>
            </div>
            <div className="rounded-2xl bg-gold/10 p-3">
              <p className="whitespace-nowrap font-serif text-lg">{compact(s.discounts)}</p>
              <p className="text-[11px] text-ink/60">en cupones</p>
            </div>
            <div className="rounded-2xl bg-primary/10 p-3">
              <p className="whitespace-nowrap font-serif text-lg">{compact(s.extraCharges)}</p>
              <p className="text-[11px] text-ink/60">en cobros adicionales</p>
            </div>
          </div>
        </Section>

        {/* Otros ingresos */}
        <Section title="Otros ingresos" subtitle="Venta de productos, propinas y demás (se suman a los ingresos totales)">
          <form action={addIncome} className="grid grid-cols-2 gap-2 [&>*]:min-w-0">
            <Input name="concept" placeholder="Concepto" required className="col-span-2" />
            <Input name="amount" type="number" inputMode="numeric" min={0} step={1000} placeholder="Valor" required />
            <Select name="kind" defaultValue="producto" aria-label="Tipo">
              <option value="producto">Producto</option>
              <option value="propina">Propina</option>
              <option value="otro">Otro</option>
            </Select>
            <Input name="date" type="date" defaultValue={todayStr()} aria-label="Fecha" />
            <SubmitButton size="sm" pendingText="…">Agregar</SubmitButton>
          </form>
          {s.incomes.length > 0 && (
            <ul className="mt-4 divide-y divide-primary/10 text-sm">
              {s.incomes.slice(0, 20).map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2 py-2">
                  <span className="min-w-0">
                    <span className="block truncate">{i.concept}</span>
                    <span className="text-xs text-ink/55">{formatDateShort(i.date)} · {i.kind}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="font-semibold">{formatMoney(i.amount)}</span>
                    <form action={deleteIncome}>
                      <input type="hidden" name="id" value={i.id} />
                      <SubmitButton variant="ghost" size="icon" className="!h-8 !w-8" aria-label="Eliminar">
                        <Trash2 />
                      </SubmitButton>
                    </form>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      {/* Exportar */}
      <section className="card mt-4 !p-5">
        <h2 className="font-semibold">Exportar a Excel</h2>
        <p className="mt-0.5 text-xs text-ink/55">Archivo CSV del periodo elegido, para tu contabilidad o la DIAN.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <a href={`/api/admin/exportar?tipo=citas&desde=${s.range.from}&hasta=${s.range.to}`}>
              <Download /> Citas
            </a>
          </Button>
          <Button asChild size="sm" variant="outline">
            <a href={`/api/admin/exportar?tipo=ingresos&desde=${s.range.from}&hasta=${s.range.to}`}>
              <Download /> Otros ingresos
            </a>
          </Button>
        </div>
      </section>

      <p className="mt-6 text-center text-xs text-ink/55">
        Los ingresos de citas cuentan solo las marcadas como “Realizada”. Marca cada cita al terminarla para que los datos sean exactos.
      </p>
    </main>
  );
}
