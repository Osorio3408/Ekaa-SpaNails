// Genera las capturas del manual (docs/manual/*.webp) recorriendo la app como lo haría una clienta
// y la administradora, en tamaño de celular. Usa datos de prueba que borra al terminar.
//
// Requisitos: servidor local encendido (npm run dev) y Microsoft Edge o Google Chrome instalado.
// Uso: node scripts/capturas-manual.mjs
import fs from "fs";
import path from "path";
import puppeteer from "puppeteer-core";
import { SignJWT } from "jose";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.MANUAL_BASE_URL || "http://localhost:3000";
const OUT = "docs/manual";
const DEMO = "Clienta Demo (manual)";
const DEMO_PHONE = "573000000000";

const env = Object.fromEntries(
  fs.readFileSync(".env", "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.trim().startsWith("#")).map((l) => {
    const i = l.indexOf("=");
    return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
  })
);

const browserPath = [
  process.env.BROWSER_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
].find((p) => p && fs.existsSync(p));
if (!browserPath) throw new Error("No se encontró Edge ni Chrome. Define BROWSER_PATH.");

const prisma = new PrismaClient();
const log = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Colombia (UTC-5): fecha local de hoy y de ayer
const local = (d) => new Date(d.getTime() - 5 * 3600000).toISOString().slice(0, 10);
const today = local(new Date());
const yesterday = local(new Date(Date.now() - 86400000));

async function cleanup() {
  const demo = await prisma.appointment.findMany({ where: { OR: [{ clientName: DEMO }, { phone: DEMO_PHONE }] }, select: { id: true } });
  const ids = demo.map((a) => a.id);
  if (ids.length) {
    await prisma.testimonial.deleteMany({ where: { appointmentId: { in: ids } } });
    await prisma.appointment.deleteMany({ where: { id: { in: ids } } });
  }
  await prisma.clientProfile.deleteMany({ where: { phone: DEMO_PHONE } }).catch(() => {});
  return ids.length;
}

async function shot(page, name, { full = false } = {}) {
  await sleep(500);
  const file = path.join(OUT, `${name}.webp`);
  // En capturas de página completa, la barra de menú fija del panel quedaría en la mitad de la imagen
  const style = full ? await page.addStyleTag({ content: "nav.fixed{display:none!important}" }) : null;
  await page.screenshot({ path: file, type: "webp", quality: 82, fullPage: full });
  if (style) await style.evaluate((el) => el.remove());
  // Aviso si la página quedó más ancha que el celular (algo se desborda)
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  log.push(`ok ${file}${w > 400 ? ` · AVISO: ancho ${w}px` : ""}`);
}

async function go(page, url) {
  await page.goto(BASE + url, { waitUntil: "networkidle2", timeout: 120000 });
}

// Los clics se hacen directo sobre el elemento (no por coordenadas), porque la barra fija
// de "Continuar" en celular tapa los elementos de la parte de abajo de la pantalla.
async function clickText(page, selector, text) {
  const handles = await page.$$(selector);
  for (const h of handles) {
    const t = await h.evaluate((el) => el.textContent || "");
    if (t.includes(text)) {
      await h.evaluate((el) => el.click());
      return true;
    }
  }
  throw new Error(`No encontré "${text}" en ${selector}`);
}

