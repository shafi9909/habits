# Habits – Habit-Tracker (PWA)

Gewohnheiten anlegen, täglich abhaken (auch halb), Fortschritt in Diagrammen sehen. Installierbar aufs Handy, Abhaken funktioniert auch offline. Sprachen: Deutsch, Englisch, Persisch, Französisch, Arabisch (inkl. Rechts-nach-links).

**Technik:** Next.js 16 · TypeScript · Tailwind CSS 4 · Supabase (Auth + Postgres) · Recharts · next-intl · PayPal · Vercel

## Lokal starten

```bash
npm install
cp .env.example .env.local   # Werte eintragen (siehe unten)
npm run dev                  # http://localhost:3000
```

Ohne Supabase/PayPal ausprobieren (Beispieldaten, alles nur im Browser):

```powershell
$env:NEXT_PUBLIC_DEMO="1"; npm run dev
```

Der Service Worker ist nur im Produktionsmodus aktiv. Zum Testen von PWA und Offline-Modus: `npm run build && npm start`.

## Einrichtung

### 1. Supabase-Projekt

1. Auf <https://supabase.com> ein neues Projekt anlegen (Region z. B. Frankfurt).
2. **SQL Editor → New query**: den Inhalt von [`supabase/schema.sql`](supabase/schema.sql) einfügen und **Run**.
   Die Datei kann nach jedem App-Update **erneut komplett ausgeführt** werden – vorhandene Daten bleiben erhalten.
3. **Project Settings → API Keys**:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **Publishable key** (`sb_publishable_…`, alt: `anon`) → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - **Secret key** (`sb_secret_…`, alt: `service_role`) → `SUPABASE_SECRET_KEY` (**geheim**, nur Server)
4. **Authentication → URL Configuration**
   - **Site URL:** `http://localhost:3000` (später deine Vercel-URL)
   - **Redirect URLs:** `http://localhost:3000/**` und `https://DEINE-APP.vercel.app/**`
5. **Authentication → Sign In / Providers → Email**: aktiviert lassen.

### 2. Google-Login

