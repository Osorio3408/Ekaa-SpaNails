"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CalendarDays, Clock, Globe, MessageCircle, Settings, Sparkles } from "lucide-react";

const items = [
  { href: "/admin", label: "Agenda", Icon: CalendarDays },
  { href: "/admin/analisis", label: "Análisis", Icon: BarChart3 },
  { href: "/admin/recordatorios", label: "Recordar", Icon: MessageCircle },
  { href: "/admin/servicios", label: "Servicios", Icon: Sparkles },
  { href: "/admin/pagina", label: "Página", Icon: Globe },
  { href: "/admin/horario", label: "Horario", Icon: Clock },
  { href: "/admin/ajustes", label: "Ajustes", Icon: Settings },
];

export default function NavBar({ logo, salonName }) {
  const path = usePathname();
  const isActive = (href) => (href === "/admin" ? path === "/admin" || path.startsWith("/admin/citas") : path.startsWith(href));
  return (
    <>
      {/* Escritorio: barra lateral */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-primary/10 bg-white/70 p-5 md:flex">
        {logo ? <img src={logo} alt={salonName} className="h-10 w-auto self-start" /> : <p className="font-serif text-2xl text-primary">{salonName}</p>}
        <p className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-ink/40">Panel</p>
        <ul className="mt-6 space-y-1">
          {items.map(({ href, label, Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition-colors ${
                  isActive(href) ? "bg-primary text-white shadow-soft" : "text-ink/70 hover:bg-primary/10"
                }`}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/" target="_blank" className="mt-auto text-sm font-semibold text-primary underline">
          Ver página pública
        </Link>
      </aside>

      {/* Celular: barra inferior */}
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-primary/10 bg-white/95 backdrop-blur md:hidden">
      <ul className="mx-auto flex max-w-md justify-around px-1 pb-[env(safe-area-inset-bottom)]">
        {items.map(({ href, label, Icon }) => {
          const active = href === "/admin" ? path === "/admin" || path.startsWith("/admin/citas") : path.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-1.5 text-[10px] font-semibold tracking-tight transition-colors ${active ? "text-primary" : "text-ink/45"}`}
              >
                <span className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${active ? "bg-primary/10" : ""}`}>
                  <Icon className={`h-5 w-5 ${active ? "stroke-[2.4]" : ""}`} />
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
