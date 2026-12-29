"use client";

import { useFormState } from "react-dom";
import { saveSettings } from "../../actions";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SubmitButton } from "@/components/submit-button";
import { ImageField } from "@/components/image-field";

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
      <section id="salon" className="card scroll-mt-6 space-y-4">
        <h2 className="font-semibold">Mi salón</h2>
        <Field label="Nombre"><Input name="salonName" defaultValue={s.salonName} required /></Field>
        <Field label="Dirección"><Input name="address" defaultValue={s.address} /></Field>
        <Field label="WhatsApp del salón">
          <Input name="whatsapp" defaultValue={s.whatsapp} inputMode="tel" placeholder="300 123 4567" />
          <p className="mt-1 text-xs text-ink/55">Si escribes el celular de 10 dígitos, el 57 de Colombia se agrega solo.</p>
        </Field>
        <Field label="Datos para el abono (cuenta, llave, etc.)">
          <Textarea name="payInfo" defaultValue={s.payInfo} rows={3} placeholder={"Bancolombia ahorros 000-000000-00\nLlave: 3001234567"} />
          <p className="mt-1 text-xs text-ink/55">Una cuenta o llave por línea: la clienta podrá copiar cada una con un toque.</p>
        </Field>
        <ImageField name="payQrImage" label="Código QR de pago (Nequi, Daviplata o Bre-B, opcional)" defaultValue={s.payQrImage} preview="contain" />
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
        <Field label="Minutos de limpieza entre citas">
          <Input type="number" min={0} max={60} step={5} name="bufferMin" defaultValue={s.bufferMin} />
          <p className="mt-1 text-xs text-ink/55">Se apartan solos después de cada cita. No se cobran ni la clienta los ve como parte del servicio. 0 = sin limpieza.</p>
        </Field>
        <label className="flex items-center justify-between gap-3 text-sm">
          No atender en festivos de Colombia
          <Switch name="closeOnHolidays" defaultChecked={s.closeOnHolidays} />
        </label>
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">Protección de la agenda</h2>
        <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0">
          <Field label="Citas sin confirmar por celular">
            <Input type="number" min={0} max={10} name="maxPendingPerPhone" defaultValue={s.maxPendingPerPhone} />
          </Field>
          <Field label="Reprogramaciones desde el enlace">
            <Input type="number" min={0} max={10} name="maxReschedules" defaultValue={s.maxReschedules} />
          </Field>
          <Field label="Inasistencias para pedir WhatsApp">
            <Input type="number" min={0} max={10} name="noShowBlockCount" defaultValue={s.noShowBlockCount} />
          </Field>
        </div>
        <label className="flex items-start justify-between gap-3 text-sm">
          <span>
            Liberar sola la cita si no llega el abono
            <span className="block text-xs text-ink/55">Pasadas las “horas para enviar comprobante” (abajo), la cita pendiente se cancela y el horario vuelve a quedar libre.</span>
          </span>
          <Switch name="autoExpirePending" defaultChecked={s.autoExpirePending} />
        </label>
        <p className="text-xs text-ink/55">0 en cualquiera de los números = sin límite (o, en reprogramaciones, no se permite reprogramar desde el enlace).</p>
      </section>

      <section id="legales" className="card scroll-mt-6 space-y-4">
        <div>
          <h2 className="font-semibold">Datos legales y reglas de las citas</h2>
          <p className="mt-1 text-xs text-ink/50">
            Aparecen en los{" "}
            <a href="/terminos" target="_blank" className="font-semibold text-primary underline">Términos</a> y en la{" "}
            <a href="/privacidad" target="_blank" className="font-semibold text-primary underline">Política de datos</a>. La ley exige
            identificar al responsable: llena el titular, el documento y el correo.
          </p>
        </div>
        <Field label="Titular del negocio (nombre completo o razón social)">
          <Input name="legalName" defaultValue={s.legalName} placeholder="Ej: Angie Aguirre" />
        </Field>
        <Field label="Documento (C.C. o NIT)">
          <Input name="legalId" defaultValue={s.legalId} placeholder="Ej: C.C. 1.000.000.000 o NIT 900.000.000-0" />
        </Field>
        <Field label="Correo para reclamos y datos personales">
          <Input type="email" name="legalEmail" defaultValue={s.legalEmail} placeholder="contacto@..." />
        </Field>
        <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0">
          <Field label="Valor del abono (COP, 0 = variable)">
            <Input type="number" min={0} step={1000} name="depositAmount" defaultValue={s.depositAmount} />
          </Field>
          <Field label="Horas para enviar comprobante">
            <Input type="number" min={1} name="proofHours" defaultValue={s.proofHours} />
          </Field>
          <Field label="Tolerancia por llegada tarde (min)">
            <Input type="number" min={0} name="lateToleranceMin" defaultValue={s.lateToleranceMin} />
          </Field>
          <Field label="Retraso que cuenta como inasistencia (min)">
            <Input type="number" min={1} name="noShowMin" defaultValue={s.noShowMin} />
          </Field>
          <Field label="Días de garantía">
            <Input type="number" min={1} name="warrantyDays" defaultValue={s.warrantyDays} />
          </Field>
        </div>
        <p className="text-xs text-ink/50">
          La anticipación para cancelar o reprogramar se cambia arriba, en “Cancelación permitida hasta”.
        </p>
      </section>

      {/* Botón fijo abajo (encima del menú): el resultado se ve sin bajar hasta el final */}
      <div className="sticky bottom-24 z-10 space-y-2 rounded-2xl bg-cream/95 p-2 shadow-soft backdrop-blur md:bottom-4">
        {state?.error && <p className="px-2 text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p className="px-2 text-sm font-semibold text-emerald-700">Cambios guardados ✓</p>}
        <SubmitButton className="w-full" pendingText="Guardando…">Guardar ajustes</SubmitButton>
      </div>
    </form>
  );
}
