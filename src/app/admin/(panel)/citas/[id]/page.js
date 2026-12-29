import { guardPage } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { appointmentItems } from "@/lib/booking";
import { localParts, minToHhmm } from "@/lib/time";
import { editAppointment } from "../../../actions";
import ManualForm from "../nueva/ManualForm";

export const dynamic = "force-dynamic";

export default async function EditAppointmentPage({ params }) {
  await guardPage();
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();
  const a = await prisma.appointment.findUnique({ where: { id } });
  if (!a) notFound();
  const itemIds = appointmentItems(a).map((i) => i.id).filter(Boolean);
  // Servicios activos + los de la cita aunque ya estén ocultos
  const services = await prisma.service.findMany({
    where: { OR: [{ active: true }, { id: { in: itemIds } }] },
    orderBy: [{ isExtra: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
  });
  const p = localParts(a.start);
  return (
    <main className="px-5 pt-6">
      <Link href={`/admin?fecha=${p.dateStr}#cita-${a.id}`} className="text-sm font-semibold text-primary">← Agenda</Link>
      <h1 className="mt-2 font-serif text-2xl text-primary">Editar cita</h1>
      <p className="mt-1 text-sm text-ink/60">
        Cambia los servicios, la fecha, la hora o los datos de la clienta. Se revisa contra la agenda al guardar.
        {a.discount > 0 && " Si cambias los servicios, el descuento del cupón se mantiene."}
        {Array.isArray(a.charges) && a.charges.length > 0 && " Los cobros adicionales también se mantienen; se agregan o quitan desde la tarjeta de la cita en la agenda."}
      </p>
      <ManualForm
        services={services.map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin, isExtra: s.isExtra, active: s.active }))}
        action={editAppointment}
        submitLabel="Guardar cambios"
        initial={{ id: a.id, serviceIds: itemIds, date: p.dateStr, time: minToHhmm(p.min), name: a.clientName, phone: a.phone, notes: a.notes }}
      />
    </main>
  );
}
