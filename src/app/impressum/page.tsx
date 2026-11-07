import type { Metadata } from "next";
import { LegalLayout, LegalSection } from "@/components/legal-layout";

export const metadata: Metadata = { title: "Impressum · Habits" };

export default function ImpressumPage() {
  return (
    <LegalLayout title="Impressum">
      <LegalSection title="Angaben gemäß § 5 DDG">
        <p>
          Mohammad Shafi Amiri
          <br />
          Luisenstraße 174
          <br />
          41061 Mönchengladbach
        </p>
      </LegalSection>
      <LegalSection title="Kontakt">
        <p>E-Mail: shafiamiry9909@yahoo.com</p>
      </LegalSection>
      <LegalSection title="Verantwortlich für den Inhalt">
        <p>
          Mohammad Shafi Amiri
          <br />
          Luisenstraße 174
          <br />
          41061 Mönchengladbach
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
