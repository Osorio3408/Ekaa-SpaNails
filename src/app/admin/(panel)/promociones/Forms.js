"use client";

import { useFormState } from "react-dom";
import { saveCoupon, savePromoSettings } from "../../actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/submit-button";

export function CouponForm({ c }) {
  const [state, action] = useFormState(saveCoupon, null);
  return (
    <form action={action} className="card space-y-3">
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <Label>Código</Label>
          <Input name="code" defaultValue={c?.code} required placeholder="PRIMERAVEZ" className="uppercase" autoCapitalize="characters" />
        </div>
        {c && <span className="chip mb-3 shrink-0 bg-primary/10 text-primary">{c.uses} uso(s)</span>}
      </div>
      <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0">
        <div>
          <Label>Descuento %</Label>
          <Input name="percent" type="number" min={0} max={100} defaultValue={c?.percent || ""} placeholder="15" />
        </div>
        <div>
          <Label>o valor fijo (COP)</Label>
          <Input name="amount" type="number" min={0} step={1000} defaultValue={c?.amount || ""} placeholder="10000" />
        </div>
        <div>
          <Label>Desde</Label>
          <Input name="validFrom" type="date" defaultValue={c?.validFrom} />
        </div>
        <div>
          <Label>Hasta</Label>
          <Input name="validTo" type="date" defaultValue={c?.validTo} />
        </div>
        <div>
          <Label>Máximo de usos</Label>
          <Input name="maxUses" type="number" min={0} defaultValue={c?.maxUses || ""} placeholder="0 = sin límite" />
        </div>
      </div>
      <label className="flex items-center gap-3 text-sm">
        <Switch name="firstVisitOnly" defaultChecked={c?.firstVisitOnly} /> Solo para la primera visita
      </label>
      <label className="flex items-center gap-3 text-sm">
        <Switch name="active" defaultChecked={c ? c.active : true} /> Activo
      </label>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-emerald-700">Guardado ✓</p>}
      <SubmitButton className="w-full" size="sm" pendingText="Guardando…">{c ? "Guardar" : "Crear cupón"}</SubmitButton>
    </form>
  );
}

export function PromoSettingsForm({ s }) {
  const [state, action] = useFormState(savePromoSettings, null);
  return (
    <form action={action} className="space-y-4">
      <section className="card space-y-3">
        <h2 className="font-semibold">Tarjeta de fidelidad</h2>
        <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3">
          <div>
            <Label>Cada</Label>
            <Input name="loyaltyEvery" type="number" min={0} max={50} defaultValue={s.loyaltyEvery || ""} placeholder="8" />
          </div>
          <div>
            <Label>citas, la siguiente tiene</Label>
            <Input name="loyaltyReward" defaultValue={s.loyaltyReward} placeholder="50 % de descuento" />
          </div>
        </div>
        <p className="text-xs text-ink/55">
          La app cuenta las citas realizadas. Te avisa en la agenda cuando a una clienta le toca el beneficio y la clienta ve su progreso en su cita. 0 = apagado.
        </p>
      </section>
      <section className="card space-y-3">
        <h2 className="font-semibold">Referidas</h2>
        <Label>Beneficio por traer una amiga</Label>
        <Input name="referralReward" defaultValue={s.referralReward} placeholder="Ambas reciben 10 % en su próxima cita" />
        <p className="text-xs text-ink/55">Cada clienta tiene su enlace de invitación. Cuando una amiga reserva con él, lo ves en la ficha de la clienta.</p>
      </section>
      <section className="card space-y-3">
        <h2 className="font-semibold">Mensaje de cumpleaños</h2>
        <Textarea
          name="birthdayMessage"
          defaultValue={s.birthdayMessage}
          rows={3}
          placeholder="¡Feliz cumpleaños, {nombre}! 🎉 Este mes tienes 15 % de descuento con el código CUMPLE."
        />
        <p className="text-xs text-ink/55">Escribe {"{nombre}"} para poner el nombre de la clienta. Lo envías desde Recordar → Cumpleaños.</p>
      </section>
      <section className="card space-y-3">
        <h2 className="font-semibold">Reseñas en Google</h2>
        <Label>Enlace para dejar reseña en tu perfil de Google</Label>
        <Input name="googleReviewUrl" type="url" defaultValue={s.googleReviewUrl} placeholder="https://g.page/r/…/review" />
        <p className="text-xs text-ink/55">
          En tu Perfil de Empresa de Google: “Pedir reseñas” → copiar enlace. Cuando una clienta deja 5 estrellas, la invitamos a copiarla también en Google.
        </p>
      </section>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-emerald-700">Guardado ✓</p>}
      <SubmitButton className="w-full" pendingText="Guardando…">Guardar promociones</SubmitButton>
    </form>
  );
}
