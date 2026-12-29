import { guardPage } from "@/lib/auth";
import Link from "next/link";
import { ChevronRight, Clock, Globe, Settings, Sparkles, Tag } from "lucide-react";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function MorePage() {
  await guardPage();
  const [pendingReviews, waitlist] = await Promise.all([
    prisma.testimonial.count({ where: { source: "cliente", active: false } }),
    prisma.waitlistEntry.count({ where: { status: "ESPERANDO" } }),
  ]);
  const items = [
    { href: "/admin/servicios", label: "Servicios", text: "Precios, duración, extras y reglas", Icon: Sparkles },
    { href: "/admin/promociones", label: "Promociones", text: "Cupones, fidelidad, referidas y cumpleaños", Icon: Tag },
    { href: "/admin/pagina", label: "Página web", text: "Portada, galería, opiniones y preguntas", Icon: Globe, badge: pendingReviews ? `${pendingReviews} reseña(s) nueva(s)` : "" },
    { href: "/admin/horario", label: "Horario", text: "Días, descansos, bloqueos y festivos", Icon: Clock },
    { href: "/admin/ajustes", label: "Ajustes", text: "Datos del salón, reglas, avisos, seguridad y copias", Icon: Settings },
  ];
  return (
    <main className="px-5 pt-6">
      <h1 className="font-serif text-2xl text-primary">Más opciones</h1>
      {waitlist > 0 && (
        <Link href="/admin/recordatorios#espera" className="mt-4 block rounded-2xl bg-amber-50 p-3 text-sm font-semibold text-amber-900 ring-1 ring-amber-200">
          {waitlist} clienta(s) en lista de espera →
        </Link>
      )}
      <ul className="mt-4 space-y-3">
        {items.map(({ href, label, text, Icon, badge }) => (
          <li key={href}>
            <Link href={href} className="card flex items-center gap-4 !p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{label}</span>
                <span className="block text-sm text-ink/60">{text}</span>
                {badge && <span className="chip mt-1 bg-amber-100 text-amber-800">{badge}</span>}
              </span>
              <ChevronRight className="h-5 w-5 text-primary" />
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
