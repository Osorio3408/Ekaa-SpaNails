import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { darkLogo, getSettings } from "@/lib/settings";
import { todayStr } from "@/lib/time";
import NavBar from "./NavLink";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }) {
  // Verificación en el servidor (además del middleware): sesión válida y no cerrada desde otro dispositivo
  if (!(await isAdmin())) redirect("/admin/login");
  const today = todayStr();
  const [s, newReviews, waiting] = await Promise.all([
    getSettings(),
    // Reseñas de clientas aún ocultas de los últimos 14 días (las que decidiste no publicar dejan de avisar)
    prisma.testimonial.count({ where: { source: "cliente", active: false, createdAt: { gte: new Date(Date.now() - 14 * 86400000) } } }),
    prisma.waitlistEntry.count({ where: { status: "ESPERANDO", OR: [{ preferredDate: "" }, { preferredDate: { gte: today } }] } }),
  ]);
  return (
    <div className="min-h-screen md:flex">
      <NavBar logo={darkLogo(s)} salonName={s.salonName} badges={{ "/admin/pagina": newReviews, "/admin/recordatorios": waiting }} />
      <div className="mx-auto w-full max-w-md pb-28 md:max-w-3xl md:flex-1 md:px-6 md:pb-16">{children}</div>
    </div>
  );
}
