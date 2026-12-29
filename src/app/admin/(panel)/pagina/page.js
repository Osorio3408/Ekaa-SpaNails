import { guardPage } from "@/lib/auth";
import Link from "next/link";
import { ExternalLink, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatDateShort, localParts } from "@/lib/time";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/submit-button";
import { ImageField } from "@/components/image-field";
import { addGalleryImage, deleteFaq, deleteGalleryImage, deleteTestimonial, saveFaq, saveTestimonial, seedFaqs } from "../../actions";
import LandingForm from "./LandingForm";

export const dynamic = "force-dynamic";

function TestimonialForm({ t, salonName }) {
  const fromClient = t?.source === "cliente";
  const pending = fromClient && !t.active;
  return (
    <form action={saveTestimonial} className={`card space-y-3 ${pending ? "ring-2 ring-amber-300" : ""}`}>
      {t && <input type="hidden" name="id" value={t.id} />}
      {fromClient && (
        <div className="flex flex-wrap items-center gap-2">
          <span className={`chip ${pending ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
            {pending ? "Nueva · sin publicar" : "Publicada"}
          </span>
          <span className="text-xs text-ink/50">
            Enviada por una clienta el {formatDateShort(localParts(t.createdAt).dateStr)}
            {t.clientName ? ` · cita de ${t.clientName}` : ""}
          </span>
        </div>
      )}
      {pending && (
        <p className="rounded-2xl bg-amber-50 p-3 text-xs text-amber-900">
          Para publicarla, activa <b>Visible</b> y toca <b>Guardar</b>. Puedes corregir errores de ortografía, pero no cambies el sentido de la opinión.
        </p>
      )}
      <div>
        <Label>Nombre {fromClient ? "(opcional)" : ""}</Label>
        <Input name="name" defaultValue={t?.name} placeholder={fromClient ? `Vacío = “Clienta de ${salonName}”` : "Ej: María P."} />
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
          <SubmitButton variant="danger" formAction={deleteTestimonial} formNoValidate aria-label="Eliminar" confirm="¿Eliminar esta opinión? No se puede deshacer. Para no mostrarla, basta con dejarla oculta.">
            <Trash2 />
          </SubmitButton>
        )}
      </div>
    </form>
  );
}

function FaqForm({ f }) {
  return (
    <form action={saveFaq} className="card space-y-3">
      {f && <input type="hidden" name="id" value={f.id} />}
      <div>
        <Label>Pregunta</Label>
        <Input name="question" defaultValue={f?.question} required placeholder="¿Hacen retiro de uñas de otro salón?" />
      </div>
      <div>
        <Label>Respuesta</Label>
        <Textarea name="answer" defaultValue={f?.answer} required rows={3} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <label className="flex items-center gap-3 text-sm">
          <Switch name="active" defaultChecked={f ? f.active : true} /> Visible
        </label>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-ink/60">Orden</span>
          <Input name="sortOrder" type="number" defaultValue={f?.sortOrder ?? 0} className="!h-10 !w-16 !px-2 text-center" />
        </div>
      </div>
      <div className="flex gap-2">
        <SubmitButton className="flex-1" size="sm" pendingText="Guardando…">{f ? "Guardar" : "Agregar pregunta"}</SubmitButton>
        {f && (
          <SubmitButton variant="danger" size="sm" formAction={deleteFaq} formNoValidate aria-label="Eliminar" confirm="¿Eliminar esta pregunta?">
            <Trash2 />
          </SubmitButton>
        )}
      </div>
    </form>
  );
}

export default async function PagePage({ searchParams }) {
  await guardPage();
  const tab = ["contenido", "galeria", "opiniones", "preguntas"].includes(searchParams?.tab) ? searchParams.tab : "contenido";
  const [s, gallery, testimonials, faqs] = await Promise.all([
    getSettings(),
    prisma.galleryImage.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    prisma.testimonial.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    prisma.faq.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
  ]);
  // Nombre de la clienta de la cita, para que la administradora sepa de quién es cada reseña
  const apptIds = testimonials.map((t) => t.appointmentId).filter(Boolean);
  const appts = apptIds.length
    ? await prisma.appointment.findMany({ where: { id: { in: apptIds } }, select: { id: true, clientName: true } })
    : [];
  const clientById = Object.fromEntries(appts.map((a) => [a.id, a.clientName]));
  for (const t of testimonials) t.clientName = t.appointmentId ? clientById[t.appointmentId] : "";

  const pendingReviews = testimonials.filter((t) => t.source === "cliente" && !t.active);
  const otherReviews = testimonials.filter((t) => !(t.source === "cliente" && !t.active));
  const TABS = [
    ["contenido", "Contenido", null],
    ["galeria", "Galería", gallery.length],
    ["opiniones", "Opiniones", testimonials.length, pendingReviews.length],
    ["preguntas", "Preguntas", faqs.length],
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

      <nav className="-mx-5 mt-4 flex gap-1 overflow-x-auto px-5 text-sm font-semibold sm:mx-0 sm:grid sm:grid-cols-4 sm:rounded-2xl sm:bg-primary/10 sm:p-1">
        {TABS.map(([key, label, count, alert]) => (
          <Link
            key={key}
            href={`/admin/pagina?tab=${key}`}
            scroll={false}
            className={`flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 transition ${
              tab === key ? "bg-white text-primary shadow ring-1 ring-primary/10 sm:ring-0" : "bg-primary/5 text-ink/60 hover:text-ink sm:bg-transparent"
            }`}
          >
            {label}
            {alert ? (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 text-[11px] font-bold text-white" title="Reseñas nuevas">
                {alert}
              </span>
            ) : (
              count != null && <span className="text-xs opacity-60">({count})</span>
            )}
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
                <SubmitButton variant="danger" size="icon" className="absolute right-2 top-2 !h-9 !w-9" aria-label="Eliminar foto" confirm="¿Eliminar esta foto de la galería?">
                  <Trash2 />
                </SubmitButton>
              </form>
            ))}
          </div>
          {gallery.length === 0 && <p className="text-center text-sm text-ink/60">Aún no hay fotos en la galería.</p>}
        </div>
        )}

        {tab === "preguntas" && (
          <div className="space-y-4">
            <p className="text-sm text-ink/60">Aparecen en la página principal. Responder aquí lo que siempre te preguntan ahorra mensajes de WhatsApp.</p>
            {faqs.length === 0 && (
              <form action={seedFaqs}>
                <SubmitButton variant="outline" className="w-full" pendingText="Agregando…">Agregar 6 preguntas sugeridas</SubmitButton>
              </form>
            )}
            <details>
              <summary className="flex h-12 cursor-pointer list-none items-center justify-center rounded-2xl border border-dashed border-primary/30 text-sm font-semibold text-primary">
                + Nueva pregunta
              </summary>
              <div className="mt-3">
                <FaqForm key={`new-${faqs.length}`} />
              </div>
            </details>
            {faqs.map((f) => (
              <FaqForm key={f.id} f={f} />
            ))}
          </div>
        )}

        {tab === "opiniones" && (
          <div className="space-y-4">
            <p className="rounded-2xl bg-gold/10 p-3 text-sm text-ink/70">
              Para pedir una reseña, ve a la <Link href="/admin" className="font-semibold text-primary underline">Agenda</Link>: en cada cita realizada
              aparecen los botones “Copiar enlace” y “Enviar por WhatsApp”. Las reseñas llegan aquí ocultas hasta que las publiques.
            </p>
            {pendingReviews.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-[0.15em] text-amber-800">Por revisar ({pendingReviews.length})</h2>
                {pendingReviews.map((t) => (
                  <TestimonialForm key={t.id} t={t} salonName={s.salonName} />
                ))}
              </section>
            )}
            <details className="group">
              <summary className="flex h-12 cursor-pointer list-none items-center justify-center rounded-2xl border border-dashed border-primary/30 text-sm font-semibold text-primary">
                + Escribir una opinión a mano
              </summary>
              <div className="mt-3">
                <TestimonialForm key={`new-${testimonials.length}`} salonName={s.salonName} />
              </div>
            </details>
            {otherReviews.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-[0.15em] text-ink/50">Todas las opiniones</h2>
                {otherReviews.map((t) => (
                  <TestimonialForm key={t.id} t={t} salonName={s.salonName} />
                ))}
              </section>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
