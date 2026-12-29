import Link from "next/link";
import { prisma } from "@/lib/db";
import { isDateStr, todayStr } from "@/lib/time";
import { createManualAppointment } from "../../../actions";
import ManualForm from "./ManualForm";

export const dynamic = "force-dynamic";

export default async function NewAppointment({ searchParams }) {
  const services = await prisma.service.findMany({ where: { active: true }, orderBy: [{ isExtra: "asc" }, { sortOrder: "asc" }, { id: "asc" }] });
  const date = isDateStr(searchParams?.fecha) ? searchParams.fecha : todayStr();
  const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(searchParams?.hora || "") ? searchParams.hora : "09:00";
  return (
    <main className="px-5 pt-6">
      <Link href={`/admin?fecha=${date}`} className="text-sm font-semibold text-primary">← Agenda</Link>
      <h1 className="mt-2 font-serif text-2xl text-primary">Nueva cita</h1>
      <ManualForm
        services={services.map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin, isExtra: s.isExtra, active: s.active }))}
        action={createManualAppointment}
        initial={{ date, time }}
      />
    </main>
  );
}
