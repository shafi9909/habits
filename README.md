# Habits – Habit-Tracker (PWA)

Gewohnheiten anlegen, täglich abhaken (auch halb), Fortschritt in Diagrammen sehen. Installierbar aufs Handy, Abhaken funktioniert auch offline. Sprachen: Deutsch, Englisch, Persisch, Französisch, Arabisch (inkl. Rechts-nach-links).

**Technik:** Next.js 16 · TypeScript · Tailwind CSS 4 · Supabase (Auth + Postgres) · Recharts · next-intl · Stripe · Vercel

## Lokal starten

```bash
npm install
cp .env.example .env.local   # Werte eintragen (siehe unten)
npm run dev                  # http://localhost:3000
```

Ohne Supabase/Stripe ausprobieren (Beispieldaten, alles nur im Browser):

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

### 3. Stripe (Premium, einmalig 2 €)

1. Auf <https://dashboard.stripe.com> ein Konto anlegen, oben **Testmodus** einschalten.
2. **Developers → API keys**: den **Secret key** (`sk_test_…`) → `STRIPE_SECRET_KEY`.
   Ein Produkt oder Preis musst du **nicht** anlegen – der Preis (2 €) steht im Code (`PREMIUM_PRICE_EUR` in `src/lib/types.ts`).
3. **Webhook** (schaltet Premium nach der Zahlung frei):
   - **Lokal:** [Stripe CLI](https://docs.stripe.com/stripe-cli) installieren, dann
     `stripe login` und `stripe listen --forward-to localhost:3000/api/stripe/webhook`.
     Das angezeigte `whsec_…` → `STRIPE_WEBHOOK_SECRET`.
   - **Vercel:** **Developers → Webhooks → Add endpoint**
     URL `https://DEINE-APP.vercel.app/api/stripe/webhook`, Events
     `checkout.session.completed` und `checkout.session.async_payment_succeeded`.
     Das **Signing secret** (`whsec_…`) → `STRIPE_WEBHOOK_SECRET` in Vercel.
4. Testzahlung mit Karte `4242 4242 4242 4242`, beliebiges Datum in der Zukunft, beliebige Prüfziffer.
5. Für echte Zahlungen später: Konto in Stripe verifizieren, auf **Live** umschalten, die `sk_live_…`-Keys und einen Live-Webhook eintragen.

Rabatt-Coupons (z. B. `habits-50-prozent`) legt die App bei Bedarf selbst in Stripe an.

### 4. Deployment auf Vercel

1. Projekt nach GitHub pushen und in Vercel importieren.
2. **Settings → Environment Variables**: alle Werte aus `.env.example` eintragen (ohne `NEXT_PUBLIC_DEMO`).
3. Die Vercel-URL in Supabase (Site URL + Redirect URLs), Google (JavaScript-Quellen) und Stripe (Webhook) eintragen.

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
- Teilrabatte müssen einen Restbetrag von mindestens 0,50 € ergeben (Stripe-Minimum) → bei 2 € also höchstens 75 %.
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
| `src/app/api/` | Server: Rabattcode, Checkout, Stripe-Webhook, Kauf wiederherstellen |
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
