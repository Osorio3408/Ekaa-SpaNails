import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default function robots() {
  const base = siteUrl() || "https://ekaa-spa-nails.vercel.app";
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/cita/", "/resena/"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
