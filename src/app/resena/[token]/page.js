import Link from "next/link";
import { notFound } from "next/navigation";
import { Heart } from "lucide-react";
import { prisma } from "@/lib/db";
import { darkLogo, getSettings } from "@/lib/settings";
import { canReview, findReviewAppointment } from "@/lib/reviews";
import { formatDateLong, localParts } from "@/lib/time";
import { Button } from "@/components/ui/button";
import ReviewForm from "./ReviewForm";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

export default async function ReviewPage({ params }) {
  const a = await findReviewAppointment(params.token);
  if (!a) notFound();
  const s = await getSettings();
  const logo = darkLogo(s);
  const existing = await prisma.testimonial.findUnique({ where: { appointmentId: a.id } });
  const firstName = a.clientName.trim().split(/\s+/)[0];

  return (
    <main className="mx-auto max-w-md px-5 pb-16 pt-6 md:max-w-lg md:pt-12">
      <header className="mb-8 flex justify-center">
        <Link href="/" aria-label={s.salonName}>
          {logo ? <img src={logo} alt={s.salonName} className="h-12 w-auto" /> : <span className="font-serif text-2xl text-primary">{s.salonName}</span>}
        </Link>
      </header>

      {existing ? (
        <Thanks salonName={s.salonName} />
      ) : !canReview(a) ? (
        <div className="card text-center">
          <p className="font-semibold">Este enlace aún no está disponible</p>
          <p className="mt-1 text-sm text-ink/60">Podrás dejar tu reseña después de tu cita.</p>
        </div>
      ) : (
        <>
          <div className="text-center">
            <h1 className="font-serif text-3xl">¿Cómo te fue, {firstName}?</h1>
            <p className="mt-2 text-sm text-ink/60">
              Tu opinión sobre <span className="font-semibold text-ink/80">{a.serviceName}</span> del {formatDateLong(localParts(a.start).dateStr).toLowerCase()} nos
              ayuda a mejorar y a que otras clientas nos conozcan.
            </p>
          </div>
          <ReviewForm token={a.reviewToken} salonName={s.salonName} googleReviewUrl={s.googleReviewUrl || ""} />
        </>
      )}
    </main>
  );
}

function Thanks({ salonName }) {
  return (
    <div className="text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary text-white shadow-soft">
        <Heart className="h-7 w-7 fill-current" />
      </div>
      <h1 className="mt-4 font-serif text-3xl">¡Gracias por tu reseña!</h1>
      <p className="mt-2 text-sm text-ink/60">Nos alegra mucho que nos hayas elegido. Te esperamos pronto en {salonName}.</p>
      <div className="mt-6 flex flex-col gap-3">
        <Button asChild size="lg">
          <Link href="/reservar">Reservar mi próxima cita</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/">Ir al inicio</Link>
        </Button>
      </div>
    </div>
  );
}
