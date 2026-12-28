// Datos iniciales: horario, descanso de almuerzo y servicios de ejemplo. Seguro de repetir.
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  await prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  for (let wd = 0; wd < 7; wd++) {
    await prisma.workDay.upsert({
      where: { weekday: wd },
      update: {},
      create: { weekday: wd, isOpen: wd !== 0, start: wd === 6 ? "09:00" : "09:00", end: wd === 6 ? "15:00" : "18:00" },
    });
  }

  if ((await prisma.break.count()) === 0) {
    await prisma.break.create({ data: { weekday: null, start: "12:30", end: "13:30", label: "Almuerzo" } });
  }

  if ((await prisma.service.count()) === 0) {
    await prisma.service.createMany({
      data: [
        { name: "Manicure tradicional", description: "Limpieza, forma y esmaltado", durationMin: 60, price: 25000, sortOrder: 1 },
        { name: "Esmaltado semipermanente", description: "Color con duración de 2 a 3 semanas", durationMin: 90, price: 45000, sortOrder: 2 },
        { name: "Uñas acrílicas", description: "Set completo", durationMin: 150, price: 90000, sortOrder: 3 },
        { name: "Pedicure spa", description: "Relajante e hidratante", durationMin: 75, price: 40000, sortOrder: 4 },
      ],
    });
  }
  console.log("Datos iniciales listos.");
}

main().finally(() => prisma.$disconnect());