async function domClick(page, selector) {
  await page.waitForSelector(selector, { timeout: 60000 });
  await page.$eval(selector, (el) => el.click());
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  log.push(`limpieza previa: ${await cleanup()} citas demo`);

  const browser = await puppeteer.launch({ executablePath: browserPath, headless: true, args: ["--no-first-run", "--hide-scrollbars"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  try {
    // ---------------- CLIENTA: reservar ----------------
    await go(page, "/");
    await shot(page, "01-inicio");
    await page.evaluate(() => document.getElementById("servicios")?.scrollIntoView());
    await shot(page, "02-servicios");

    await go(page, "/reservar");
    // Elige dos servicios para mostrar la suma de duración y precio
    await page.waitForSelector('main button[role="checkbox"]');
    // Si la página aún no termina de cargar (React sin activar), el clic no hace nada: se reintenta.
    const pick = async (index) => {
      for (let i = 0; i < 30; i++) {
        const ok = await page.$$eval(
          'main button[role="checkbox"]',
          (els, n) => {
            const el = els[Math.min(n, els.length - 1)];
            if (el.getAttribute("aria-checked") !== "true") el.click();
            return el.getAttribute("aria-checked") === "true";
          },
          index
        );
        if (ok) return;
        await sleep(1000);
      }
      throw new Error("No se pudo marcar el servicio " + index);
    };
    await pick(0);
    await pick(3);
    await sleep(500);
    await shot(page, "03-reservar-servicio");

    await clickText(page, "button", "Continuar");
    await page.waitForSelector('[role="tablist"]', { timeout: 60000 });
    await page.evaluate(() => localStorage.removeItem("ekaa-vista-dias"));
    await shot(page, "04-reservar-dias");

    await clickText(page, 'button[role="tab"]', "Calendario");
    await page.waitForSelector('button[aria-label^="Elegir"]');
    await shot(page, "05-reservar-calendario");

    await domClick(page, 'button[aria-label^="Elegir"]');
    await page.waitForSelector("#horas button");
    await sleep(800); // deja terminar el desplazamiento automático hasta las horas
    await domClick(page, "#horas button");
    await page.waitForSelector('#horas button[aria-pressed="true"]');
    await sleep(500);
    await shot(page, "06-reservar-hora");

    await clickText(page, "button", "Continuar");
    await page.waitForSelector("#name");
    await page.type("#name", DEMO);
    await page.type("#phone", "300 000 0000");
    await page.type("#notes", "Francés con un detalle dorado");
    const boxes = await page.$$('input[type="checkbox"]');
    await boxes[0].evaluate((el) => el.click());
    await boxes[1].evaluate((el) => el.click());
    await shot(page, "07-reservar-datos", { full: true });

    await clickText(page, "button", "Confirmar cita");
    await page.waitForFunction(() => location.pathname.startsWith("/cita/"), { timeout: 60000 });
    await page.waitForNetworkIdle();
    await shot(page, "08-cita-confirmada", { full: true });

    await clickText(page, "button", "Cancelar");
    await page.waitForSelector('[role="dialog"]');
    await shot(page, "09-cita-cancelar");
    await page.keyboard.press("Escape");

    // Cita de ayer, ya realizada, para mostrar la reseña (se crea directo en la base de datos)
    const svc = await prisma.service.findFirst({ where: { active: true }, orderBy: { sortOrder: "asc" } });
    const start = new Date(`${yesterday}T15:00:00Z`); // 10:00 a. m. en Colombia
    const past = await prisma.appointment.create({
      data: {
        token: `manual-${Date.now()}`,
        serviceId: svc.id,
        serviceName: svc.name,
        price: svc.price,
        start,
        end: new Date(start.getTime() + svc.durationMin * 60000),
        clientName: DEMO,
        phone: DEMO_PHONE,
        status: "DONE",
        termsAcceptedAt: new Date(),
        termsVersion: "1.1",
        // Cobro adicional de ejemplo (se suma al valor de la cita)
        charges: [{ id: "demo1", label: "Pegar 2 uñas", amount: 10000 }],
        price: svc.price + 10000,
        depositReceived: true,
        depositAmount: 20000,
      },
    });

    // ---------------- ADMINISTRADORA ----------------
    await go(page, "/admin/login");
    await shot(page, "10-admin-ingreso");

    const { sessionVersion: v } = await prisma.setting.findUnique({ where: { id: 1 }, select: { sessionVersion: true } });
    const token = await new SignJWT({ role: "admin", v }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(new TextEncoder().encode(env.SESSION_SECRET));
    await page.setCookie({ name: "admin_session", value: token, url: BASE });

    await go(page, `/admin?vista=lista&fecha=${today}`);
    await shot(page, "11-admin-agenda-pendientes");

    await go(page, `/admin?vista=mes&fecha=${today}`);
    await shot(page, "12-admin-calendario");

    await go(page, `/admin?vista=horas&fecha=${today}`);
    await shot(page, "23-admin-vista-horas");

    await go(page, `/admin?vista=lista&fecha=${yesterday}`);
    await page.evaluate((id) => document.getElementById(`cita-${id}`)?.scrollIntoView({ block: "end" }), past.id);
    await shot(page, "13-admin-pedir-resena");

    // Cobro adicional: total desglosado y formulario abierto
    await page.evaluate((id) => {
      const card = document.getElementById(`cita-${id}`);
      const btn = [...card.querySelectorAll("button")].find((b) => b.textContent.includes("Agregar cobro adicional"));
      btn?.click();
    }, past.id);
    await sleep(400);
    await page.evaluate((id) => {
      const card = document.getElementById(`cita-${id}`);
      [...card.querySelectorAll("button")].find((b) => b.textContent.trim() === "Decoración extra")?.click();
      card.querySelector('input[name="label"]')?.closest("div.rounded-2xl")?.scrollIntoView({ block: "center" });
    }, past.id);
    await sleep(300);
    await shot(page, "24-admin-cobro-adicional");

    await go(page, `/admin/clientas/${DEMO_PHONE}`);
    await shot(page, "25-admin-clienta");

    await go(page, "/admin/recordatorios");
    await shot(page, "14-admin-recordatorios");

    await go(page, "/admin/mas");
    await shot(page, "26-admin-mas");

    await go(page, "/admin/promociones");
    await shot(page, "27-admin-promociones");

    await go(page, "/admin/analisis?periodo=90d");
    await shot(page, "22-admin-analisis", { full: true });

    // ---------------- CLIENTA: deja su reseña ----------------
    await page.deleteCookie({ name: "admin_session", url: BASE });
    await go(page, `/resena/${past.reviewToken}`);
    await domClick(page, 'button[aria-label="5 estrellas"]');
    await page.type("#text", "¡Me encantó! Las uñas quedaron perfectas y la atención fue súper amable. Ya agendé mi próxima cita.");
    await page.type("#name", "Laura M.");
    await shot(page, "15-resena-formulario", { full: true });
    await clickText(page, "button", "Enviar reseña");
    await page.waitForFunction(() => document.body.innerText.includes("Gracias por tu reseña"), { timeout: 60000 });
    await shot(page, "16-resena-gracias");

    // ---------------- ADMINISTRADORA: publica la reseña y configura ----------------
    await page.setCookie({ name: "admin_session", value: token, url: BASE });
    await go(page, "/admin/pagina?tab=opiniones");
    await shot(page, "17-admin-opiniones-revisar");

    await go(page, "/admin/servicios");
    await shot(page, "18-admin-servicios");

    await go(page, "/admin/horario");
    await shot(page, "19-admin-horario");

    await go(page, "/admin/pagina?tab=contenido");
    await shot(page, "20-admin-pagina");

    await go(page, "/admin/ajustes");
    await shot(page, "28-admin-ajustes");
    await page.evaluate(() => {
      const h = [...document.querySelectorAll("h2")].find((x) => x.textContent.includes("Datos legales"));
      h?.scrollIntoView({ block: "start" });
    });
    await shot(page, "21-admin-ajustes-legales");
  } catch (e) {
    log.push("ERROR " + (e.stack || e.message));
    await page.screenshot({ path: path.join(OUT, "_error.webp"), type: "webp" }).catch(() => {});
  } finally {
    await browser.close();
    log.push(`limpieza final: ${await cleanup()} citas demo`);
    await prisma.$disconnect();
    fs.writeFileSync(path.join(OUT, "_log.txt"), log.join("\n"));
    console.log(log.join("\n"));
  }
})();
