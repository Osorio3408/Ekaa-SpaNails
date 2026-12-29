// Convierte docs/MANUAL.md (con sus capturas) en docs/Manual-EKAA-Spa-Nails.pdf
// Uso: node scripts/manual-pdf.mjs      (requiere Edge o Chrome instalado; no necesita el servidor)
import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import { marked } from "marked";
import puppeteer from "puppeteer-core";

const ROOT = process.cwd();
const MD = path.join(ROOT, "docs", "MANUAL.md");
const OUT = path.join(ROOT, "docs", "Manual-EKAA-Spa-Nails.pdf");
const LOGO = path.join(ROOT, "public", "brand", "ekaa-logo.svg");

const browserPath = [
  process.env.BROWSER_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
].find((p) => p && fs.existsSync(p));
if (!browserPath) throw new Error("No se encontró Edge ni Chrome. Define BROWSER_PATH.");

// Fecha de generación (Colombia)
const fecha = new Date(Date.now() - 5 * 3600000).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

let md = fs.readFileSync(MD, "utf8");
// El título y el índice del markdown se reemplazan por la portada y un índice propio del PDF
md = md.replace(/^# .*\n/, "").replace(/\*\*Contenido\*\*[\s\S]*?\n---\n/, "");
// Las imágenes del markdown apuntan a "manual/..." (relativo a docs/)
const html = marked.parse(md, { mangle: false, headerIds: true });

const parts = [...md.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
const docsUrl = pathToFileURL(path.join(ROOT, "docs") + path.sep).href;

const page = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><base href="${docsUrl}">
<style>
  @page { size: A4; margin: 18mm 16mm 20mm; }
  :root { --primary: #B76E79; --ink: #3B2F30; --gold: #C9A27A; --cream: #FBF6F3; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Inter, system-ui, sans-serif; color: var(--ink); font-size: 10.5pt; line-height: 1.55; margin: 0; }
  h1, h2, h3 { font-family: Georgia, "Playfair Display", serif; font-weight: 600; }
  h2 { color: var(--primary); font-size: 20pt; margin: 0 0 4mm; padding-bottom: 2mm; border-bottom: 1.5px solid #eadbd6; page-break-before: always; }
  h3 { font-size: 13pt; margin: 6mm 0 2mm; page-break-after: avoid; }
  p, li { margin: 0 0 2.5mm; }
  ul, ol { padding-left: 6mm; margin: 0 0 3mm; }
  a { color: var(--primary); text-decoration: none; }
  code { background: #f4ece9; padding: 0 3px; border-radius: 3px; font-size: 9.5pt; }
  strong { color: #2a2122; }
  hr { display: none; }
  blockquote { margin: 3mm 0; padding: 3mm 4mm; background: #fbf1e6; border-left: 3px solid var(--gold); border-radius: 2mm; }
  blockquote p { margin: 0; }
  img { display: block; margin: 3mm auto 5mm; max-height: 150mm; width: auto !important; max-width: 70mm;
        border-radius: 4mm; box-shadow: 0 1.5mm 5mm rgba(183,110,121,.25); border: 1px solid #efe3df; page-break-inside: avoid; }
  table { width: 100%; border-collapse: collapse; margin: 2mm 0 4mm; page-break-inside: avoid; }
  th, td { border: 1px solid #eadbd6; padding: 2mm 3mm; vertical-align: top; text-align: left; }
  th { background: #f8eeeb; font-weight: 600; }
  td img { max-width: 58mm; max-height: 125mm; margin: 2mm auto; }
  /* Portada */
  .cover { height: 255mm; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
           background: linear-gradient(160deg, #e9e5e2, #fbf6f3 60%); border-radius: 6mm; }
  .cover img { box-shadow: none; border: 0; border-radius: 0; max-width: 120mm; max-height: none; margin: 0 auto 10mm; }
  .cover h1 { font-size: 30pt; margin: 0; color: var(--ink); }
  .cover .sub { margin-top: 3mm; font-size: 12pt; color: #7a6a6b; }
  .cover .date { margin-top: 18mm; font-size: 9pt; color: #9a8b8c; letter-spacing: .15em; text-transform: uppercase; }
  .toc { page-break-before: always; }
  .toc h2 { page-break-before: avoid; }
  .toc ol { font-size: 12pt; line-height: 2.1; }
</style></head>
<body>
  <section class="cover">
    <img src="${pathToFileURL(LOGO).href}" alt="EKAA Spa Nails">
    <h1>Manual de uso</h1>
    <div class="sub">Página web y agenda de citas<br>De la reserva de la clienta a su reseña</div>
    <div class="date">${fecha}</div>
  </section>
  <section class="toc">
    <h2>Contenido</h2>
    <ol>${parts.map((p) => `<li>${p}</li>`).join("")}</ol>
    <p style="margin-top:8mm;color:#7a6a6b">Las imágenes son capturas reales de la app en un celular. Los datos que se ven (nombres, citas, abono) son de prueba.</p>
  </section>
  ${html}
</body></html>`;

const tmp = path.join(ROOT, "docs", "_manual.html");
fs.writeFileSync(tmp, page);

const browser = await puppeteer.launch({ executablePath: browserPath, headless: true, args: ["--allow-file-access-from-files"] });
try {
  const p = await browser.newPage();
  await p.goto(pathToFileURL(tmp).href, { waitUntil: "networkidle0", timeout: 120000 });
  await p.pdf({
    path: OUT,
    format: "A4",
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: "<div></div>",
    footerTemplate: `<div style="width:100%;font-size:8px;color:#9a8b8c;padding:0 16mm;display:flex;justify-content:space-between;font-family:Segoe UI,sans-serif">
      <span>EKAA Spa Nails · Manual de uso</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    margin: { top: "18mm", bottom: "20mm", left: "16mm", right: "16mm" },
  });
  console.log("ok " + OUT + " " + Math.round(fs.statSync(OUT).size / 1024) + " KB");
} finally {
  await browser.close();
  fs.rmSync(tmp, { force: true });
}
