"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, Loader2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const LABELS = ["", "No me gustó", "Podría mejorar", "Bien", "¡Me encantó!", "¡Excelente, 10/10!"];

export default function ReviewForm({ token, salonName, googleReviewUrl = "" }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!rating) return setError("Elige de 1 a 5 estrellas.");
    setBusy(true);
    setError("");
    const res = await fetch("/api/resenas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, rating, text, name, website }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok || res.status === 409) return setDone(true);
    setError(data.error || "No se pudo enviar. Intenta de nuevo.");
  }

  if (done) {
    return (
      <div className="mt-2 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary text-white shadow-soft">
          <Heart className="h-7 w-7 fill-current" />
        </div>
        <h2 className="mt-4 font-serif text-3xl">¡Gracias por tu reseña!</h2>
        <p className="mt-2 text-sm text-ink/60">Nos alegra mucho que nos hayas elegido. Te esperamos pronto en {salonName}.</p>
        {rating >= 5 && googleReviewUrl && (
          <div className="mt-5 rounded-3xl bg-white p-4 text-sm ring-1 ring-primary/15">
            <p className="font-semibold">¿Nos ayudas con un minuto más?</p>
            <p className="mt-1 text-ink/60">Copia tu reseña y publícala en Google. Así más clientas nos encuentran.</p>
            <Button asChild variant="outline" className="mt-3 w-full">
              <a
                href={googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => navigator.clipboard?.writeText(text).catch(() => {})}
              >
                <Star className="fill-gold text-gold" /> Publicar en Google
              </a>
            </Button>
          </div>
        )}
        <div className="mt-6 flex flex-col gap-3">
          <Button asChild size="lg">
            <Link href="/reservar">Reservar mi próxima cita</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/">Ir al inicio</Link>
          </Button>
        </div>
      </div>
    );
  }

  const shown = hover || rating;
  return (
    <form onSubmit={submit} className="card mt-6 space-y-5 !p-6">
      {/* Estrellas grandes, fáciles de tocar */}
      <fieldset>
        <legend className="sr-only">Calificación</legend>
        <div className="flex justify-center gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => {
                setRating(n);
                setError("");
              }}
              onMouseEnter={() => setHover(n)}
              aria-label={`${n} ${n === 1 ? "estrella" : "estrellas"}`}
              aria-pressed={rating === n}
              className="rounded-full p-1.5 transition active:scale-90"
            >
              <Star className={`h-10 w-10 transition ${n <= shown ? "fill-gold text-gold" : "text-ink/20"}`} strokeWidth={1.5} />
            </button>
          ))}
        </div>
        <p className={`mt-1 h-5 text-center text-sm font-semibold ${shown ? "text-primary" : "text-ink/55"}`}>
          {shown ? LABELS[shown] : "Toca las estrellas"}
        </p>
      </fieldset>

      <div>
        <Label htmlFor="text">Cuéntanos tu experiencia</Label>
        <Textarea
          id="text"
          rows={4}
          maxLength={400}
          value={text}
          onChange={(e) => setText(e.target.value)}
          required
          placeholder="¿Qué te gustó? ¿Cómo te sentiste con el resultado?"
        />
        <p className="mt-1 text-right text-xs text-ink/55">{text.length}/400</p>
      </div>

      <div>
        <Label htmlFor="name">Tu nombre (opcional)</Label>
        <Input id="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Laura M." autoComplete="given-name" />
        <p className="mt-1 text-xs text-ink/60">Si lo dejas vacío, aparecerá como “Clienta de {salonName}”.</p>
      </div>

      <input type="text" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" />

      {error && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">{error}</p>}
      <Button size="lg" className="w-full" disabled={busy}>
        {busy && <Loader2 className="animate-spin" />}
        {busy ? "Enviando…" : "Enviar reseña"}
      </Button>
      <p className="text-center text-xs text-ink/60">
        Tu reseña podrá publicarse en nuestra página. Ver la{" "}
        <a href="/privacidad" target="_blank" rel="noopener noreferrer" className="underline">
          Política de datos
        </a>
        .
      </p>
    </form>
  );
}
