import Link from "next/link";
import { ExternalLink, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/submit-button";
import { ImageField } from "@/components/image-field";
import { addGalleryImage, deleteGalleryImage, deleteTestimonial, saveTestimonial } from "../../actions";
import LandingForm from "./LandingForm";

export const dynamic = "force-dynamic";

function TestimonialForm({ t }) {
  return (
    <form action={saveTestimonial} className="card space-y-3">
      {t && <input type="hidden" name="id" value={t.id} />}
      <div>
        <Label>Nombre</Label>
        <Input name="name" defaultValue={t?.name} required placeholder="Ej: María P." />
      </div>
      <div>
        <Label>Opinión</Label>
        <Textarea name="text" defaultValue={t?.text} required rows={3} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Estrellas</Label>
          <Select name="rating" defaultValue={t?.rating ?? 5}>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>{"★".repeat(n)}</option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Orden</Label>
          <Input name="sortOrder" type="number" defaultValue={t?.sortOrder ?? 0} />
        </div>
      </div>
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-3 text-sm">
          <Switch name="active" defaultChecked={t ? t.active : true} /> Visible
        </label>
      </div>
      <div className="flex gap-2">
        <SubmitButton className="flex-1" pendingText="Guardando…">{t ? "Guardar" : "Agregar opinión"}</SubmitButton>
        {t && (
          <SubmitButton variant="danger" formAction={deleteTestimonial} formNoValidate aria-label="Eliminar">
            <Trash2 />
          </SubmitButton>
        )}
      </div>
    </form>
  );
}

export default async function PagePage({ searchParams }) {
  const tab = ["contenido", "galeria", "opiniones"].includes(searchParams?.tab) ? searchParams.tab : "contenido";
  const [s, gallery, testimonials] = await Promise.all([
    getSettings(),
    prisma.galleryImage.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    prisma.testimonial.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
  ]);
  const TABS = [
    ["contenido", "Contenido", null],
    ["galeria", "Galería", gallery.length],
    ["opiniones", "Opiniones", testimonials.length],
  ];

  return (
    <main className="px-5 pt-6">
      <div className="flex items-center justify-between">
        <h1 className="font-serif text-2xl text-primary">Página web</h1>
        <Link href="/" target="_blank" className="flex items-center gap-1 text-sm font-semibold text-primary">
          Ver página <ExternalLink className="h-4 w-4" />
        </Link>
      </div>
      <p className="mt-1 text-sm text-ink/60">Lo que ves aquí es lo que las clientas ven en la página principal. Los servicios y precios se editan en “Servicios”.</p>

      <nav className="mt-4 grid grid-cols-3 rounded-2xl bg-primary/10 p-1 text-sm font-semibold">
        {TABS.map(([key, label, count]) => (
          <Link
            key={key}
            href={`/admin/pagina?tab=${key}`}
            scroll={false}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-xl transition ${
              tab === key ? "bg-white text-primary shadow" : "text-ink/60 hover:text-ink"
            }`}
          >
            {label}
            {count != null && <span className="text-xs opacity-60">({count})</span>}
          </Link>
        ))}
      </nav>

      <div className="mt-4">
        {tab === "contenido" && <LandingForm s={s} />}

        {tab === "galeria" && (
        <div className="space-y-4">
          <form action={addGalleryImage} className="card space-y-3" key={gallery.length}>
            <ImageField name="url" label="Nueva foto" />
            <div>
              <Label>Descripción (opcional)</Label>
              <Input name="caption" placeholder="Ej: Francés con brillos" />
            </div>
            <SubmitButton className="w-full" pendingText="Agregando…">Agregar a la galería</SubmitButton>
          </form>
          <div className="grid grid-cols-2 gap-3">
            {gallery.map((g) => (
              <form key={g.id} action={deleteGalleryImage} className="relative overflow-hidden rounded-2xl ring-1 ring-primary/10">
                <input type="hidden" name="id" value={g.id} />
                <img src={g.url} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                {g.caption && <p className="truncate bg-white px-2 py-1 text-xs">{g.caption}</p>}
                <SubmitButton variant="danger" size="icon" className="absolute right-2 top-2 !h-8 !w-8" aria-label="Eliminar foto">
                  <Trash2 />
                </SubmitButton>
              </form>
            ))}
          </div>
          {gallery.length === 0 && <p className="text-center text-sm text-ink/60">Aún no hay fotos en la galería.</p>}
        </div>
        )}

        {tab === "opiniones" && (
          <div className="space-y-4">
            <TestimonialForm key={`new-${testimonials.length}`} />
            {testimonials.map((t) => (
              <TestimonialForm key={t.id} t={t} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
