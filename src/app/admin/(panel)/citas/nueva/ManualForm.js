"use client";

import { useFormState } from "react-dom";
import { createManualAppointment } from "../../../actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/submit-button";

export default function ManualForm({ services, date }) {
  const [state, action] = useFormState(createManualAppointment, null);
  return (
    <form action={action} className="card mt-4 space-y-4">
      <div>
        <Label>Servicio</Label>
        <Select name="serviceId" required>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.durationMin} min)
            </option>
          ))}
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0">
        <div>
          <Label>Fecha</Label>
          <Input type="date" name="date" defaultValue={date} required />
        </div>
        <div>
          <Label>Hora</Label>
          <Input type="time" name="time" defaultValue="09:00" step={900} required />
        </div>
      </div>
      <div>
        <Label>Nombre</Label>
        <Input name="name" required />
      </div>
      <div>
        <Label>Celular</Label>
        <Input name="phone" type="tel" inputMode="tel" required />
      </div>
      <div>
        <Label>Notas</Label>
        <Input name="notes" />
      </div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <SubmitButton className="w-full" pendingText="Guardando…">Guardar cita</SubmitButton>
    </form>
  );
}
