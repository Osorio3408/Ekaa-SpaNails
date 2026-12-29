"use client";

import { useFormState } from "react-dom";
import { changePassword } from "../../actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/submit-button";

export default function PasswordForm() {
  const [state, action] = useFormState(changePassword, null);
  return (
    <form action={action} className="space-y-3">
      <div>
        <Label htmlFor="current">Clave actual</Label>
        <Input id="current" name="current" type="password" required autoComplete="current-password" />
      </div>
      <div>
        <Label htmlFor="next">Clave nueva (mínimo 10 caracteres)</Label>
        <Input id="next" name="next" type="password" required minLength={10} autoComplete="new-password" />
      </div>
      <div>
        <Label htmlFor="confirm">Repite la clave nueva</Label>
        <Input id="confirm" name="confirm" type="password" required minLength={10} autoComplete="new-password" />
      </div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-emerald-700">Clave cambiada ✓. Los demás dispositivos deben volver a entrar.</p>}
      <SubmitButton size="sm" className="w-full" pendingText="Cambiando…">Cambiar clave</SubmitButton>
    </form>
  );
}
