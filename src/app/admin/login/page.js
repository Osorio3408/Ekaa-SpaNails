import Link from "next/link";
import { darkLogo, getSettings } from "@/lib/settings";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const s = await getSettings();
  const logo = darkLogo(s);
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-5 py-10">
      <div className="text-center">
        {logo ? (
          <img src={logo} alt={s.salonName} className="mx-auto h-16 w-auto" />
        ) : (
          <p className="font-serif text-3xl text-primary">{s.salonName}</p>
        )}
        <h1 className="mt-6 font-serif text-2xl">Panel de administración</h1>
        <p className="mt-1 text-sm text-ink/60">Ingresa tu clave para ver la agenda.</p>
      </div>
      <LoginForm />
      <Link href="/" className="mt-6 text-center text-sm font-semibold text-primary underline-offset-2 hover:underline">
        ← Volver a la página
      </Link>
    </main>
  );
}
