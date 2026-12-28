"use client";

import { useFormState } from "react-dom";
import { saveLanding } from "../../actions";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/submit-button";
import { ImageField } from "@/components/image-field";

const Field = ({ label, children, hint }) => (
  <div>
    <Label>{label}</Label>
    {children}
    {hint && <p className="mt-1 text-xs text-ink/50">{hint}</p>}
  </div>
);

export default function LandingForm({ s }) {
  const [state, action] = useFormState(saveLanding, null);
  return (
    <form action={action} className="space-y-5">
      <section className="card space-y-4">
        <h2 className="font-semibold">Portada</h2>
        <ImageField name="heroImage" label="Imagen de fondo de la portada" defaultValue={s.heroImage} />
        <Field label="Color del texto sobre la portada" hint="Elige “oscuro” si tu fondo es claro (como el gris perla de EKAA).">
          <Select name="heroTone" defaultValue={s.heroLightText ? "light" : "dark"}>
            <option value="dark">Oscuro (para fondos claros)</option>
            <option value="light">Blanco (para fondos oscuros o fotos)</option>
          </Select>
        </Field>
        <ImageField name="logoImage" label="Logo de la portada" defaultValue={s.logoImage} preview="contain" />
        <p className="-mt-2 text-xs text-ink/50">
          Si hay logo, reemplaza el nombre escrito. Usa la versión que contraste con el fondo: logo oscuro con texto oscuro, logo blanco con texto blanco.
        </p>
        <Field label="Subtítulo pequeño"><Input name="tagline" defaultValue={s.tagline} /></Field>
        <Field label="Frase destacada"><Input name="heroTitle" defaultValue={s.heroTitle} /></Field>
        <Field label="Mensaje de bienvenida"><Textarea name="welcome" defaultValue={s.welcome} rows={2} /></Field>
        <Field label="Texto del botón principal"><Input name="ctaText" defaultValue={s.ctaText} /></Field>
        <Field label="Promoción (franja superior)" hint="Déjalo vacío para ocultar la franja.">
          <Input name="promoText" defaultValue={s.promoText} placeholder="Ej: 20% de descuento en tu primera visita" />
        </Field>
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">Sobre nosotras</h2>
        <Field label="Título"><Input name="aboutTitle" defaultValue={s.aboutTitle} /></Field>
        <Field label="Texto"><Textarea name="aboutText" defaultValue={s.aboutText} rows={5} /></Field>
        <ImageField name="aboutImage" label="Foto" defaultValue={s.aboutImage} />
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">Redes y ubicación</h2>
        <Field label="Instagram (usuario)"><Input name="instagram" defaultValue={s.instagram} placeholder="mi_salon" /></Field>
        <Field label="TikTok (usuario)"><Input name="tiktok" defaultValue={s.tiktok} /></Field>
        <Field label="Enlace de Google Maps" hint="En Google Maps: Compartir → Copiar enlace.">
          <Input name="mapsUrl" defaultValue={s.mapsUrl} placeholder="https://maps.app.goo.gl/..." />
        </Field>
        <p className="text-xs text-ink/50">La dirección, el WhatsApp y los colores se editan en Ajustes.</p>
      </section>

      {state?.ok && <p className="text-sm text-emerald-700">Cambios guardados ✓</p>}
      <SubmitButton className="w-full" pendingText="Guardando…">Guardar página</SubmitButton>
    </form>
  );
}
