import Link from "next/link";
import { prisma } from "@/lib/db";
import { isDateStr, todayStr } from "@/lib/time";
import ManualForm from "./ManualForm";

export const dynamic = "force-dynamic";

export default async function NewAppointment({ searchParams }) {
  const services = await prisma.service.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
  const date = isDateStr(searchParams?.fecha) ? searchParams.fecha : todayStr();
  return (
    <main className="px-5 pt-6">
      <Link href={`/admin?fecha=${date}`} className="text-sm font-semibold text-primary">← Agenda</Link>
      <h1 className="mt-2 font-serif text-2xl text-primary">Nueva cita</h1>
      <ManualForm services={services.map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin }))} date={date} />
    </main>
  );
}