1. In der [Google Cloud Console](https://console.cloud.google.com/) ein Projekt anlegen.
2. **OAuth-Zustimmungsbildschirm** (Google Auth Platform): Typ **Extern**, App-Name, Support-E-Mail; Scopes `openid`, `…/auth/userinfo.email`, `…/auth/userinfo.profile`.
3. **Clients → Client erstellen → Webanwendung**
   - **Autorisierte JavaScript-Quellen:** `http://localhost:3000` und `https://DEINE-APP.vercel.app`
   - **Autorisierte Weiterleitungs-URIs:** `https://DEIN-PROJEKT.supabase.co/auth/v1/callback`
4. **Client-ID** und **Clientschlüssel** in Supabase unter **Authentication → Sign In / Providers → Google** eintragen.
5. Im Modus „Testen“ können sich nur eingetragene Testnutzer anmelden. Für alle: **App veröffentlichen**.

### 3. PayPal (Premium, einmalig 2 €)

1. Melde dich auf <https://developer.paypal.com> mit dem PayPal-Konto an, auf dem die Einnahmen eingehen sollen. Für echte Zahlungen muss dieses Konto für den Empfang von Händlerzahlungen eingerichtet sein.
2. Öffne **Apps & Credentials → Sandbox** und erstelle eine REST-App. Kopiere **Client ID** nach `NEXT_PUBLIC_PAYPAL_CLIENT_ID` und **Secret** nach `PAYPAL_CLIENT_SECRET`. Setze `PAYPAL_ENV=sandbox`. Der Betrag (2 €) wird ausschließlich serverseitig festgelegt.
3. Lege in der App unter **Webhooks → Add Webhook** die öffentliche URL `https://DEINE-APP.vercel.app/api/paypal/webhook` an und wähle `PAYMENT.CAPTURE.COMPLETED`. Speichere die angezeigte **Webhook ID** als `PAYPAL_WEBHOOK_ID` (nicht die URL). Für lokale Tests brauchst du eine öffentlich erreichbare HTTPS-URL, z. B. einen Tunnel zu `localhost:3000`; verwende dafür die Sandbox-App und ihre eigene Webhook-ID.
4. Für echte Zahlungen: Unter **Live** eine REST-App für dasselbe PayPal-Empfangskonto anlegen. Live-Client-ID, Live-Secret und Live-Webhook-ID separat kopieren und `PAYPAL_ENV=live` setzen. Live-Webhook ebenfalls auf `/api/paypal/webhook` mit `PAYMENT.CAPTURE.COMPLETED` konfigurieren. Die App-Auszahlungen gehen an das PayPal-Konto, dem die Live-App zugeordnet ist.
5. Für E-Mail-Bestätigungen in deinem Google-Konto die Bestätigung in zwei Schritten aktivieren und ein **App-Passwort** erzeugen. Trage die Gmail-Adresse in `SMTP_USER` und das App-Passwort in `SMTP_PASS` ein. Verwende nicht dein normales Google-Passwort.
6. Im Supabase SQL Editor die aktualisierte [`supabase/schema.sql`](supabase/schema.sql) erneut ausführen. Sie ergänzt Bestell- und E-Mail-Idempotenz-Tabellen; bestehende Nutzerdaten bleiben erhalten.

### 4. Deployment auf Vercel

1. Projekt nach GitHub pushen und in Vercel importieren.
2. **Settings → Environment Variables**: Supabase-Werte, `NEXT_PUBLIC_PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`, `PAYPAL_ENV`, `SMTP_USER` und `SMTP_PASS` eintragen. PayPal-Sandbox-Werte für Preview/Tests und Live-Werte nur für Production verwenden; `NEXT_PUBLIC_DEMO` nicht setzen.
3. Nach dem Eintragen neu deployen. Die Vercel-URL außerdem in Supabase (Site URL + Redirect URLs), Google (JavaScript-Quellen) und als PayPal-Webhook-URL eintragen.

## Rabattcodes verwalten

Codes liegen in der Tabelle `promo_codes` (Supabase → **Table Editor** oder **SQL Editor**). Groß-/Kleinschreibung ist egal.

```sql
-- Neuer Code: 30 % Rabatt, max. 200 Einlösungen, gültig bis Ende 2026
insert into promo_codes (code, rabatt_prozent, max_einloesungen, gueltig_bis)
values ('SOMMER30', 30, 200, '2026-12-31 23:59:59+01');

-- Gratis-Code (100 % → Premium sofort, ohne Stripe), unbegrenzt, ohne Ablaufdatum
insert into promo_codes (code, rabatt_prozent) values ('FREUNDE', 100);

-- Code deaktivieren / wieder aktivieren
update promo_codes set aktiv = false where lower(code) = 'sommer30';
update promo_codes set aktiv = true  where lower(code) = 'sommer30';

-- Wer hat welchen Code wann eingelöst?
select c.code, r.redeemed_at, u.email
from promo_redemptions r join promo_codes c on c.id = r.code_id join auth.users u on u.id = r.user_id
order by r.redeemed_at desc;
```

- `max_einloesungen` / `gueltig_bis` leer lassen = unbegrenzt.
- Teilrabatte müssen einen Restbetrag von mindestens 0,50 € ergeben → bei 2 € also höchstens 75 %. Ein 50-%-Code ergibt 1,00 €.
- Zum Testen sind `TEST100` (100 %) und `TEST50` (50 %) angelegt – vor dem Livegang deaktivieren.
- Schutz: höchstens 5 Fehlversuche pro Stunde und Nutzer; jeder Nutzer kann einen Code nur einmal einlösen.

## Kostenlos vs. Premium

| Kostenlos | Premium (einmalig 2 €) |
|---|---|
| bis zu 3 Habits (in der Datenbank erzwungen) | unbegrenzt viele Habits |
| Heute, Kalender, Nachtragen, Offline | + Statistik (Erfolgsquote, erledigte Tage, Serien) |

Grenze und Preis: `FREE_HABIT_LIMIT` / `PREMIUM_PRICE_EUR` in `src/lib/types.ts` und die `3` in `enforce_habit_limit` in `schema.sql`.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `src/app/(app)/` | Heute, Kalender, Statistik, Habits, Profil, Premium (nur angemeldet) |
| `src/app/(auth)/` | Login, Registrieren, Passwort vergessen |
| `src/app/api/` | Server: Rabattcode, PayPal-Bestellung/Capture/Webhook, Kauf wiederherstellen |
| `src/lib/server/` | Nur-Server-Code mit geheimen Keys (`import "server-only"`) |
| `src/messages/*.json` | Übersetzungen (de, en, fa, fr, ar) |
| `src/i18n/` | Sprache erkennen/speichern, RTL, Datums- und Zahlenformate |
| `src/components/habit-store.tsx` | Daten, Offline-Cache, Sync-Warteschlange |
| `src/lib/stats.ts` | Serien und Erfolgsquote |
| `public/sw.js` | Service Worker (Offline-Start) |

### Datenbank

- `habits`: id, user_id, name, description, color, icon, sort_order, `days` (0 = Mo … 6 = So), `day_notes`, created_at
- `habit_entries`: (habit_id, date), user_id, `value` (50 = halb, 100 = erledigt; keine Zeile = 0 %)
- `profiles`: id, `is_premium`, premium_since, premium_source – nur der Server schreibt
- `promo_codes`, `promo_redemptions`, `promo_attempts` – nur der Server hat Zugriff
- Row Level Security: jeder Nutzer sieht nur seine eigenen Zeilen.

### Halb erledigt

Antippen = 100 %, nochmal = 0 %. **Lange drücken** öffnet die Auswahl 0 / 50 / 100 %. In Quoten und „Erledigte Tage“ zählt 50 % als ½. Ein halber Tag hält die Serie am Leben, zählt aber nicht mit.

### Sprachen

Standard ist die Gerätesprache (falls unterstützt), sonst Deutsch; Auswahl unter **Profil → Darstellung**. Neue Texte zuerst in `de.json`, dann in alle anderen Dateien mit gleichem Schlüssel. Selbst eingegebene Habit-Namen werden nicht übersetzt.
