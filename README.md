# Habits – Habit-Tracker (PWA)

Gewohnheiten anlegen, täglich abhaken (auch halb), Fortschritt in Diagrammen sehen. Installierbar aufs Handy, Abhaken funktioniert auch offline. Sprachen: Deutsch, Englisch, Persisch, Französisch und Arabisch (inkl. RTL).

**Technik:** Next.js 16 · TypeScript · Tailwind CSS 4 · Supabase (Auth + Postgres) · Recharts · next-intl · Vercel

Habits ist für alle Nutzer vollständig kostenlos: unbegrenzt viele Habits und alle Statistiken sind verfügbar. Es gibt keine Premium-Sperren, Zahlungen oder Rabattcodes. Wer möchte, kann den Entwickler freiwillig über [PayPal.me](https://paypal.me/MohammadShafiAmiry) mit einem Trinkgeld unterstützen. Das Trinkgeld schaltet keine Funktionen frei und wird nicht nachverfolgt.

## Lokal starten

```bash
npm install
cp .env.example .env.local
npm run dev
```

Demo ohne Supabase (Beispieldaten, nur im Browser):

```powershell
$env:NEXT_PUBLIC_DEMO="1"; npm run dev
```

Der Service Worker ist nur im Produktionsmodus aktiv. Zum Testen von PWA und Offline-Modus: `npm run build && npm start`.

## Einrichtung

### Supabase

1. Neues Projekt auf <https://supabase.com> anlegen.
2. Den Inhalt von [`supabase/schema.sql`](supabase/schema.sql) im SQL Editor ausführen. Die Datei kann nach Updates erneut ausgeführt werden. Sie entfernt den alten 3-Habit-Limit-Trigger und löscht keine Tabellen.
3. Unter **Project Settings → API Keys** die Project URL als `NEXT_PUBLIC_SUPABASE_URL` und den Publishable Key als `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local` eintragen.
   Den geheimen **Secret key** als `SUPABASE_SECRET_KEY` nur serverseitig in `.env.local` und Vercel setzen; er wird für die Kontolöschung benötigt und darf nie öffentlich gemacht werden.
4. Unter **Authentication → URL Configuration** die lokale URL `http://localhost:3000` sowie später die Vercel-URL eintragen.
5. E-Mail-Login aktiviert lassen. Google-Login ist optional und wird in Supabase unter **Authentication → Sign In / Providers → Google** eingerichtet.

### Vercel

Das GitHub-Repository in Vercel importieren und folgende Supabase-Umgebungsvariablen setzen:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (serverseitig, wird für das Löschen von Konten benötigt)
- Optional: `NEXT_PUBLIC_SITE_URL` als vollständige Produktions-URL, falls die automatische Vercel-Domain nicht verwendet wird (für absolute Social-Media-Bild-URLs).

`NEXT_PUBLIC_DEMO` nur für eine Demo-Umgebung setzen, nicht für Production. Es werden keine PayPal-, Stripe- oder SMTP-Variablen benötigt. Nach Änderungen an Environment Variables neu deployen. Die Vercel-URL muss auch in Supabase als Site URL und Redirect URL eingetragen sein.

## Trinkgeld

Der optionale „Unterstützen“-Bereich im Profil bietet Links für 2 €, 5 €, 10 € und einen frei wählbaren Betrag. Ein dezenter Link am Seitenende öffnet ebenfalls PayPal.me. Der Betrag ist freiwillig; es gibt keine Freischaltung, kein Tracking und keine Integration für Zahlungsverarbeitung innerhalb der App.

## Statistiken

Das Liniendiagramm bietet Woche, Monat, 3 Monate, 6 Monate und 1 Jahr. Zeitraum und Habit-Linien können lokal angepasst werden. Wochen- und Monatsansichten gruppieren täglich, 3- und 6-Monatsansichten wöchentlich und die Jahresansicht monatlich. Habits erscheinen ab ihrem ersten Eintrag; nur geplante Wochentage ab `created_at` zählen, ein halber Eintrag zählt als 50 %.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `src/app/(app)/` | Heute, Kalender, Statistik, Habits und Profil |
| `src/app/(auth)/` | Login, Registrierung und Passwort zurücksetzen |
| `src/messages/*.json` | Übersetzungen (de, en, fa, fr, ar) |
| `src/i18n/` | Sprache, RTL, Datums- und Zahlenformate |
| `src/components/habit-store.tsx` | Daten, Offline-Cache und Synchronisierung |
| `src/lib/stats.ts` | Serien und Erfolgsquoten |
| `supabase/schema.sql` | Supabase-Schema und Row-Level-Security |

Die Datenbank enthält noch historische Premium-, PayPal- und Rabattcode-Tabellen. Sie werden vom App-Code nicht verwendet und in `supabase/schema.sql` ausdrücklich als Altbestand markiert; sie müssen nicht gelöscht werden.

## Rechtliches und Kontolöschung

Die Seiten `/impressum` und `/datenschutz` sind ohne Anmeldung erreichbar. Im Impressum muss der Platzhalter `[Luisnstraße 174, 41061]` vor Veröffentlichung durch die vollständige Anschrift ersetzt und der Text rechtlich geprüft werden. Nutzer können ihr Konto im Profil nach Eingabe von `LÖSCHEN` dauerhaft löschen. Supabase löscht abhängige Habits und Einträge per `ON DELETE CASCADE`.
