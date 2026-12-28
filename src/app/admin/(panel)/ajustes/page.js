import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import { getSettings } from "@/lib/settings";
import { logout } from "../../actions";
import { SubmitButton } from "@/components/submit-button";
import SettingsForm from "./SettingsForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const s = await getSettings();
  return (
    <main className="px-5 pt-6">
      <h1 className="font-serif text-2xl text-primary">Ajustes</h1>
      <Link href="/admin/clientas" className="card mt-4 flex items-center justify-between font-semibold">
        <span className="flex items-center gap-2"><Users className="h-5 w-5 text-primary" /> Clientas e historial</span>
        <ChevronRight className="h-5 w-5 text-primary" />
      </Link>
      <SettingsForm s={s} />
      <form action={logout} className="mt-6">
        <SubmitButton variant="outline" className="w-full" pendingText="Saliendo…">Cerrar sesión</SubmitButton>
      </form>
    </main>
  );
}
