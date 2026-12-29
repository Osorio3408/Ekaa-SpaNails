"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ImagePlus, Loader2 } from "lucide-react";

const MAX_BYTES = 4 * 1024 * 1024;

// Las fotos del celular suelen pesar más de 4 MB: se reducen en el navegador antes de subirlas
// (máx. 2000 px, JPG). Si el navegador no puede leerla (por ejemplo HEIC en Android), se sube tal cual.
async function shrink(file) {
  if (file.size <= 1.5 * 1024 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return blob ? new File([blob], "foto.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

// Sube el comprobante del abono o una foto de referencia del diseño (almacenamiento privado).
export default function UploadBox({ token, tipo, label, hint, done }) {
  const router = useRouter();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { text, ok }
  const [ok, setOk] = useState(!!done);

  async function onChange(e) {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    setBusy(true);
    setMsg(null);
    try {
      const file = await shrink(picked);
      if (file.size > MAX_BYTES) throw new Error("La foto pesa más de 4 MB. Toma una captura de pantalla y súbela.");
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/cita/${token}/archivo?tipo=${tipo}`, { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo subir la imagen.");
      setOk(true);
      setMsg({ text: "¡Listo! La recibimos.", ok: true });
      router.refresh();
    } catch (err) {
      setMsg({ text: err.message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-primary/40 bg-white px-4 py-3 text-left text-sm transition hover:bg-primary/5 disabled:opacity-60"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : ok ? <Check className="h-4 w-4" /> : <ImagePlus className="h-4 w-4" />}
        </span>
        <span className="min-w-0">
          <span className="block font-semibold">{busy ? "Subiendo…" : ok ? `${label} (enviada)` : label}</span>
          {hint && <span className="block text-xs text-ink/60">{ok ? "Puedes reemplazarla si te equivocaste." : hint}</span>}
        </span>
      </button>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={onChange} />
      {msg && <p className={`mt-1 text-xs ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>}
    </div>
  );
}
