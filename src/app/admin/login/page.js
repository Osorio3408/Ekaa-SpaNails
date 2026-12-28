"use client";

import { useFormState } from "react-dom";
import { login } from "../actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/submit-button";

export default function LoginPage() {
  const [state, action] = useFormState(login, null);
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-5">
      <h1 className="text-center font-serif text-3xl text-primary">Panel del salón</h1>
      <form action={action} className="card mt-6 space-y-4">
        <div>
          <Label htmlFor="password">Clave</Label>
          <Input id="password" name="password" type="password" required autoFocus />
        </div>
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        <SubmitButton className="w-full" pendingText="Entrando…">Entrar</SubmitButton>
      </form>
    </main>
  );
}
