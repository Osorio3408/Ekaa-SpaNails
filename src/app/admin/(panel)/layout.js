import { darkLogo, getSettings } from "@/lib/settings";
import NavBar from "./NavLink";

export default async function PanelLayout({ children }) {
  const s = await getSettings();
  return (
    <div className="min-h-screen md:flex">
      <NavBar logo={darkLogo(s)} salonName={s.salonName} />
      <div className="mx-auto w-full max-w-md pb-28 md:max-w-3xl md:flex-1 md:px-6 md:pb-16">{children}</div>
    </div>
  );
}
