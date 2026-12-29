import "./globals.css";
import { Playfair_Display, Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import { getSettings, hexToChannels } from "@/lib/settings";

const serif = Playfair_Display({ subsets: ["latin"], variable: "--font-serif" });
const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  let name = "Agenda de uñas";
  try {
    name = (await getSettings()).salonName;
  } catch {}
  return { title: name, description: `Agenda tu cita en ${name}` };
}

export const viewport = { width: "device-width", initialScale: 1, themeColor: "#B76E79" };

export default async function RootLayout({ children }) {
  let s = null;
  try {
    s = await getSettings();
  } catch {}
  const vars = s
    ? {
        "--primary": hexToChannels(s.primaryColor),
        "--accent": hexToChannels(s.accentColor),
        "--bg": hexToChannels(s.bgColor),
        "--ink": hexToChannels(s.inkColor),
      }
    : {};
  return (
    <html lang="es" className={`${serif.variable} ${sans.variable}`} style={vars}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
