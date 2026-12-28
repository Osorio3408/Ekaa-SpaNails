"use client";

import { useState } from "react";
import { useFormState } from "react-dom";
import { Eye, EyeOff } from "lucide-react";
import { login } from "../actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/submit-button";

export default function LoginForm() {
  const [state, action] = useFormState(login, null);
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="card mt-8 space-y-4 !p-6">
      <div>
        <Label htmlFor="password">Clave</Label>
        <div className="relative">
          <Input id="password" name="password" type={show ? "text" : "password"} required autoFocus autoComplete="current-password" className="pr-12" />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-ink/50 hover:text-primary"
            aria-label={show ? "Ocultar clave" : "Mostrar clave"}
          >
            {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {state?.error && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">{state.error}</p>}
      <SubmitButton size="lg" className="w-full" pendingText="Entrando…">Entrar</SubmitButton>
    </form>
  );
}
