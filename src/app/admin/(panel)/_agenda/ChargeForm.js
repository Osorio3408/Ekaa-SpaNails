"use client";

import { useEffect, useRef, useState } from "react";
import { useFormState } from "react-dom";
import { Plus } from "lucide-react";
import { addCharge } from "../../actions";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/submit-button";

const QUICK = ["Pegar uña", "Decoración extra", "Retiro de material", "Diseño adicional"];

// Agregar un cobro adicional a la cita (lo que se hizo de más durante el servicio)
export default function ChargeForm({ id }) {
  const [state, action] = useFormState(addCharge, null);
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const form = useRef(null);

  useEffect(() => {
    if (state?.ok) {
      form.current?.reset();
      setLabel("");
      setOpen(false);
    }
  }, [state]);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1 text-xs font-semibold text-primary">
        <Plus className="h-3.5 w-3.5" /> Agregar cobro adicional
      </button>
    );
  }

  return (
    <form ref={form} action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-1.5">
        {QUICK.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => setLabel(q)}
            className={`rounded-full px-2.5 py-1 text-xs ring-1 transition ${label === q ? "bg-primary text-white ring-primary" : "bg-white text-ink/70 ring-primary/20"}`}
          >
            {q}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          name="label"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Qué se cobró (ej: Pegar 2 uñas)"
          maxLength={80}
          required
          className="!h-9 min-w-0 flex-1 !px-3 text-sm"
        />
        <Input name="amount" type="number" inputMode="numeric" step={500} placeholder="Valor" required className="!h-9 !w-28 !px-3 text-sm" />
      </div>
      <p className="text-[11px] text-ink/55">Usa un valor negativo para una rebaja o ajuste.</p>
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
      <div className="flex gap-2">
        <SubmitButton size="xs" pendingText="Guardando…">Agregar</SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-ink/60">
          Cancelar
        </button>
      </div>
    </form>
  );
}
