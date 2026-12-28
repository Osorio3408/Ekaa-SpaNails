import { getSettings } from "@/lib/settings";
import { LEGAL_UPDATED, TERMS_VERSION, termsSections } from "@/lib/legal";
import { LegalDoc } from "@/components/legal-doc";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const s = await getSettings();
  return { title: `Términos y condiciones · ${s.salonName}` };
}

export default async function TermsPage() {
  const s = await getSettings();
  return (
    <LegalDoc
      title="Términos y condiciones"
      subtitle={`Reserva de citas y prestación de servicios en ${s.salonName}`}
      version={TERMS_VERSION}
      updated={LEGAL_UPDATED}
      sections={termsSections(s)}
      other={{ href: "/privacidad", label: "Política de tratamiento de datos personales" }}
    />
  );
}
