"use client";

import { useId, useState } from "react";
import { ImagePlus, Link2, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,image/svg+xml,.svg,.heic";
const MAX_BYTES = 4 * 1024 * 1024;

// El servidor convierte todo a WebP con buena calidad. Aquí solo se reduce la foto si pesa
// más de 4 MB (límite de subida), a 2400 px y JPEG 0.92, para no perder calidad dos veces.
async function prepare(file) {
  if (file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
    return new File([file], file.name, { type: "image/svg+xml" });
  }
  if (file.size <= MAX_BYTES) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.92));
    return blob ? new File([blob], "foto.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export function ImageField({ name, defaultValue = "", label = "Imagen", onChange, preview = "cover" }) {
  const inputId = useId();
  const [url, setUrl] = useState(defaultValue || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showUrl, setShowUrl] = useState(false);

  function set(v) {
    setUrl(v);
    onChange?.(v);
  }

  async function onFile(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setBusy(true);
    setError("");
    try {
      const ready = await prepare(f);
      const fd = new FormData();
      fd.set("file", ready);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo subir la imagen.");
      set(data.url);
    } catch (err) {
      setError(err.message || "No se pudo subir la imagen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-ink/75">{label}</span>
      <input type="hidden" name={name} value={url} />
      <div className="flex items-center gap-3">
        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary/10 ring-1 ring-primary/15">
          {url ? (
            <img src={url} alt="" className={cn("h-full w-full", preview === "contain" ? "object-contain p-1" : "object-cover")} />
          ) : (
            <ImagePlus className="h-6 w-6 text-primary/50" />
          )}
          {busy && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/70">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {/* Un <label> abre el selector de archivos de forma nativa (más confiable en celulares que un click programado). */}
          <label
            htmlFor={inputId}
            className={cn(
              "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-primary/30 bg-white px-4 text-sm font-semibold text-primary transition hover:bg-primary/5 active:scale-[0.98]",
              busy && "pointer-events-none opacity-50"
            )}
          >
            {busy ? "Subiendo…" : url ? "Cambiar" : "Subir imagen"}
          </label>
          {url && (
            <Button type="button" variant="danger" size="sm" onClick={() => set("")} aria-label="Quitar imagen">
              <Trash2 />
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowUrl((v) => !v)} aria-label="Usar enlace">
            <Link2 />
          </Button>
        </div>
      </div>
      <input id={inputId} type="file" accept={ACCEPT} className="sr-only" onChange={onFile} disabled={busy} />
      {showUrl && <Input className="mt-2" placeholder="https://..." value={url} onChange={(e) => set(e.target.value)} />}
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
      {url && !busy && <p className="mt-1 text-xs text-ink/50">Recuerda tocar “Guardar” para aplicar el cambio.</p>}
    </div>
  );
}
