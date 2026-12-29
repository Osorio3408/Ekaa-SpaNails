"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

// Copia al portapapeles. Si el navegador no lo permite, usa el método antiguo y,
// si tampoco funciona, avisa para copiar a mano.
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

// Copia los datos del abono para pegarlos en la app del banco.
// `small`: botón solo con icono, para copiar una línea (p. ej. el número de cuenta).
export default function CopyButton({ text, small = false }) {
  const [state, setState] = useState(""); // "", "ok", "fail"
  async function copy() {
    setState((await copyText(text)) ? "ok" : "fail");
    setTimeout(() => setState(""), 2500);
  }
  const label = state === "ok" ? "Copiado" : state === "fail" ? "Mantén presionado el texto para copiar" : null;
  if (small) {
    return (
      <button
        type="button"
        onClick={copy}
        aria-label={label || `Copiar ${text}`}
        title={label || "Copiar"}
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-primary transition hover:bg-primary/10 active:scale-95"
      >
        {state === "ok" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary/10 px-3 text-xs font-semibold text-primary transition active:scale-95"
    >
      {state === "ok" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {state === "ok" ? "Copiado" : state === "fail" ? "Copia a mano" : "Copiar datos"}
    </button>
  );
}
