import Link from "next/link";
import { CalendarDays, Clock, MapPin, MessageCircle, Sparkles, Star, UserRound } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings, waLink } from "@/lib/settings";
import { WEEKDAYS, formatDuration, formatMoney, formatTime, hhmmToMin } from "@/lib/time";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const s = await getSettings();
  const title = `${s.salonName} · ${s.tagline || "Uñas"}`;
  const description = s.welcome || `Agenda tu cita en ${s.salonName}`;
  return {
    title,
    description,
    openGraph: { title, description, type: "website", images: s.heroImage ? [s.heroImage] : [] },
  };
}

// Agrupa días consecutivos con el mismo horario: "Lun – Vie · 9:00 a. m. – 6:00 p. m."
function scheduleLines(days) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const short = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const lines = [];
  for (const wd of order) {
    const d = days.find((x) => x.weekday === wd);
    if (!d || !d.isOpen) continue;
    const hours = `${formatTime(hhmmToMin(d.start))} – ${formatTime(hhmmToMin(d.end))}`;
    const last = lines[lines.length - 1];
    if (last && last.hours === hours && last.lastIdx === order.indexOf(wd) - 1) {
      last.to = short[wd];
      last.lastIdx = order.indexOf(wd);
    } else lines.push({ from: short[wd], to: null, hours, lastIdx: order.indexOf(wd) });
  }
  return lines.map((l) => ({ label: l.to ? `${l.from} – ${l.to}` : l.from, hours: l.hours }));
}

