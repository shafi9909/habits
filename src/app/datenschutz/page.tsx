import type { Metadata } from "next";
import { LegalLayout, LegalSection } from "@/components/legal-layout";

export const metadata: Metadata = { title: "Datenschutzerklärung · Habits" };

export default function DatenschutzPage() {
  return (
    <LegalLayout title="Datenschutzerklärung">
      <LegalSection title="1. Verantwortliche Stelle">
        <p>
          Verantwortlich für die Verarbeitung personenbezogener Daten im Zusammenhang mit Habits ist:
          <br />Mohammad Shafi Amiri
          <br />Luisenstraße 174
          <br />41061 Mönchengladbach
          <br />E-Mail: shafiamiry9909@yahoo.com
        </p>
      </LegalSection>

      <LegalSection title="2. Welche Daten verarbeitet werden">
        <p>
          Bei der Registrierung und Anmeldung verarbeiten wir deine E-Mail-Adresse und die für die Anmeldung erforderlichen Kontodaten.
          Außerdem werden die von dir angelegten Gewohnheiten, Einstellungen und erledigten beziehungsweise teilweise erledigten Tage gespeichert,
          damit die App ihre Funktionen bereitstellen und deine Daten zwischen Geräten synchronisieren kann. Supabase kann dir im Rahmen der
          Kontoanmeldung außerdem notwendige Authentifizierungs-E-Mails senden.
        </p>
      </LegalSection>

      <LegalSection title="3. Hosting, Datenbank und Anmeldung">
        <p>
          Für Datenbank und Anmeldung verwenden wir Supabase. Das Projekt ist in der Region Irland eingerichtet. Für Hosting und Auslieferung der
          Website verwenden wir Vercel; dabei kann eine Verarbeitung durch Vercel in den USA stattfinden. Die Anbieter verarbeiten technische
          Verbindungsdaten, die für den Betrieb und die Sicherheit der Dienste erforderlich sind. Bitte ergänze vor Veröffentlichung die passenden
          Anbieter- und Vertragsangaben sowie Informationen zu möglichen Drittlandübermittlungen.
        </p>
      </LegalSection>

      <LegalSection title="4. Lokale Speicherung und Cookies">
        <p>
          Die App verwendet den lokalen Speicher (localStorage) deines Browsers für Einstellungen wie Sprache, Darstellung und ausgewählten
          Statistikzeitraum, für lokal zwischengespeicherte App-Daten sowie für die von Supabase verwaltete Anmeldesitzung. Wir verwenden keine
          Tracking-Cookies und setzen keine Werbe- oder Analyseprofile ein.
        </p>
      </LegalSection>

      <LegalSection title="5. Freiwilliges Trinkgeld">
        <p>
          Wenn du einen PayPal.me-Link anklickst, wirst du zu PayPal weitergeleitet. Erst dann verarbeitet PayPal Daten gemäß den eigenen
          Datenschutzbestimmungen. Habits verarbeitet oder erfasst nicht, ob du ein Trinkgeld gezahlt hast.
        </p>
      </LegalSection>

      <LegalSection title="6. Speicherdauer und Kontolöschung">
        <p>
          Kontodaten und App-Inhalte bleiben gespeichert, solange dein Konto besteht. Du kannst dein Konto in deinem Profil löschen. Dabei werden
          dein Supabase-Auth-Konto sowie die damit verknüpften Habits und Einträge gelöscht. Technische Sicherungskopien der Anbieter können im
          Rahmen ihrer üblichen Aufbewahrungsfristen fortbestehen.
        </p>
      </LegalSection>

      <LegalSection title="7. Deine Rechte">
        <p>
          Im Rahmen der geltenden Datenschutzgesetze kannst du insbesondere Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und
          Datenübertragbarkeit verlangen sowie einer Verarbeitung widersprechen, soweit die gesetzlichen Voraussetzungen erfüllt sind.
          Wende dich dazu an shafiamiry9909@yahoo.com. Du hast außerdem das Recht, dich bei einer Datenschutzaufsichtsbehörde zu beschweren.
        </p>
      </LegalSection>

      <LegalSection title="8. Kontakt zum Datenschutz">
        <p>
          Fragen zum Datenschutz kannst du an Mohammad Shafi Amiri, Luisenstraße 174, 41061 Mönchengladbach, E-Mail
          shafiamiry9909@yahoo.com richten.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
