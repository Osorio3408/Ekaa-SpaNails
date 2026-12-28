import Link from "next/link";

// Muestra un documento legal: título, índice y secciones.
// Cada sección: { title, body: [texto | [lista de textos]] }
export function LegalDoc({ title, subtitle, updated, version, sections, other }) {
  const slug = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return (
    <main className="mx-auto max-w-2xl px-5 pb-20 pt-6 md:pt-12">
      <Link href="/" className="text-sm font-semibold text-primary">← Inicio</Link>
      <h1 className="mt-4 font-serif text-3xl text-primary md:text-4xl">{title}</h1>
      {subtitle && <p className="mt-1 text-ink/70">{subtitle}</p>}
      <p className="mt-2 text-xs text-ink/50">
        {version ? `Versión ${version} · ` : ""}Última actualización: {updated}
      </p>

      <details className="card mt-6 !p-4">
        <summary className="cursor-pointer text-sm font-semibold text-primary">Contenido</summary>
        <ol className="mt-3 space-y-1.5 text-sm">
          {sections.map((s) => (
            <li key={s.title}>
              <a href={`#${slug(s.title)}`} className="text-ink/80 underline-offset-2 hover:text-primary hover:underline">
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </details>

      <div className="mt-8 space-y-8">
        {sections.map((s) => (
          <section key={s.title} id={slug(s.title)} className="scroll-mt-6">
            <h2 className="font-serif text-xl text-ink">{s.title}</h2>
            <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-ink/80">
              {s.body.map((b, i) =>
                Array.isArray(b) ? (
                  <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-primary">
                    {b.map((li, j) => (
                      <li key={j}>{li}</li>
                    ))}
                  </ul>
                ) : (
                  <p key={i}>{b}</p>
                )
              )}
            </div>
          </section>
        ))}
      </div>

      {other && (
        <p className="mt-12 border-t border-primary/10 pt-6 text-sm text-ink/60">
          Ver también:{" "}
          <Link href={other.href} className="font-semibold text-primary underline">
            {other.label}
          </Link>
        </p>
      )}
    </main>
  );
}
