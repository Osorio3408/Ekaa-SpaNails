import { guardPage } from "@/lib/auth";
import Link from "next/link";
import { AlertTriangle, Bell, CheckCircle2, ChevronRight, Circle, Database, Download, ShieldCheck, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { publishChecklist } from "@/lib/checklist";
import { formatDateShort, localParts } from "@/lib/time";
import { clearErrors, logout, logoutEverywhere } from "../../actions";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/submit-button";
import SettingsForm from "./SettingsForm";
import PushToggle from "./PushToggle";
import PasswordForm from "./PasswordForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await guardPage();
  const s = await getSettings();
  const [checklist, errors] = await Promise.all([publishChecklist(s), prisma.errorLog.findMany({ orderBy: { createdAt: "desc" }, take: 10 })]);
  const missing = checklist.filter((i) => !i.ok);

  return (
    <main className="px-5 pt-6">
      <h1 className="font-serif text-2xl text-primary">Ajustes</h1>

      {/* Antes de publicar */}
      <details className={`mt-4 rounded-3xl p-4 ring-1 ${missing.length ? "bg-amber-50 ring-amber-200" : "bg-emerald-50 ring-emerald-200"}`} open={missing.length > 0}>
        <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold">
          {missing.length ? <AlertTriangle className="h-5 w-5 text-amber-600" /> : <CheckCircle2 className="h-5 w-5 text-emerald-600" />}
          {missing.length ? `Antes de publicar: ${missing.length} pendiente(s)` : "Todo listo para publicar ✓"}
        </summary>
        <ul className="mt-3 space-y-2 text-sm">
          {checklist.map((i) => (
            <li key={i.text} className="flex items-start gap-2">
              {i.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />}
              {i.href && !i.ok ? (
                <Link href={i.href} className="text-ink/80 underline-offset-2 hover:underline">{i.text}</Link>
              ) : (
                <span className={i.ok ? "text-ink/50 line-through" : "text-ink/80"}>{i.text}</span>
              )}
            </li>
          ))}
        </ul>
      </details>

      <Link href="/admin/clientas" className="card mt-4 flex items-center justify-between font-semibold">
        <span className="flex items-center gap-2"><Users className="h-5 w-5 text-primary" /> Clientas e historial</span>
        <ChevronRight className="h-5 w-5 text-primary" />
      </Link>

      {/* Avisos */}
      <section className="card mt-4 space-y-3">
        <h2 className="flex items-center gap-2 font-semibold"><Bell className="h-5 w-5 text-primary" /> Avisos al celular</h2>
        <p className="text-sm text-ink/60">Recibe un aviso cuando llegue una cita nueva, una cancelación, un comprobante de abono, una reseña o alguien en lista de espera.</p>
        <PushToggle />
      </section>

      <SettingsForm s={s} />

      {/* Seguridad */}
      <section id="seguridad" className="card mt-6 scroll-mt-6 space-y-4">
        <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-5 w-5 text-primary" /> Seguridad</h2>
        <PasswordForm />
        <div className="border-t border-primary/10 pt-4">
          <p className="mb-2 text-sm text-ink/60">¿Perdiste un celular o entraste desde un computador ajeno? Cierra la sesión en todos lados.</p>
          <form action={logoutEverywhere}>
            <SubmitButton variant="danger" size="sm" className="w-full" pendingText="Cerrando…">Cerrar sesión en todos los dispositivos</SubmitButton>
          </form>
        </div>
      </section>

      {/* Copias de seguridad */}
      <section className="card mt-4 space-y-3">
        <h2 className="flex items-center gap-2 font-semibold"><Database className="h-5 w-5 text-primary" /> Copia de seguridad</h2>
        <p className="text-sm text-ink/60">
          Descarga toda la información (citas, clientas, servicios, ajustes) en un archivo. Guárdalo en tu computador o en Google Drive.
          {s.lastBackupAt
            ? ` Última copia automática: ${formatDateShort(localParts(s.lastBackupAt).dateStr)}.`
            : " La copia automática semanal empieza cuando se publique en Vercel."}
        </p>
        <Button asChild size="sm" variant="outline" className="w-full">
          <a href="/api/admin/backup">
            <Download /> Descargar copia ahora
          </a>
        </Button>
      </section>

      {/* Errores */}
      <details className="card mt-4">
        <summary className="cursor-pointer list-none font-semibold">
          Errores recientes {errors.length ? <span className="chip ml-1 bg-red-100 text-red-700">{errors.length}</span> : <span className="text-sm font-normal text-ink/55">(ninguno)</span>}
        </summary>
        {errors.length > 0 && (
          <div className="mt-3 space-y-2">
            {errors.map((e) => (
              <div key={e.id} className="rounded-xl bg-cream p-2 text-xs">
                <p className="font-semibold text-ink/80">{e.message}</p>
                <p className="text-ink/55">
                  {formatDateShort(localParts(e.createdAt).dateStr)} {e.path && `· ${e.path}`}
                </p>
              </div>
            ))}
            <form action={clearErrors}>
              <SubmitButton size="xs" variant="ghost">Borrar lista</SubmitButton>
            </form>
          </div>
        )}
      </details>

      <form action={logout} className="mt-6">
        <SubmitButton variant="outline" className="w-full" pendingText="Saliendo…">Cerrar sesión</SubmitButton>
      </form>
    </main>
  );
}
