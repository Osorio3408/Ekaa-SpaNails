import { Plus, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { saveService, deleteService } from "../../actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { SubmitButton } from "@/components/submit-button";
import { ImageField } from "@/components/image-field";

export const dynamic = "force-dynamic";

function ServiceForm({ s }) {
  return (
    <form action={saveService} className="card space-y-4">
      {s && <input type="hidden" name="id" value={s.id} />}
      <ImageField name="image" label="Foto del servicio (opcional)" defaultValue={s?.image} />
      <div>
        <Label>Nombre</Label>
        <Input name="name" defaultValue={s?.name} required placeholder="Ej: Esmaltado semipermanente" />
      </div>
      <div>
        <Label>Descripción</Label>
        <Input name="description" defaultValue={s?.description} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Duración (min)</Label>
          <Input name="durationMin" type="number" inputMode="numeric" min={5} step={5} defaultValue={s?.durationMin ?? 60} required />
        </div>
        <div>
          <Label>Precio (COP)</Label>
          <Input name="price" type="number" inputMode="numeric" min={0} step={1000} defaultValue={s?.price ?? 0} required />
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <label className="flex items-center gap-3 text-sm">
          <Switch name="active" defaultChecked={s ? s.active : true} /> Visible para clientas
        </label>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-ink/60">Orden</span>
          <Input name="sortOrder" type="number" defaultValue={s?.sortOrder ?? 0} className="!h-10 !w-16 !px-2 text-center" />
        </div>
      </div>
      <div className="flex gap-2">
        <SubmitButton className="flex-1" pendingText="Guardando…">{s ? "Guardar" : "Agregar servicio"}</SubmitButton>
        {s && (
          <SubmitButton variant="danger" formAction={deleteService} formNoValidate aria-label="Eliminar servicio">
            <Trash2 />
          </SubmitButton>
        )}
      </div>
    </form>
  );
}

export default async function ServicesPage() {
  const services = await prisma.service.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
  return (
    <main className="px-5 pt-6">
      <h1 className="font-serif text-2xl text-primary">Servicios</h1>
      <p className="mt-1 text-sm text-ink/60">Aparecen en la página principal y al reservar. La duración define cuánto tiempo se reserva en la agenda.</p>
      <div className="mt-4 space-y-4">
        <details className="group" open={services.length === 0}>
          <summary className="flex h-12 cursor-pointer list-none items-center justify-center gap-2 rounded-2xl bg-primary font-semibold text-white shadow-soft">
            <Plus className="h-4 w-4" /> Nuevo servicio
          </summary>
          <div className="mt-3">
            <ServiceForm key={services.length} />
          </div>
        </details>
        {services.map((s) => (
          <ServiceForm key={s.id} s={s} />
        ))}
      </div>
    </main>
  );
}
