import { guardPage } from "@/lib/auth";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { isDateStr, todayStr } from "@/lib/time";
import { createManualAppointment } from "../../../actions";
import ManualForm from "./ManualForm";

export const dynamic = "force-dynamic";

export default async function NewAppointment({ searchParams }) {
  await guardPage();
  const [services, recent] = await Promise.all([
    prisma.service.findMany({ where: { active: true }, orderBy: [{ isExtra: "asc" }, { sortOrder: "asc" }, { id: "asc" }] }),
    // Clientas conocidas para autocompletar nombre y celular (las más recientes primero)
    prisma.appointment.findMany({
      where: { NOT: { phone: { startsWith: "anon-" } } },
      orderBy: { start: "desc" },
      distinct: ["phone"],
      take: 300,
      select: { clientName: true, phone: true },
    }),
  ]);
  const date = isDateStr(searchParams?.fecha) ? searchParams.fecha : todayStr();
  const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(searchParams?.hora || "") ? searchParams.hora : "09:00";
  // Desde la ficha de una clienta: /admin/citas/nueva?nombre=...&tel=...
  const name = String(searchParams?.nombre || "").slice(0, 80);
  const phone = String(searchParams?.tel || "").replace(/\D/g, "").slice(0, 15);
  return (
    <main className="px-5 pt-6">
      <Link href={`/admin?fecha=${date}`} className="text-sm font-semibold text-primary">← Agenda</Link>
      <h1 className="mt-2 font-serif text-2xl text-primary">Nueva cita</h1>
      <ManualForm
        services={services.map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin, isExtra: s.isExtra, active: s.active }))}
        action={createManualAppointment}
        initial={{ date, time, name, phone }}
        clients={recent.map((c) => ({ name: c.clientName, phone: c.phone }))}
      />
    </main>
  );
}
