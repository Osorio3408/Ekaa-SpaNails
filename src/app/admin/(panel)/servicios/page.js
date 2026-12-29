import { guardPage } from "@/lib/auth";
import { Plus, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { saveService, deleteService } from "../../actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/submit-button";
import { ImageField } from "@/components/image-field";
import { formatDuration, formatMoney } from "@/lib/time";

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
      <div>
        <Label>¿Cuánto se demora?</Label>
        <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0">
          <Select name="durH" defaultValue={Math.floor((s?.durationMin ?? 60) / 60)} aria-label="Horas">
            {Array.from({ length: 9 }, (_, h) => (
              <option key={h} value={h}>{h === 1 ? "1 hora" : `${h} horas`}</option>
            ))}
          </Select>
          <Select name="durM" defaultValue={(s?.durationMin ?? 60) % 60} aria-label="Minutos">
            {Array.from({ length: 12 }, (_, i) => i * 5).map((m) => (
              <option key={m} value={m}>{m} min</option>
            ))}
          </Select>
        </div>
        <p className="mt-1 text-xs text-ink/50">
          Es el tiempo que se aparta en la agenda. Si la clienta elige varios servicios, se suman. El tiempo de limpieza entre citas se configura
          aparte en Ajustes: no lo sumes aquí.
        </p>
      </div>
      <div>
        <Label>Precio (COP)</Label>
        <Input name="price" type="number" inputMode="numeric" min={0} step={1000} defaultValue={s?.price ?? 0} required />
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
      <div className="space-y-2.5 rounded-2xl bg-cream p-3 text-sm">
        <label className="flex items-start gap-3">
          <Switch name="isExtra" defaultChecked={s?.isExtra} />
          <span>
            <span className="font-medium">Es un extra</span>
            <span className="block text-xs text-ink/55">Se suma a otro servicio (diseño, piedras, retiro). No se puede reservar solo.</span>
          </span>
        </label>
        <label className="flex items-start gap-3">
          <Switch name="priceFrom" defaultChecked={s?.priceFrom} />
          <span>
            <span className="font-medium">Precio “desde”</span>
            <span className="block text-xs text-ink/55">Para servicios cuyo valor depende del largo o del diseño.</span>
          </span>
        </label>
      </div>

      <details className="rounded-2xl ring-1 ring-primary/10">
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-primary">Opciones avanzadas ▾</summary>
        <div className="space-y-4 px-4 pb-4">
          <div>
            <Label>Sugerir volver en (semanas)</Label>
            <Input name="rebookWeeks" type="number" inputMode="numeric" min={0} max={52} defaultValue={s?.rebookWeeks ?? 0} />
            <p className="mt-1 text-xs text-ink/55">Ej: 3 para el semipermanente. La clienta aparece en Recordar → “Invitar a volver”. 0 = no.</p>
          </div>
          <div>
            <Label>Solo se puede empezar entre</Label>
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              <Input type="time" name="startFrom" defaultValue={s?.startFrom || ""} aria-label="Desde" />
              <span className="text-ink/50">y</span>
              <Input type="time" name="startTo" defaultValue={s?.startTo || ""} aria-label="Hasta" />
            </div>
            <p className="mt-1 text-xs text-ink/55">Ej: acrílicas solo en la mañana (9:00 a 11:00). Vacío = cualquier hora.</p>
          </div>
          <div>
            <Label>Máximo por día</Label>
            <Input name="maxPerDay" type="number" inputMode="numeric" min={0} max={50} defaultValue={s?.maxPerDay ?? 0} />
            <p className="mt-1 text-xs text-ink/55">Ej: 2 sets de acrílico por día. 0 = sin límite.</p>
          </div>
          <input type="hidden" name="hasOnlineField" value="1" />
          <label className="flex items-start gap-3 text-sm">
            <Switch name="onlineBooking" defaultChecked={s ? s.onlineBooking : true} />
            <span>
              <span className="font-medium">Reservable en línea</span>
              <span className="block text-xs text-ink/55">Apágalo si este servicio solo se agenda por WhatsApp (se ve en la página, pero no en la reserva).</span>
            </span>
          </label>
        </div>
      </details>
      <div className="flex gap-2">
        <SubmitButton className="flex-1" pendingText="Guardando…">{s ? "Guardar" : "Agregar servicio"}</SubmitButton>
        {s && (
          <SubmitButton
            variant="danger"
            formAction={deleteService}
            formNoValidate
            aria-label="Eliminar servicio"
            confirm={`¿Eliminar “${s.name}”? No se puede deshacer. Si solo quieres que no aparezca, apaga “Visible para clientas”.`}
          >
            <Trash2 />
          </SubmitButton>
        )}
      </div>
    </form>
  );
}

export default async function ServicesPage() {
  await guardPage();
  const services = await prisma.service.findMany({ orderBy: [{ isExtra: "asc" }, { sortOrder: "asc" }, { id: "asc" }] });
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
        {/* Cada servicio plegado: se ve nombre, duración y precio; se abre para editar */}
        {services.map((s) => (
          <details key={s.id} className="group rounded-3xl bg-white ring-1 ring-primary/10">
            <summary className="flex cursor-pointer list-none items-center gap-3 p-3">
              {s.image ? (
                <img src={s.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
              ) : (
                <span className="h-12 w-12 shrink-0 rounded-xl bg-primary/10" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{s.name}</span>
                <span className="block text-xs text-ink/60">
                  {formatDuration(s.durationMin)} · {s.priceFrom ? "desde " : ""}
                  {formatMoney(s.price)}
                  {s.isExtra ? " · extra" : ""}
                  {!s.active ? " · oculto" : !s.onlineBooking ? " · solo WhatsApp" : ""}
                </span>
              </span>
              <span className="text-primary transition group-open:rotate-180">▾</span>
            </summary>
            <div className="p-2 pt-0">
              <ServiceForm s={s} />
            </div>
          </details>
        ))}
      </div>
    </main>
  );
}
