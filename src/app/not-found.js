import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[80vh] max-w-sm flex-col items-center justify-center px-6 text-center">
      <p className="font-serif text-7xl text-primary/30">404</p>
      <h1 className="mt-2 font-serif text-2xl">No encontramos esta página</h1>
      <p className="mt-2 text-sm text-ink/60">
        Puede que el enlace esté incompleto o que la cita ya no exista. Revisa el mensaje de WhatsApp o vuelve al inicio.
      </p>
      <div className="mt-6 flex w-full flex-col gap-3">
        <Button asChild size="lg">
          <Link href="/reservar">Reservar una cita</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/">Ir al inicio</Link>
        </Button>
      </div>
    </main>
  );
}
