import { guardPage } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Gift, MessageCircle, Star, Trash2, UserPlus } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings, waLink } from "@/lib/settings";
import { siteUrl } from "@/lib/site";
import { ensureProfile, isAnon } from "@/lib/clients";
import { formatDateShort, formatMoney, formatTime, localParts } from "@/lib/time";
import { deleteClientData, saveClientProfile } from "../../../actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/submit-button";
import { STATUS } from "../../_agenda/AppointmentCard";

export const dynamic = "force-dynamic";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export default async function ClientProfilePage({ params }) {
  await guardPage();
  const phone = decodeURIComponent(params.phone);
  if (isAnon(phone)) notFound();
  const appts = await prisma.appointment.findMany({ where: { phone }, orderBy: { start: "desc" } });
  if (!appts.length) notFound();
  const [s, profile, reviews, referred] = await Promise.all([
    getSettings(),
    ensureProfile(phone),
    prisma.testimonial.findMany({ where: { appointmentId: { in: appts.map((a) => a.id) } } }),
    prisma.appointment.findMany({ where: { referredBy: phone }, select: { clientName: true, phone: true }, distinct: ["phone"] }),
  ]);
  const name = appts[0].clientName;
  const done = appts.filter((a) => a.status === "DONE");
  const spent = done.reduce((t, a) => t + a.price, 0);
  const noShows = appts.filter((a) => a.status === "NOSHOW").length;
  const [bMonth, bDay] = (profile?.birthday || "").split("-");
  const base = siteUrl();
  const refLink = `${base}/reservar?ref=${profile?.refCode}`;
  const loyaltyLeft = s.loyaltyEvery > 0 ? s.loyaltyEvery - (done.length % s.loyaltyEvery) : null;

  return (
    <main className="px-5 pt-6">
      <Link href="/admin/clientas" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
        <ArrowLeft className="h-4 w-4" /> Clientas
      </Link>

      <div className="mt-3 flex items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary/10 font-serif text-2xl text-primary">
          {name.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 className="truncate font-serif text-2xl">{name}</h1>
          <p className="text-sm text-ink/60">+{phone}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="card !p-3">
          <p className="font-serif text-xl">{done.length}</p>
          <p className="text-[11px] text-ink/60">visitas</p>
        </div>
        <div className="card !p-3">
          <p className="font-serif text-xl">{formatMoney(spent)}</p>
          <p className="text-[11px] text-ink/60">gastado</p>
        </div>
        <div className={`card !p-3 ${noShows >= 2 ? "!ring-red-200" : ""}`}>
          <p className={`font-serif text-xl ${noShows ? "text-red-600" : ""}`}>{noShows}</p>
          <p className="text-[11px] text-ink/60">inasistencias</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild size="sm">
          <a href={waLink(phone, `Hola ${name.split(" ")[0]}, te escribimos de ${s.salonName}.`)}>
            <MessageCircle /> WhatsApp
          </a>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link href={`/admin/citas/nueva?nombre=${encodeURIComponent(name)}&tel=${encodeURIComponent(phone)}`}>Agendar cita</Link>
        </Button>
      </div>

      {loyaltyLeft != null && (
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-800">
          <Gift className="h-4 w-4 shrink-0" />
          {loyaltyLeft === s.loyaltyEvery && done.length > 0
            ? `En su próxima cita aplica: ${s.loyaltyReward || "el beneficio de fidelidad"}.`
            : `Le faltan ${loyaltyLeft} cita(s) para su beneficio${s.loyaltyReward ? `: ${s.loyaltyReward}` : ""}.`}
        </p>
      )}

      {/* Notas privadas y cumpleaños */}
      <form action={saveClientProfile} className="card mt-4 space-y-3">
        <input type="hidden" name="phone" value={phone} />
        <h2 className="font-semibold">Notas privadas</h2>
        <Textarea name="notes" defaultValue={profile?.notes} rows={3} placeholder="Ej: alérgica al acrílico, le gusta el francés corto, prefiere las mañanas…" />
        <div>
          <Label>Cumpleaños (opcional)</Label>
          <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0">
            <Select name="bDay" defaultValue={bDay || ""} aria-label="Día">
              <option value="">Día</option>
              {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, "0")).map((d) => (
                <option key={d} value={d}>{Number(d)}</option>
              ))}
            </Select>
            <Select name="bMonth" defaultValue={bMonth || ""} aria-label="Mes">
              <option value="">Mes</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={String(i + 1).padStart(2, "0")}>{m}</option>
              ))}
            </Select>
          </div>
        </div>
        <SubmitButton size="sm" className="w-full" pendingText="Guardando…">Guardar</SubmitButton>
        <p className="text-xs text-ink/55">Solo tú ves estas notas. Si anotas datos de salud, recuerda que son datos sensibles.</p>
      </form>

      {/* Referidas */}
      <section className="card mt-4 space-y-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <UserPlus className="h-4 w-4 text-primary" /> Referidas
        </h2>
        <p className="text-sm text-ink/70">
          {referred.length ? `Ha traído a ${referred.length}: ${referred.map((r) => r.clientName).join(", ")}.` : "Aún no ha traído amigas."}
        </p>
        <p className="break-all rounded-xl bg-cream px-3 py-2 text-xs text-ink/70">{refLink}</p>
        <Button asChild size="xs" variant="outline">
          <a href={waLink(phone, `Hola ${name.split(" ")[0]} 💅 Invita a tus amigas a ${s.salonName} con este enlace${s.referralReward ? ` (${s.referralReward})` : ""}: ${refLink}`)}>
            Enviarle su enlace de referidas
          </a>
        </Button>
      </section>

      {/* Historial */}
      <section className="mt-4">
        <h2 className="mb-2 font-semibold">Historial</h2>
        <ul className="space-y-2">
          {appts.map((a) => {
            const p = localParts(a.start);
            const [label, cls] = STATUS[a.status] || STATUS.PENDING;
            const r = reviews.find((x) => x.appointmentId === a.id);
            return (
              <li key={a.id}>
                <Link href={`/admin?fecha=${p.dateStr}#cita-${a.id}`} className="card flex items-start justify-between gap-3 !p-3">
                  <span className="min-w-0 text-sm">
                    <span className="block font-medium">{a.serviceName}</span>
                    <span className="text-ink/60">
                      {formatDateShort(p.dateStr)} · {formatTime(p.min)} · {formatMoney(a.price)}
                    </span>
                    {r && (
                      <span className="mt-0.5 flex items-center gap-1 text-xs text-gold">
                        <Star className="h-3 w-3 fill-current" /> {r.rating} · “{r.text.slice(0, 60)}”
                      </span>
                    )}
                  </span>
                  <span className={`chip shrink-0 ${cls}`}>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Derecho de supresión (Ley 1581) */}
      <details className="mt-6 rounded-2xl bg-red-50/60 ring-1 ring-red-200">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-red-700">
          <Trash2 className="h-4 w-4" /> Eliminar datos de la clienta
        </summary>
        <form action={deleteClientData} className="space-y-3 px-4 pb-4 text-sm">
          <input type="hidden" name="phone" value={phone} />
          <p className="text-ink/70">
            Úsalo cuando la clienta pida borrar sus datos (Política de datos). Se borran nombre, celular, notas, fotos y ficha. Las citas quedan solo como
            registro contable, sin datos personales. <b>No se puede deshacer.</b>
          </p>
          <Label htmlFor="confirmText">Escribe ELIMINAR para confirmar</Label>
          <Input id="confirmText" name="confirmText" required pattern="[Ee][Ll][Ii][Mm][Ii][Nn][Aa][Rr]" autoComplete="off" />
          <SubmitButton variant="destructive" size="sm" className="w-full" pendingText="Eliminando…">
            Eliminar datos definitivamente
          </SubmitButton>
        </form>
      </details>
    </main>
  );
}
