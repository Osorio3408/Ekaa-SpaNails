"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ImagePlus, Loader2 } from "lucide-react";

// Sube el comprobante del abono o una foto de referencia del diseño (almacenamiento privado).
export default function UploadBox({ token, tipo, label, hint, done }) {
  const router = useRouter();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(!!done);

  async function onChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setMsg("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/cita/${token}/archivo?tipo=${tipo}`, { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo subir la imagen.");
      setOk(true);
      setMsg("¡Listo! La recibimos.");
      router.refresh();
    } catch (err) {
      setMsg(err.message);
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
          <span className="block font-semibold">{ok ? `${label} (enviada)` : label}</span>
          {hint && <span className="block text-xs text-ink/60">{ok ? "Puedes reemplazarla si te equivocaste." : hint}</span>}
        </span>
      </button>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={onChange} />
      {msg && <p className={`mt-1 text-xs ${ok ? "text-emerald-700" : "text-red-600"}`}>{msg}</p>}
    </div>
  );
}
