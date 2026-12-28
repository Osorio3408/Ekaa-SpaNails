// Vectoriza el logo original de EKAA y genera todas sus versiones.
// Uso: node scripts/marca-ekaa.js <logo-original.jpg>
//
// Proceso: recorta cada parte del logo, la amplía 4x (Lanczos), la convierte a blanco y negro
// y la traza con potrace. El resultado son trazos vectoriales fieles al diseño original.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { Potrace } = require("potrace");

const SRC = process.argv[2];
const OUT = "public/brand";
const SCALE = 4;
const INK = "#231F20";
fs.mkdirSync(OUT, { recursive: true });

// Recortes en coordenadas del original (1080x1080)
const CROPS = {
  logo: { left: 92, top: 405, width: 778, height: 300 }, // logo completo con "ANGIE AGUIRRE"
  icon: { left: 98, top: 380, width: 324, height: 324 }, // solo la flor y el rombo
};

async function trace(crop) {
  const png = await sharp(SRC)
    .extract(crop)
    .greyscale()
    .resize({ width: crop.width * SCALE, kernel: sharp.kernel.lanczos3 })
    .blur(0.8)
    .threshold(118) // la tinta es negra; el fondo gris claro (>170) queda blanco
    .png()
    .toBuffer();
  const t = new Potrace();
  t.setParameters({ turdSize: 40, optCurve: true, optTolerance: 0.3, alphaMax: 1, threshold: 128 });
  await new Promise((res, rej) => t.loadImage(png, (err) => (err ? rej(err) : res())));
  const tag = t.getPathTag(INK);
  const d = /d="([^"]+)"/.exec(tag)[1];
  return { d, w: crop.width * SCALE, h: crop.height * SCALE };
}

const svg = (vb, body, size = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${size} role="img" aria-label="EKAA Spa Nails · Angie Aguirre">\n<title>EKAA Spa Nails</title>\n${body}\n</svg>\n`;
const pathTag = (d, fill) => `<path fill="${fill}" fill-rule="evenodd" d="${d}"/>`;

(async () => {
  const logo = await trace(CROPS.logo);
  const icon = await trace(CROPS.icon);
  const log = [];

  // 1) Logo completo
  for (const [name, fill] of [["ekaa-logo.svg", INK], ["ekaa-logo-white.svg", "#FFFFFF"]]) {
    fs.writeFileSync(path.join(OUT, name), svg(`0 0 ${logo.w} ${logo.h}`, pathTag(logo.d, fill)));
    log.push(name);
  }

  // 2) Ícono (flor + rombo)
  for (const [name, fill] of [["ekaa-icon.svg", INK], ["ekaa-icon-white.svg", "#FFFFFF"]]) {
    fs.writeFileSync(path.join(OUT, name), svg(`0 0 ${icon.w} ${icon.h}`, pathTag(icon.d, fill)));
    log.push(name);
  }

  // 3) Ícono de la app/pestaña: flor blanca sobre carbón, con margen
  const pad = icon.w * 0.16;
  const box = icon.w + pad * 2;
  const appIcon = svg(
    `${-pad} ${-pad} ${box} ${box}`,
    `<rect x="${-pad}" y="${-pad}" width="${box}" height="${box}" rx="${box * 0.22}" fill="${INK}"/>\n${pathTag(icon.d, "#FFFFFF")}`
  );
  fs.writeFileSync("src/app/icon.svg", appIcon);
  fs.writeFileSync(path.join(OUT, "ekaa-app-icon.svg"), appIcon);
  await sharp(Buffer.from(appIcon)).resize(512, 512).png().toFile(path.join(OUT, "ekaa-app-icon-512.png"));
  await sharp(Buffer.from(appIcon)).resize(180, 180).png().toFile("src/app/apple-icon.png");
  log.push("ekaa-app-icon.svg / -512.png / apple-icon.png");

  // 4) Portadas: fondo perla (ekaa-fondo.svg) + logo vectorizado centrado
  const fondo = fs.readFileSync(path.join(OUT, "ekaa-fondo.svg"), "utf8");
  const inner = fondo.slice(fondo.indexOf(">", fondo.indexOf("<svg")) + 1, fondo.lastIndexOf("</svg>"));
  const cover = (W, H, logoWidth, name) => {
    const s = logoWidth / logo.w;
    const x = (W - logoWidth) / 2;
    const y = (H - logo.h * s) / 2;
    // El fondo original es 1920x1080: se escala para cubrir el formato pedido
    const k = Math.max(W / 1920, H / 1080);
    const body = `<g transform="translate(${(W - 1920 * k) / 2} ${(H - 1080 * k) / 2}) scale(${k})">${inner}</g>
<g transform="translate(${x} ${y}) scale(${s})">${pathTag(logo.d, INK)}</g>`;
    fs.writeFileSync(path.join(OUT, name), svg(`0 0 ${W} ${H}`, body, ` width="${W}" height="${H}"`));
    log.push(name);
  };
  cover(1920, 1080, 1100, "ekaa-portada.svg"); // web, YouTube, Facebook
  cover(1080, 1080, 860, "ekaa-portada-cuadrada.svg"); // publicación Instagram
  cover(1080, 1920, 900, "ekaa-portada-historia.svg"); // historias / estados de WhatsApp

  // Versiones PNG de las portadas, para subir directo a redes
  for (const n of ["ekaa-portada", "ekaa-portada-cuadrada", "ekaa-portada-historia"]) {
    await sharp(path.join(OUT, n + ".svg"), { density: 96 }).png().toFile(path.join(OUT, n + ".png"));
  }
  log.push("PNG de portadas");

  // Hoja de muestra para revisar
  fs.writeFileSync(
    "marca-muestra.html",
    `<html><body style="margin:0;background:#e9e7e5;font-family:sans-serif;padding:16px">
<img src="public/brand/ekaa-portada.svg" style="width:900px;display:block">
<div style="display:flex;gap:16px;margin-top:16px;align-items:center">
<img src="public/brand/ekaa-logo.svg" style="width:520px;background:#fff;padding:10px">
<div style="background:${INK};padding:10px"><img src="public/brand/ekaa-logo-white.svg" style="width:300px"></div>
</div>
<div style="display:flex;gap:16px;margin-top:16px;align-items:center">
<img src="public/brand/ekaa-icon.svg" style="width:140px;background:#fff">
<div style="background:${INK}"><img src="public/brand/ekaa-icon-white.svg" style="width:140px"></div>
<img src="src/app/icon.svg" style="width:96px">
<img src="public/brand/ekaa-portada-cuadrada.svg" style="width:200px">
<img src="public/brand/ekaa-portada-historia.svg" style="width:120px">
</div></body></html>`
  );
  fs.writeFileSync("marca.txt", "ok\n" + log.join("\n") + `\nlogo ${logo.w}x${logo.h} pathLen=${logo.d.length} icon pathLen=${icon.d.length}`);
})().catch((e) => fs.writeFileSync("marca.txt", "ERR " + e.stack));
