"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3, CalendarDays, Clock, Globe, LayoutGrid, MessageCircle, Settings, Sparkles, Tag, Users,
} from "lucide-react";

// Escritorio: todas las secciones en la barra lateral.
const all = [
  { href: "/admin", label: "Agenda", Icon: CalendarDays },
  { href: "/admin/recordatorios", label: "Recordar", Icon: MessageCircle },
  { href: "/admin/clientas", label: "Clientas", Icon: Users },
  { href: "/admin/analisis", label: "Análisis", Icon: BarChart3 },
  { href: "/admin/servicios", label: "Servicios", Icon: Sparkles },
  { href: "/admin/promociones", label: "Promociones", Icon: Tag },
  { href: "/admin/pagina", label: "Página", Icon: Globe },
  { href: "/admin/horario", label: "Horario", Icon: Clock },
  { href: "/admin/ajustes", label: "Ajustes", Icon: Settings },
];
// Celular: las 4 más usadas + "Más" (el resto)
const mobile = [...all.slice(0, 4), { href: "/admin/mas", label: "Más", Icon: LayoutGrid }];
const moreHrefs = all.slice(4).map((i) => i.href);

// Punto de aviso: reseñas nuevas por revisar (Página) y clientas en lista de espera (Recordar)
function Dot({ n }) {
  if (!n) return null;
  return (
    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold leading-none text-white">
      {n > 9 ? "9+" : n}
    </span>
  );
}

export default function NavBar({ logo, salonName, badges = {} }) {
  const path = usePathname();
  const badge = (href) => (href === "/admin/mas" ? moreHrefs.reduce((t, h) => t + (badges[h] || 0), 0) : badges[href] || 0);
  const isActive = (href) => {
    if (href === "/admin") return path === "/admin" || path.startsWith("/admin/citas");
    if (href === "/admin/mas") return path === "/admin/mas" || moreHrefs.some((h) => path.startsWith(h));
    return path.startsWith(href);
  };
  return (
    <>
      {/* Escritorio: barra lateral */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-primary/10 bg-white/70 p-5 md:flex">
        {logo ? <img src={logo} alt={salonName} className="h-10 w-auto self-start" /> : <p className="font-serif text-2xl text-primary">{salonName}</p>}
        <p className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-ink/55">Panel</p>
        <ul className="mt-6 space-y-1 overflow-y-auto">
          {all.map(({ href, label, Icon }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={isActive(href) ? "page" : undefined}
                className={`flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                  isActive(href) ? "bg-primary text-white shadow-soft" : "text-ink/70 hover:bg-primary/10"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="flex-1">{label}</span>
                {badge(href) > 0 && (
                  <span className="rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-white">{badge(href)}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/" target="_blank" className="mt-auto pt-4 text-sm font-semibold text-primary underline">
          Ver página pública
        </Link>
      </aside>

      {/* Celular: barra inferior */}
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-primary/10 bg-white/95 backdrop-blur md:hidden">
        <ul className="mx-auto flex max-w-md justify-around px-1 pb-[env(safe-area-inset-bottom)]">
          {mobile.map(({ href, label, Icon }) => {
            const active = isActive(href);
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-semibold transition-colors ${active ? "text-primary" : "text-ink/55"}`}
                >
                  <span className={`relative flex h-7 w-12 items-center justify-center rounded-full transition-colors ${active ? "bg-primary/10" : ""}`}>
                    <Icon className={`h-5 w-5 ${active ? "stroke-[2.4]" : ""}`} />
                    <Dot n={badge(href)} />
                  </span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
