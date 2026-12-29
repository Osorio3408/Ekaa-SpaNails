import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { darkLogo, getSettings } from "@/lib/settings";
import NavBar from "./NavLink";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }) {
  // Verificación en el servidor (además del middleware): sesión válida y no cerrada desde otro dispositivo
  if (!(await isAdmin())) redirect("/admin/login");
  const s = await getSettings();
  return (
    <div className="min-h-screen md:flex">
      <NavBar logo={darkLogo(s)} salonName={s.salonName} />
      <div className="mx-auto w-full max-w-md pb-28 md:max-w-3xl md:flex-1 md:px-6 md:pb-16">{children}</div>
    </div>
  );
}
