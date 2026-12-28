import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSettings, waLink } from "@/lib/settings";
import { formatDateShort, formatMoney, localParts } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const s = await getSettings();
  const appts = await prisma.appointment.findMany({ orderBy: { start: "desc" } });
  const map = new Map();
  for (const a of appts) {
    const c = map.get(a.phone) || { phone: a.phone, name: a.clientName, visits: 0, spent: 0, last: a.start, noshow: 0 };
    if (a.status === "DONE" || a.status === "CONFIRMED") {
      c.visits++;
      c.spent += a.price;
    }
    if (a.status === "NOSHOW") c.noshow++;
    map.set(a.phone, c);
  }
  const clients = [...map.values()];

  return (
    <main className="px-5 pt-6">
      <Link href="/admin/ajustes" className="text-sm font-semibold text-primary">← Ajustes</Link>
      <h1 className="mt-2 font-serif text-2xl text-primary">Clientas</h1>
      <div className="mt-4 space-y-3">
        {clients.length === 0 && <p className="card text-center text-ink/60">Aún no hay clientas.</p>}
        {clients.map((c) => (
          <div key={c.phone} className="card flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold">{c.name}</p>
              <p className="text-sm text-ink/70">
                {c.visits} visita(s) · {formatMoney(c.spent)}
                {c.noshow > 0 && ` · ${c.noshow} inasistencia(s)`}
              </p>
              <p className="text-xs text-ink/50">Última cita: {formatDateShort(localParts(c.last).dateStr)}</p>
            </div>
            <a className="btn-ghost" href={waLink(c.phone, `Hola ${c.name}, te escribimos de ${s.salonName}.`)}>WhatsApp</a>
          </div>
        ))}
      </div>
    </main>
  );
}