export default async function Home() {
  const [s, services, gallery, testimonials, days] = await Promise.all([
    getSettings(),
    prisma.service.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    prisma.galleryImage.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    prisma.testimonial.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }),
    prisma.workDay.findMany(),
  ]);
  const lines = scheduleLines(days);
  const light = s.heroLightText; // true: texto blanco (fondos oscuros); false: texto oscuro (fondos claros)
  const wa = s.whatsapp ? waLink(s.whatsapp, `Hola ${s.salonName}, quisiera información.`) : null;

  return (
    <main className="pb-28 md:pb-0">
      {s.promoText && (
        <div className="bg-primary px-4 py-2 text-center text-sm font-medium text-white">
          <Sparkles className="mr-1 inline h-4 w-4" /> {s.promoText}
        </div>
      )}

      {/* Hero */}
      {/* Hero: contenido centrado en todas las pantallas; la imagen se ajusta desde su centro */}
      <section
        className={`relative isolate flex min-h-[86svh] items-center justify-center overflow-hidden md:min-h-[92vh] ${
          light ? "text-white" : "text-ink"
        } ${s.heroImage ? "" : "bg-gradient-to-br from-primary/80 to-gold/70"}`}
      >
        {s.heroImage && (
          <img src={s.heroImage} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover object-center" />
        )}
        {/* Velo suave para que el texto se lea sin tapar la imagen */}
        <div
          className={`absolute inset-0 -z-10 ${
            light
              ? "bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.45),rgba(0,0,0,0.2)_60%,rgba(0,0,0,0.35))]"
              : "bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.55),rgba(255,255,255,0.15)_65%,rgba(255,255,255,0))]"
          }`}
        />

        {/* Celular: acceso al panel arriba a la derecha */}
        <div className="absolute right-4 top-4 z-20 md:hidden">
          <AdminLink light={light} />
        </div>

        <header className="absolute inset-x-0 top-0 z-20 hidden md:block">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-8 py-6">
            <span className="font-serif text-xl font-semibold tracking-wide">{s.salonName}</span>
            <nav className="flex items-center gap-7 text-sm font-medium">
              <a href="#servicios" className="opacity-80 transition hover:opacity-100">Servicios</a>
              {gallery.length > 0 && <a href="#galeria" className="opacity-80 transition hover:opacity-100">Galería</a>}
              <a href="#contacto" className="opacity-80 transition hover:opacity-100">Contacto</a>
              <Button asChild size="sm"><Link href="/reservar">{s.ctaText}</Link></Button>
              <AdminLink light={light} />
            </nav>
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-md flex-col items-center px-6 py-20 text-center md:max-w-3xl">
          {s.logoImage ? (
            <h1 className="w-full">
              <img
                src={s.logoImage}
                alt={s.salonName}
                className={`mx-auto w-[min(92%,24rem)] md:w-[34rem] ${light ? "drop-shadow-[0_2px_14px_rgba(0,0,0,0.35)]" : ""}`}
              />
            </h1>
          ) : (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.35em] opacity-80">{s.tagline}</p>
              <h1 className="mt-3 font-serif text-5xl font-semibold leading-tight md:text-7xl">{s.salonName}</h1>
            </>
          )}
          <div className={`mt-7 h-px w-16 ${light ? "bg-white/60" : "bg-ink/30"}`} />
          <p className="mt-6 font-serif text-xl italic opacity-90 md:text-3xl">{s.heroTitle}</p>
          <p className="mx-auto mt-3 max-w-sm opacity-80 md:max-w-xl md:text-lg">{s.welcome}</p>
          <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button asChild size="lg">
              <Link href="/reservar">{s.ctaText}</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className={light ? "border-white/60 bg-white/10 text-white hover:bg-white/20" : "border-ink/25 bg-white/50 text-ink hover:bg-white/80"}
            >
              <a href="#servicios">Ver servicios</a>
            </Button>
          </div>
        </div>
      </section>

      {/* Servicios */}
      <section id="servicios" className="mx-auto max-w-md px-5 pt-14 md:max-w-6xl md:px-8 md:pt-24">
        <SectionTitle kicker="Lo que hacemos" title="Servicios" />
        {services.length === 0 && <p className="text-center text-ink/60">Pronto publicaremos nuestros servicios.</p>}
        <div className="space-y-3 md:grid md:grid-cols-2 md:gap-5 md:space-y-0 lg:grid-cols-4">
          {services.map((sv) => (
            <Link key={sv.id} href={`/reservar?servicio=${sv.id}`} className="card group flex gap-4 !p-3 transition active:scale-[0.99] md:flex-col md:gap-0 md:!p-0 md:overflow-hidden md:hover:-translate-y-1 md:hover:shadow-xl">
              {sv.image ? (
                <img src={sv.image} alt={sv.name} loading="lazy" className="h-24 w-24 shrink-0 rounded-2xl object-cover md:aspect-[4/3] md:h-auto md:w-full md:rounded-none md:transition md:duration-500 md:group-hover:scale-105" />
              ) : (
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary/50 md:aspect-[4/3] md:h-auto md:w-full md:rounded-none">
                  <Sparkles />
                </div>
              )}
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 py-0.5 md:p-5">
                <div>
                  <p className="font-semibold leading-snug">{sv.name}</p>
                  {sv.description && <p className="mt-0.5 line-clamp-2 text-sm text-ink/60">{sv.description}</p>}
                </div>
                <div className="flex items-end justify-between">
                  <span className="text-xs text-ink/50">{formatDuration(sv.durationMin)}</span>
                  <span className="font-semibold text-primary">{formatMoney(sv.price)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Cómo reservar */}
      <section className="mx-auto max-w-md px-5 pt-14 md:max-w-6xl md:px-8 md:pt-24">
        <SectionTitle kicker="Así de fácil" title="Reserva en 3 pasos" />
        <ol className="grid gap-3 md:grid-cols-3 md:gap-5">
          {[
            [Sparkles, "Elige tu servicio", "Mira precios y duración antes de reservar."],
            [CalendarDays, "Escoge día y hora", "Solo verás los horarios que de verdad están libres."],
            [MessageCircle, "Confirma por WhatsApp", s.payInfo ? "Envía el comprobante del abono y listo." : "Te confirmamos y te recordamos tu cita."],
          ].map(([Icon, title, text], i) => (
            <li key={title} className="card flex items-start gap-4 md:flex-col md:items-center md:p-8 md:text-center">
              <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
                <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">
                  {i + 1}
                </span>
              </span>
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="mt-0.5 block text-sm text-ink/60">{text}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-6 hidden justify-center md:flex">
          <Button asChild size="lg">
            <Link href="/reservar">{s.ctaText}</Link>
          </Button>
        </div>
      </section>

      {/* Galería */}
      {gallery.length > 0 && (
        <section id="galeria" className="mx-auto max-w-md px-5 pt-14 md:max-w-6xl md:px-8 md:pt-24">
          <SectionTitle kicker="Nuestro trabajo" title="Galería" />
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
            {gallery.map((g, i) => (
              <figure key={g.id} className={`group relative overflow-hidden rounded-2xl ${i % 5 === 0 ? "col-span-2 aspect-[16/10] md:col-span-1 md:aspect-square" : "aspect-square"}`}>
                <img src={g.url} alt={g.caption || "Diseño de uñas"} loading="lazy" className="h-full w-full object-cover transition duration-500 md:group-hover:scale-105" />
                {g.caption && (
                  <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/70 to-transparent p-3 text-xs text-white">{g.caption}</figcaption>
                )}
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* Testimonios */}
      {testimonials.length > 0 && (
        <section className="pt-14 md:pt-24">
          <div className="mx-auto max-w-md px-5 md:max-w-6xl md:px-8">
            <SectionTitle kicker="Opiniones" title="Clientas felices" />
          </div>
          <div className="mx-auto flex max-w-md snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 md:grid md:max-w-6xl md:grid-cols-2 md:gap-5 md:overflow-visible md:px-8 lg:grid-cols-4">
            {testimonials.map((t) => (
              <div key={t.id} className="card w-[80%] shrink-0 snap-center md:w-auto">
                <div className="flex text-gold">
                  {Array.from({ length: t.rating }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="mt-2 text-sm text-ink/80">“{t.text}”</p>
                <p className="mt-3 text-sm font-semibold text-primary">{t.name?.trim() || `Clienta de ${s.salonName}`}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Sobre nosotras */}
      {(s.aboutText || s.aboutImage) && (
        <section className="mx-auto max-w-md px-5 pt-14 md:max-w-6xl md:px-8 md:pt-24">
          <SectionTitle kicker="Conócenos" title={s.aboutTitle || "Sobre nosotras"} />
          {/* Retrato vertical con marco suave; centrado en la persona */}
          <div className="card flex flex-col items-center gap-6 !p-6 text-center md:mx-auto md:max-w-4xl md:flex-row md:gap-12 md:!p-12 md:text-left">
            {s.aboutImage && (
              <div className="w-full max-w-[18rem] shrink-0 rounded-[2rem] bg-gradient-to-br from-gold/70 to-primary/40 p-1.5 shadow-soft md:max-w-[20rem]">
                <img
                  src={s.aboutImage}
                  alt={`Equipo de ${s.salonName}`}
                  loading="lazy"
                  className="aspect-[4/5] w-full rounded-[1.7rem] border-4 border-white object-cover object-[55%_center]"
                />
              </div>
            )}
            {s.aboutText && <p className="whitespace-pre-line text-ink/80 md:text-lg md:leading-relaxed">{s.aboutText}</p>}
          </div>
        </section>
      )}

      {/* Visítanos */}
      <section id="contacto" className="mx-auto max-w-md px-5 pt-14 md:max-w-6xl md:px-8 md:pt-24">
        <SectionTitle kicker="Te esperamos" title="Visítanos" />
        <div className="card space-y-5 md:mx-auto md:max-w-3xl md:space-y-6 md:p-10">
          {lines.length > 0 && (
            <div className="flex gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div className="text-sm">
                <p className="font-semibold">Horario</p>
                {lines.map((l) => (
                  <p key={l.label} className="text-ink/70">
                    {l.label}: {l.hours}
                  </p>
                ))}
              </div>
            </div>
          )}
          {s.address && (
            <div className="flex gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div className="text-sm">
                <p className="font-semibold">Dirección</p>
                <p className="text-ink/70">{s.address}</p>
                {s.mapsUrl && (
                  <a href={s.mapsUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-semibold text-primary underline">
                    Cómo llegar
                  </a>
                )}
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {wa && (
              <Button asChild variant="outline" size="sm">
                <a href={wa}>
                  <MessageCircle /> WhatsApp
                </a>
              </Button>
            )}
            {s.instagram && (
              <Button asChild variant="outline" size="sm">
                <a href={`https://instagram.com/${s.instagram}`} target="_blank" rel="noopener noreferrer">
                  Instagram @{s.instagram}
                </a>
              </Button>
            )}
            {s.tiktok && (
              <Button asChild variant="outline" size="sm">
                <a href={`https://tiktok.com/@${s.tiktok}`} target="_blank" rel="noopener noreferrer">
                  TikTok @{s.tiktok}
                </a>
              </Button>
            )}
          </div>
        </div>
      </section>

      <footer className="mx-auto mt-12 max-w-md space-y-2 px-5 text-center text-xs text-ink/40 md:max-w-6xl md:py-10">
        <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <Link href="/terminos" className="underline-offset-2 hover:text-primary hover:underline">Términos y condiciones</Link>
          <Link href="/privacidad" className="underline-offset-2 hover:text-primary hover:underline">Política de datos personales</Link>
        </nav>
        <p>© {new Date().getFullYear()} {s.salonName}</p>
      </footer>

      {/* Barra fija */}
      <div className="fixed inset-x-0 bottom-0 z-30 md:hidden bg-gradient-to-t from-cream via-cream/95 to-transparent px-5 pb-5 pt-8">
        <div className="mx-auto flex max-w-md gap-2">
          <Button asChild size="lg" className="flex-1">
            <Link href="/reservar">{s.ctaText}</Link>
          </Button>
          {wa && (
            <Button asChild size="lg" variant="outline" className="!px-4" aria-label="WhatsApp">
              <a href={wa}>
                <MessageCircle className="!size-6" />
              </a>
            </Button>
          )}
        </div>
      </div>
    </main>
  );
}

// Botón discreto con ícono de usuario que lleva al panel de la administradora (pide clave).
function AdminLink({ light }) {
  return (
    <Link
      href="/admin"
      aria-label="Entrar al panel de administración"
      title="Panel de administración"
      className={`flex h-10 w-10 items-center justify-center rounded-full backdrop-blur transition active:scale-95 ${
        light ? "bg-white/15 text-white ring-1 ring-white/40 hover:bg-white/25" : "bg-white/60 text-ink ring-1 ring-ink/15 hover:bg-white/90"
      }`}
    >
      <UserRound className="h-5 w-5" />
    </Link>
  );
}

function SectionTitle({ kicker, title }) {
  return (
    <div className="mb-5 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold">{kicker}</p>
      <h2 className="mt-1 font-serif text-3xl text-primary">{title}</h2>
    </div>
  );
}
