import Link from "next/link";
import { Clock3, FileImage, Gift, Image as ImageIcon, Pencil, Send, Tag, Wallet, X } from "lucide-react";
import { waLink } from "@/lib/settings";
import { formatDateLong, formatDuration, formatMoney, formatTime, localParts } from "@/lib/time";
import { canReview } from "@/lib/reviews";
import { deleteCharge, markTermsSent, registerDeposit, setStatus } from "../../actions";
import { appointmentCharges, chargesTotal } from "@/lib/booking";
import ChargeForm from "./ChargeForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/submit-button";
import ReviewLink from "../ReviewLink";
import WaActionButton from "./WaActionButton";

export const STATUS = {
  PENDING: ["Pendiente", "bg-amber-100 text-amber-800"],
  CONFIRMED: ["Confirmada", "bg-emerald-100 text-emerald-800"],
  CANCELLED: ["Cancelada", "bg-red-100 text-red-700"],
  NOSHOW: ["No asistió", "bg-gray-200 text-gray-700"],
  DONE: ["Realizada", "bg-sky-100 text-sky-800"],
};

function StatusBtn({ id, status, children, variant = "outline" }) {
  return (
    <form action={setStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton size="xs" variant={variant}>{children}</SubmitButton>
    </form>
  );
}

// Cuánto le queda a una cita pendiente antes de liberarse sola (Términos, numeral 6)
function expiryInfo(a, s) {
  if (a.status !== "PENDING" || a.depositReceived || !a.termsAcceptedAt) return null;
  if (!s.autoExpirePending || !(s.payInfo || s.depositAmount > 0)) return null;
  const left = a.createdAt.getTime() + s.proofHours * 3600000 - Date.now();
  if (left <= 0) return "Se libera en unos minutos (no llegó el abono)";
  const h = Math.floor(left / 3600000);
  const m = Math.round((left % 3600000) / 60000);
  return `Vence en ${h ? `${h} h ` : ""}${m} min si no llega el abono`;
}

export function AppointmentCard({ a, s, review, visitsDone = 0, base = "" }) {
  const p = localParts(a.start);
  const e = localParts(a.end);
  const [label, cls] = STATUS[a.status] || STATUS.PENDING;
  const open = ["PENDING", "CONFIRMED"].includes(a.status);
  const citaUrl = `${base}/cita/${a.token}`;
  const first = a.clientName.trim().split(/\s+/)[0];
  const when = `${formatDateLong(p.dateStr).toLowerCase()} a las ${formatTime(p.min)}`;
  const expiry = expiryInfo(a, s);
  const balance = Math.max(0, a.price - (a.depositReceived ? a.depositAmount : 0));
  const charges = appointmentCharges(a);
  const extra = chargesTotal(a);
  const loyalty = s.loyaltyEvery > 0 && open && (visitsDone + 1) % s.loyaltyEvery === 0;

  return (
    <div id={`cita-${a.id}`} className="card scroll-mt-4 space-y-3 target:ring-2 target:ring-primary">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-primary">
            {formatTime(p.min)} – {formatTime(e.min)}
          </p>
          <p className="font-semibold">
            <Link href={`/admin/clientas/${encodeURIComponent(a.phone)}`} className="underline-offset-2 hover:underline">
              {a.clientName}
            </Link>
          </p>
          <p className="text-sm text-ink/70">
            {a.serviceName} · {formatDuration(Math.round((a.end - a.start) / 60000))} · {formatMoney(a.price)}
          </p>
          {a.notes && <p className="mt-1 text-sm italic text-ink/60">“{a.notes}”</p>}
        </div>
        <span className={`chip shrink-0 ${cls}`}>{label}</span>
      </div>

      {/* Avisos de la cita */}
      <div className="flex flex-wrap gap-1.5 text-xs">
        {expiry && (
          <span className="chip bg-amber-50 text-amber-800 ring-1 ring-amber-200">
            <Clock3 className="mr-1 h-3.5 w-3.5" /> {expiry}
          </span>
        )}
        {a.couponCode && (
          <span className="chip bg-gold/15 text-ink/80">
            <Tag className="mr-1 h-3.5 w-3.5" /> {a.couponCode} · −{formatMoney(a.discount)}
          </span>
        )}
        {loyalty && (
          <span className="chip bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200">
            <Gift className="mr-1 h-3.5 w-3.5" /> Cita #{visitsDone + 1}: {s.loyaltyReward || "aplica el beneficio de fidelidad"}
          </span>
        )}
        {a.photoConsent && <span className="chip bg-emerald-50 text-emerald-700">📷 Autorizó fotos</span>}
        {a.rescheduleCount > 0 && <span className="chip bg-ink/5 text-ink/60">Reprogramada {a.rescheduleCount} vez</span>}
        {a.cancelReason && a.status === "CANCELLED" && <span className="chip bg-red-50 text-red-700">{a.cancelReason}</span>}
      </div>

      {/* Cobros adicionales durante la cita y total */}
      {a.status !== "CANCELLED" && (
        <div className="rounded-2xl bg-white p-3 text-sm ring-1 ring-primary/10">
          {charges.length > 0 && (
            <ul className="mb-2 space-y-1">
              <li className="flex justify-between gap-2 text-ink/60">
                <span>Servicios{a.discount > 0 ? " (con descuento)" : ""}</span>
                <span>{formatMoney(a.price - extra)}</span>
              </li>
              {charges.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate">{c.label}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    {c.amount < 0 ? "−" : "+"}
                    {formatMoney(Math.abs(c.amount))}
                    <form action={deleteCharge}>
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="chargeId" value={c.id} />
                      <button type="submit" aria-label={`Quitar ${c.label}`} className="rounded-full p-1 text-ink/40 hover:bg-red-50 hover:text-red-600">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </span>
                </li>
              ))}
              <li className="flex justify-between gap-2 border-t border-primary/10 pt-1 font-semibold">
                <span>Total</span>
                <span className="text-primary">{formatMoney(a.price)}</span>
              </li>
            </ul>
          )}
          <ChargeForm id={a.id} />
        </div>
      )}

      {/* Abono */}
      {(open || a.depositReceived) && (
        <div className="rounded-2xl bg-cream p-3 text-sm">
          {a.depositReceived ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-medium text-emerald-700">
                <Wallet className="h-4 w-4" /> Abono de {formatMoney(a.depositAmount)} recibido
              </span>
              <span className="text-ink/70">
                Saldo a cobrar: <b>{formatMoney(balance)}</b>
              </span>
            </div>
          ) : (
            <form action={registerDeposit} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={a.id} />
              <span className="flex items-center gap-1.5 text-ink/70">
                <Wallet className="h-4 w-4" /> Abono
              </span>
              <Input name="amount" type="number" inputMode="numeric" min={0} step={1000} defaultValue={s.depositAmount || ""} placeholder="Valor" className="!h-9 !w-28 !px-3 text-sm" />
              {a.status === "PENDING" && (
                <label className="flex items-center gap-1.5 text-xs text-ink/70">
                  <input type="checkbox" name="confirm" defaultChecked className="h-4 w-4 accent-primary" /> y confirmar
                </label>
              )}
              <SubmitButton size="xs">Registrar</SubmitButton>
            </form>
          )}
          {(a.proofImage || a.referenceImage) && (
            <div className="mt-2 flex flex-wrap gap-3 border-t border-primary/10 pt-2">
              {a.proofImage && (
                <a href={`/api/admin/archivo?path=${encodeURIComponent(a.proofImage)}`} target="_blank" className="flex items-center gap-1 text-xs font-semibold text-primary underline">
                  <FileImage className="h-3.5 w-3.5" /> Ver comprobante
                </a>
              )}
              {a.referenceImage && (
                <a href={`/api/admin/archivo?path=${encodeURIComponent(a.referenceImage)}`} target="_blank" className="flex items-center gap-1 text-xs font-semibold text-primary underline">
                  <ImageIcon className="h-3.5 w-3.5" /> Ver foto de referencia
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {/* Acciones */}
      <div className="flex flex-wrap gap-2">
        <Button asChild size="xs" variant="outline">
          <a href={waLink(a.phone, `Hola ${first}, te escribimos de ${s.salonName}.`)}>WhatsApp</a>
        </Button>
        {a.status === "PENDING" && (
          <WaActionButton
            variant="default"
            url={waLink(a.phone, `Hola ${first} 💅 Tu cita en ${s.salonName} quedó confirmada: ${a.serviceName}, ${when}. Aquí puedes verla o cambiarla: ${citaUrl}`)}
            action={setStatus}
            fields={{ id: a.id, status: "CONFIRMED" }}
          >
            Confirmar y avisar
          </WaActionButton>
        )}
        {open && <StatusBtn id={a.id} status="DONE">Realizada</StatusBtn>}
        {open && <StatusBtn id={a.id} status="NOSHOW">No asistió</StatusBtn>}
        {open && <StatusBtn id={a.id} status="CANCELLED" variant="danger">Cancelar</StatusBtn>}
        {!open && <StatusBtn id={a.id} status="CONFIRMED">Reactivar</StatusBtn>}
        <Button asChild size="xs" variant="ghost">
          <Link href={`/admin/citas/${a.id}`}>
            <Pencil /> Editar
          </Link>
        </Button>
        {open && (
          <Button asChild size="xs" variant="ghost">
            <a href={waLink(a.phone, `Hola ${first}, este es el enlace de tu cita en ${s.salonName} (${when}): ${citaUrl}`)}>
              <Send /> Reenviar enlace
            </a>
          </Button>
        )}
      </div>

      {/* Citas del panel: la clienta no aceptó los términos en línea → enviárselos */}
      {open && !a.termsAcceptedAt && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-primary/5 px-3 py-2 text-xs text-ink/70">
          <span>{a.termsSentAt ? `Términos enviados el ${formatDateLong(localParts(a.termsSentAt).dateStr).toLowerCase()} ✓` : "Cita agendada por ti: envíale los términos."}</span>
          <WaActionButton
            url={waLink(a.phone, `Hola ${first}, te compartimos los términos y condiciones de ${s.salonName} para tu cita (${when}): ${base}/terminos`)}
            action={markTermsSent}
            fields={{ id: a.id }}
          >
            {a.termsSentAt ? "Reenviar términos" : "Enviar términos"}
          </WaActionButton>
        </div>
      )}

      {/* Reseña */}
      {review ? (
        <Link href="/admin/pagina?tab=opiniones" className="flex items-center gap-2 rounded-2xl bg-gold/10 p-2.5 text-xs text-ink/70">
          <span className="font-semibold text-gold">{"★".repeat(review.rating)}</span>
          <span className="min-w-0 flex-1 truncate">“{review.text}”</span>
          <span className="shrink-0 font-semibold text-primary">{review.active ? "Publicada" : "Revisar"}</span>
        </Link>
      ) : (
        canReview(a) && <ReviewLink reviewToken={a.reviewToken} phone={a.phone} clientName={a.clientName} salonName={s.salonName} />
      )}
    </div>
  );
}
