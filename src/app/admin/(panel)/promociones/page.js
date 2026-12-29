import { guardPage } from "@/lib/auth";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { deleteCoupon } from "../../actions";
import { SubmitButton } from "@/components/submit-button";
import { CouponForm, PromoSettingsForm } from "./Forms";

export const dynamic = "force-dynamic";

export default async function PromotionsPage({ searchParams }) {
  await guardPage();
  const tab = searchParams?.tab === "fidelidad" ? "fidelidad" : "cupones";
  const [s, coupons] = await Promise.all([getSettings(), prisma.coupon.findMany({ orderBy: [{ active: "desc" }, { createdAt: "desc" }] })]);
  return (
    <main className="px-5 pt-6">
      <h1 className="font-serif text-2xl text-primary">Promociones</h1>
      <nav className="mt-4 grid grid-cols-2 rounded-2xl bg-primary/10 p-1 text-sm font-semibold">
        {[
          ["cupones", "Cupones"],
          ["fidelidad", "Fidelidad y más"],
        ].map(([k, label]) => (
          <Link
            key={k}
            href={`/admin/promociones?tab=${k}`}
            scroll={false}
            className={`flex h-10 items-center justify-center rounded-xl transition ${tab === k ? "bg-white text-primary shadow" : "text-ink/60"}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="mt-4">
        {tab === "cupones" ? (
          <div className="space-y-4">
            <p className="text-sm text-ink/60">
              Las clientas escriben el código al reservar y el descuento se aplica al total. Ejemplos: PRIMERAVEZ (primera visita), AMIGA10, CUMPLE.
            </p>
            <details open={coupons.length === 0}>
              <summary className="flex h-12 cursor-pointer list-none items-center justify-center rounded-2xl bg-primary font-semibold text-white shadow-soft">+ Nuevo cupón</summary>
              <div className="mt-3">
                <CouponForm key={coupons.length} />
              </div>
            </details>
            {coupons.map((c) => (
              <div key={c.id} className="relative">
                <CouponForm c={c} />
                <form action={deleteCoupon} className="absolute -right-1 -top-2">
                  <input type="hidden" name="id" value={c.id} />
                  <SubmitButton variant="danger" size="icon" className="!h-9 !w-9 rounded-full shadow" aria-label="Eliminar cupón" confirm={`¿Eliminar el código ${c.code}? Para pausarlo, apágalo en lugar de borrarlo.`}>
                    <Trash2 />
                  </SubmitButton>
                </form>
              </div>
            ))}
          </div>
        ) : (
          <PromoSettingsForm s={s} />
        )}
      </div>
    </main>
  );
}
