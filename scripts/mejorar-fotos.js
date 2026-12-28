// Mejora fotos de uñas y las guarda en WebP.
// Uso: node scripts/mejorar-fotos.js [carpetaEntrada] [carpetaSalida]
// Por defecto lee public/demo/*.jpg y escribe public/gallery/*.webp
//
// Qué hace: amplía 2x con filtro Lanczos (máx. 1600 px de ancho), corrige niveles,
// da un poco más de contraste y color, y aplica un enfoque suave. No inventa detalle:
// una foto pequeña mejora en nitidez y color, pero no gana detalle real.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const inDir = process.argv[2] || "public/demo";
const outDir = process.argv[3] || "public/gallery";
fs.mkdirSync(outDir, { recursive: true });

async function enhance(input, output) {
  const meta = await sharp(input).metadata();
  const width = Math.min(1600, Math.round(meta.width * 2));
  await sharp(input)
    .rotate() // respeta la orientación del celular (EXIF)
    .resize({ width, kernel: sharp.kernel.lanczos3 })
    .normalise({ lower: 1, upper: 99 }) // estira niveles sin quemar luces ni sombras
    .modulate({ saturation: 1.08, brightness: 1.01 })
    .linear(1.04, -4) // un poco de contraste
    .sharpen({ sigma: 1, m1: 0.6, m2: 1.6 }) // enfoque suave, sin halos
    .webp({ quality: 90, effort: 6, smartSubsample: true })
    .toFile(output);
  const a = fs.statSync(input).size;
  const b = fs.statSync(output).size;
  return `${path.basename(input)} ${meta.width}x${meta.height} ${(a / 1024).toFixed(0)}KB -> ${path.basename(output)} ${width}px ${(b / 1024).toFixed(0)}KB`;
}

(async () => {
  const files = fs.readdirSync(inDir).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort();
  const log = [];
  for (const f of files) {
    const name = f.replace(/\.(jpe?g|png)$/i, "").replace(/^image/, "unas-") + ".webp";
    log.push(await enhance(path.join(inDir, f), path.join(outDir, name)));
  }
  console.log(log.join("\n"));
  fs.writeFileSync(path.join(outDir, "_resultado.txt"), log.join("\n"));
})();
