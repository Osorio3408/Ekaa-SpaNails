"use client";

import { useFormState } from "react-dom";
import { saveSettings } from "../../actions";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SubmitButton } from "@/components/submit-button";

const Field = ({ label, children }) => (
  <div>
    <Label>{label}</Label>
    {children}
  </div>
);

export default function SettingsForm({ s }) {
  const [state, action] = useFormState(saveSettings, null);
  return (
    <form action={action} className="mt-4 space-y-6">
      <section className="card space-y-4">
        <h2 className="font-semibold">Mi salón</h2>
        <Field label="Nombre"><Input name="salonName" defaultValue={s.salonName} required /></Field>
        <Field label="Dirección"><Input name="address" defaultValue={s.address} /></Field>
        <Field label="WhatsApp (con 57, ej: 573001234567)">
          <Input name="whatsapp" defaultValue={s.whatsapp} inputMode="tel" />
        </Field>
        <Field label="Datos para el anticipo (cuenta, llave, etc.)">
          <Textarea name="payInfo" defaultValue={s.payInfo} rows={3} placeholder={"Bancolombia ahorros 000-000000-00\nLlave: 3001234567"} />
        </Field>
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">Colores</h2>
        <div className="grid grid-cols-2 gap-3">
          {[
            ["primaryColor", "Principal"],
            ["accentColor", "Dorado / acento"],
            ["bgColor", "Fondo"],
            ["inkColor", "Texto"],
          ].map(([k, l]) => (
            <Field key={k} label={l}>
              <input type="color" name={k} defaultValue={s[k]} className="h-12 w-full rounded-2xl border border-input bg-white p-1" />
            </Field>
          ))}
        </div>
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">Reglas de reserva</h2>
        <Field label="Anticipación mínima para reservar (horas)">
          <Input type="number" min={0} name="minNoticeHours" defaultValue={s.minNoticeHours} />
        </Field>
        <Field label="Hasta cuántos días adelante se puede reservar">
          <Input type="number" min={1} max={365} name="maxAdvanceDays" defaultValue={s.maxAdvanceDays} />
        </Field>
        <Field label="Intervalo entre horarios">
          <Select name="slotStepMin" defaultValue={s.slotStepMin}>
            <option value={15}>Cada 15 min</option>
            <option value={30}>Cada 30 min</option>
            <option value={60}>Cada hora</option>
          </Select>
        </Field>
        <Field label="Cancelación permitida hasta (horas antes)">
          <Input type="number" min={0} name="cancelLimitHrs" defaultValue={s.cancelLimitHrs} />
        </Field>
        <label className="flex items-center justify-between gap-3 text-sm">
          No atender en festivos de Colombia
          <Switch name="closeOnHolidays" defaultChecked={s.closeOnHolidays} />
        </label>
      </section>

      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-emerald-700">Cambios guardados ✓</p>}
      <SubmitButton className="w-full" pendingText="Guardando…">Guardar ajustes</SubmitButton>
    </form>
  );
}
