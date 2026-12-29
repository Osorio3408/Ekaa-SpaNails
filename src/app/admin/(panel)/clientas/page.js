import { guardPage } from "@/lib/auth";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { prisma } from "@/lib/db";
import { formatDateShort, formatMoney, localParts } from "@/lib/time";
import { isAnon } from "@/lib/clients";
import { Input } from "@/components/ui/input";

export const dynamic = "force-dynamic";

export default async function ClientsPage({ searchParams }) {
  await guardPage();
  const q = String(searchParams?.q || "").trim().toLowerCase();
  // Totales calculados en la base de datos (no se cargan todas las citas)
  const now = new Date();
  const notAnon = { NOT: { phone: { startsWith: "anon-" } } };
  const [names, done, upcoming, noshows, profiles] = await Promise.all([
    prisma.appointment.findMany({ where: notAnon, orderBy: { start: "desc" }, distinct: ["phone"], select: { phone: true, clientName: true } }),
    prisma.appointment.groupBy({ by: ["phone"], where: { ...notAnon, status: "DONE" }, _count: { _all: true }, _sum: { price: true }, _max: { start: true } }),
    prisma.appointment.groupBy({ by: ["phone"], where: { ...notAnon, status: { in: ["PENDING", "CONFIRMED"] }, start: { gt: now } }, _count: { _all: true } }),
    prisma.appointment.groupBy({ by: ["phone"], where: { ...notAnon, status: "NOSHOW" }, _count: { _all: true } }),
    prisma.clientProfile.findMany({ select: { phone: true, notes: true, birthday: true } }),
  ]);
  const profileByPhone = new Map(profiles.map((p) => [p.phone, p]));
  const doneBy = new Map(done.map((r) => [r.phone, r]));
  const upBy = new Map(upcoming.map((r) => [r.phone, r._count._all]));
  const nsBy = new Map(noshows.map((r) => [r.phone, r._count._all]));
  const map = new Map();
  for (const n of names) {
    if (isAnon(n.phone)) continue;
    const d = doneBy.get(n.phone);
    map.set(n.phone, {
      phone: n.phone,
      name: n.clientName,
      visits: d?._count._all || 0,
      spent: d?._sum.price || 0,
      last: d?._max.start || null,
      upcoming: upBy.get(n.phone) || 0,
      noshow: nsBy.get(n.phone) || 0,
    });
  }
  let clients = [...map.values()].sort((a, b) => b.visits - a.visits || a.name.localeCompare(b.name));
  if (q) {
    const digits = q.replace(/\D/g, "");
    clients = clients.filter((c) => c.name.toLowerCase().includes(q) || (digits.length >= 3 && c.phone.includes(digits)));
  }

  return (
    <main className="px-5 pt-6">
      <div className="flex items-end justify-between">
        <h1 className="font-serif text-2xl text-primary">Clientas</h1>
        <span className="text-sm text-ink/55">{clients.length} {q ? "encontrada(s)" : "en total"}</span>
      </div>
      {searchParams?.eliminada && (
        <p className="mt-3 rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-800">Se eliminaron los datos personales de la clienta.</p>
      )}
      <form className="relative mt-4" role="search">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/45" />
        <Input name="q" defaultValue={q} placeholder="Buscar por nombre o celular" className="pl-11" />
      </form>
      <div className="mt-4 space-y-3">
        {clients.length === 0 && <p className="card text-center text-ink/60">{q ? "No hay clientas con esa búsqueda." : "Aún no hay clientas."}</p>}
        {clients.map((c) => {
          const prof = profileByPhone.get(c.phone);
          return (
            <Link key={c.phone} href={`/admin/clientas/${encodeURIComponent(c.phone)}`} className="card flex items-center gap-3 !p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-serif text-lg text-primary">
                {c.name.trim().charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{c.name}</p>
                <p className="text-sm text-ink/70">
                  {c.visits} {c.visits === 1 ? "visita" : "visitas"} · {formatMoney(c.spent)}
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {c.upcoming > 0 && <span className="chip bg-emerald-100 text-emerald-800">{c.upcoming} próxima(s)</span>}
                  {c.noshow > 0 && (
                    <span className={`chip ${c.noshow >= 2 ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}>{c.noshow} inasistencia(s)</span>
                  )}
                  {prof?.notes && <span className="chip bg-primary/10 text-primary">Tiene notas</span>}
                  {c.last && <span className="text-xs text-ink/55">Última: {formatDateShort(localParts(c.last).dateStr)}</span>}
                </div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-primary" />
            </Link>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-ink/55">Con varias inasistencias, la reserva en línea le pide escribir por WhatsApp (el número se cambia en Ajustes → Protección de la agenda).</p>
    </main>
  );
}
