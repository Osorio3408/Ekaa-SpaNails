import { getSettings } from "@/lib/settings";
import { LEGAL_UPDATED, privacySections } from "@/lib/legal";
import { LegalDoc } from "@/components/legal-doc";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const s = await getSettings();
  return { title: `Política de datos personales · ${s.salonName}` };
}

export default async function PrivacyPage() {
  const s = await getSettings();
  return (
    <LegalDoc
      title="Política de tratamiento de datos personales"
      subtitle="Ley 1581 de 2012 y Decreto 1074 de 2015"
      updated={LEGAL_UPDATED}
      sections={privacySections(s)}
      other={{ href: "/terminos", label: "Términos y condiciones" }}
    />
  );
}
