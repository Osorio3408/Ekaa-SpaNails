import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function manifest() {
  let s = { salonName: "Agenda", primaryColor: "#B76E79", bgColor: "#FBF6F3" };
  try {
    s = await getSettings();
  } catch {}
  return {
    name: s.salonName,
    short_name: s.salonName,
    start_url: "/",
    display: "standalone",
    background_color: s.bgColor,
    theme_color: s.primaryColor,
    description: `Agenda tu cita en ${s.salonName}`,
    lang: "es-CO",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/brand/ekaa-app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/ekaa-app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
