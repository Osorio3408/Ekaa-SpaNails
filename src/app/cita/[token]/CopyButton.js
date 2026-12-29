"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

// Copia los datos del abono para pegarlos en la app del banco.
// `small`: botón solo con icono, para copiar una línea (p. ej. el número de cuenta).
export default function CopyButton({ text, small = false }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }
  if (small) {
    return (
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copiado" : `Copiar ${text}`}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-primary transition hover:bg-primary/10 active:scale-95"
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary/10 px-3 text-xs font-semibold text-primary transition active:scale-95"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copiado" : "Copiar datos"}
    </button>
  );
}
