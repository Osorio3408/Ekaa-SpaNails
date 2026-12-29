import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

// Páginas públicas que Google puede indexar (las de citas y reseñas son privadas).
export default function sitemap() {
  const base = siteUrl() || "https://ekaa-spa-nails.vercel.app";
  const now = new Date();
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/reservar`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/terminos`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/privacidad`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];
}
