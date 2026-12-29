"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

// Galería de la página principal con visor a pantalla completa (deslizar o flechas).
export default function Gallery({ images }) {
  const [open, setOpen] = useState(-1);
  const [touchX, setTouchX] = useState(null);
  const n = images.length;
  const go = useCallback((d) => setOpen((i) => (i + d + n) % n), [n]);

  useEffect(() => {
    if (open < 0) return;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(-1);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, go]);

  const current = open >= 0 ? images[open] : null;

  return (
    <>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
        {images.map((g, i) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setOpen(i)}
            aria-label={`Ver foto ${i + 1}${g.caption ? `: ${g.caption}` : ""}`}
            className={`group relative overflow-hidden rounded-2xl ${i % 5 === 0 ? "col-span-2 aspect-[16/10] md:col-span-1 md:aspect-square" : "aspect-square"}`}
          >
            <img src={g.url} alt={g.caption || "Diseño de uñas"} loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 md:group-hover:scale-105" />
            {g.caption && (
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/70 to-transparent p-3 text-left text-xs text-white">{g.caption}</span>
            )}
          </button>
        ))}
      </div>

      {current && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Foto de la galería"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90"
          onClick={() => setOpen(-1)}
          onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchX == null) return;
            const dx = e.changedTouches[0].clientX - touchX;
            if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
            setTouchX(null);
          }}
        >
          <figure className="max-h-full max-w-full p-4" onClick={(e) => e.stopPropagation()}>
            <img src={current.url} alt={current.caption || "Diseño de uñas"} className="mx-auto max-h-[80svh] w-auto rounded-2xl object-contain" />
            <figcaption className="mt-3 text-center text-sm text-white/80">
              {current.caption ? `${current.caption} · ` : ""}
              {open + 1} / {n}
            </figcaption>
          </figure>
          <button type="button" onClick={() => setOpen(-1)} aria-label="Cerrar" className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white">
            <X />
          </button>
          {n > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  go(-1);
                }}
                aria-label="Foto anterior"
                className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white md:flex"
              >
                <ChevronLeft />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  go(1);
                }}
                aria-label="Foto siguiente"
                className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white md:flex"
              >
                <ChevronRight />
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
