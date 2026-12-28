import Link from "next/link";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings, waLink } from "@/lib/settings";
import { formatDateShort, formatMoney, localParts } from "@/lib/time";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const s = await getSettings();
  const appts = await prisma.appointment.findMany({ orderBy: { start: "desc" } });
  const now = new Date();
  const map = new Map();
  for (const a of appts) {
    const c = map.get(a.phone) || { phone: a.phone, name: a.clientName, visits: 0, spent: 0, last: null, upcoming: 0, noshow: 0 };
    if (a.status === "DONE") {
      c.visits++;
      c.spent += a.price;
      if (!c.last) c.last = a.start;
    }
    if (["PENDING", "CONFIRMED"].includes(a.status) && a.start > now) c.upcoming++;
    if (a.status === "NOSHOW") c.noshow++;
    map.set(a.phone, c);
  }
  const clients = [...map.values()].sort((a, b) => b.visits - a.visits || a.name.localeCompare(b.name));

  return (
    <main className="px-5 pt-6">
      <Link href="/admin/ajustes" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
        <ArrowLeft className="h-4 w-4" /> Ajustes
      </Link>
      <div className="mt-2 flex items-end justify-between">
        <h1 className="font-serif text-2xl text-primary">Clientas</h1>
        <span className="text-sm text-ink/50">{clients.length} en total</span>
      </div>
      <div className="mt-4 space-y-3">
        {clients.length === 0 && <p className="card text-center text-ink/60">Aún no hay clientas.</p>}
        {clients.map((c) => (
          <div key={c.phone} className="card flex items-center gap-3 !p-4">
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
                  <span className={`chip ${c.noshow >= 2 ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}>
                    {c.noshow} inasistencia(s)
                  </span>
                )}
                {c.last && <span className="text-xs text-ink/50">Última: {formatDateShort(localParts(c.last).dateStr)}</span>}
              </div>
            </div>
            <Button asChild variant="outline" size="icon" aria-label={`WhatsApp a ${c.name}`}>
              <a href={waLink(c.phone, `Hola ${c.name}, te escribimos de ${s.salonName}.`)}>
                <MessageCircle />
              </a>
            </Button>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-ink/50">Con 2 o más inasistencias, los Términos permiten pedir el pago completo por adelantado.</p>
    </main>
  );
}
