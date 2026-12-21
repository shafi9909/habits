# Habits – Habit-Tracker als Web-App

Gewohnheiten anlegen, täglich abhaken (auch halb) und den Fortschritt in Diagrammen sehen. Die App läuft im Browser auf Handy und PC, lässt sich wie eine App installieren und funktioniert auch offline.

> **Hinweis: Lernprojekt.** Ich habe diese App im Herbst 2026 neben meinem Studium der Wirtschaftsinformatik an der Hochschule Niederrhein gebaut, um zu lernen, wie eine echte Web-App von der Idee bis zur Veröffentlichung funktioniert. Sie läuft nicht unbedingt dauerhaft online.

---

## Funktionen

- Habits anlegen und täglich abhaken, auch zur Hälfte
- Statistiken und Diagramme über verschiedene Zeiträume
- Eigenes Konto, die Daten werden sicher in der Cloud gespeichert
- Installierbar aufs Handy (PWA), Abhaken klappt auch offline
- 5 Sprachen: Deutsch, Englisch, Persisch, Französisch und Arabisch (auch von rechts nach links)
- Komplett kostenlos. Wer möchte, kann freiwillig ein Trinkgeld per PayPal geben

---

## Screenshots

| Habits | Statistik (Woche) | Statistik (Monat) |
|---|---|---|
| <img src="docs/bilder/screenshots/1-habits-liste.jpg" width="220" alt="Liste der Habits"> | <img src="docs/bilder/screenshots/2-statistik-woche.jpg" width="220" alt="Erfolgsquote pro Woche"> | <img src="docs/bilder/screenshots/3-statistik-monat.jpg" width="220" alt="Erfolgsquote pro Monat"> |
| Habits anlegen, bearbeiten, löschen | Erfolgsquote, aktuelle und beste Serie | Verlauf über Wochen, pro Habit aufgeschlüsselt |

| Einstellungen | Profil |
|---|---|
| <img src="docs/bilder/screenshots/4-einstellungen.jpg" width="220" alt="Trinkgeld, Darstellung und Sprache"> | <img src="docs/bilder/screenshots/5-profil.jpg" width="220" alt="Profil mit Sync, Abmelden und Konto löschen"> |
| Freiwilliges Trinkgeld, Hell/Dunkel, 5 Sprachen | Installierte App, Synchronisierung, Konto löschen |

---

## So funktioniert die App im Hintergrund

<img src="docs/bilder/app-map.png" width="560" alt="So funktioniert die Habits-App: Claude Code, GitHub, Vercel, Supabase und PayPal">

1. **Claude Code:** Ich beschreibe, was die App können soll, und die KI hilft beim Programmieren
2. **GitHub:** speichert jede Version des Codes
3. **Vercel:** holt den Code von GitHub und stellt die App automatisch online
4. **Supabase:** speichert Konten, Login und Fortschritt (PostgreSQL-Datenbank)
5. **PayPal:** eine freiwillige Trinkgeld-Kasse, die App bleibt kostenlos

---

## Verwendete Tools

| Bereich | Tool |
|---|---|
| Frontend | Next.js 16, React, TypeScript, Tailwind CSS 4 |
| Diagramme | Recharts |
| Sprachen | next-intl |
| Datenbank & Login | Supabase (Auth + PostgreSQL, SQL) |
| Hosting | Vercel |
| Offline / installierbar | PWA mit Service Worker |
| Versionierung | Git, GitHub |
| Entwicklung | VS Code, Claude Code (KI-Unterstützung beim Programmieren) |

---

## Was ich dabei gelernt habe

- Eine komplette Web-App bauen, von der Idee bis online
- Mit einer Datenbank arbeiten und SQL schreiben
- Login und Datenschutz für die Daten der Nutzer
- Mehrsprachigkeit, auch für Sprachen von rechts nach links
- Geheime Schlüssel nur als Umgebungsvariablen speichern, nie im Code

---

# Technische Anleitung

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
