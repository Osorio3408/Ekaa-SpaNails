// Mejora un retrato sin alterar rasgos: solo ampliación Lanczos y enfoque muy suave.
// No cambia color, piel, forma de la cara, manos ni tatuajes (no usa IA ni filtros de "belleza").
// Uso: node scripts/mejorar-retrato.js <entrada> <salida.webp> [anchoMax]
const sharp = require("sharp");
const fs = require("fs");
(async () => {
  const [, , input, output, maxArg] = process.argv;
  const m = await sharp(input).metadata();
  const target = Math.min(Number(maxArg) || 1200, m.width * 4);
  await sharp(input)
    .rotate()
    .resize({ width: target, kernel: sharp.kernel.lanczos3 })
    .sharpen({ sigma: 0.7, m1: 0, m2: 1.2 }) // m1=0: no toca zonas lisas (piel), solo bordes
    .webp({ quality: 92, effort: 6, smartSubsample: true })
    .toFile(output);
  fs.writeFileSync(output + ".txt", `${m.width}x${m.height} -> ${target}px ${(fs.statSync(output).size / 1024).toFixed(0)}KB`);
})().catch((e) => fs.writeFileSync(process.argv[3] + ".txt", "ERR " + e.message));
