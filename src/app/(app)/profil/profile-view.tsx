"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { useHabits } from "@/components/habit-store";
import { InstallButton } from "@/components/install-button";
import { useInstall } from "@/components/pwa";
import { useTheme, type ThemeChoice } from "@/components/theme";
import { Button, Card, cn } from "@/components/ui";
import { LOCALES, LOCALE_NAMES } from "@/i18n/config";
import { useLocaleState } from "@/i18n/provider";
import { PAYPAL_ME_URL } from "@/lib/config";
import { isDemo } from "@/lib/demo";
import { getSupabase } from "@/lib/supabase";

const THEMES: { value: ThemeChoice; key: "themeSystem" | "themeLight" | "themeDark"; icon: string }[] = [
  { value: "system", key: "themeSystem", icon: "📱" },
  { value: "light", key: "themeLight", icon: "☀️" },
  { value: "dark", key: "themeDark", icon: "🌙" },
];

export function ProfileView() {
  const { user } = useAuth();
  const { pendingCount, syncing, refresh } = useHabits();
  const { standalone } = useInstall();
  const { locale, setLocale } = useLocaleState();
  const t = useTranslations("profile");
  const [theme, setTheme] = useTheme();
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const provider = user?.app_metadata?.provider === "google" ? t("providerGoogle") : t("providerEmail");
  const name = (user?.user_metadata?.full_name as string | undefined) ?? user?.email;

  async function logout() {
    setBusy(true);
    if (isDemo()) {
      // Demo: Beispieldaten zurücksetzen und neu laden
      localStorage.removeItem(`habit-cache:${user?.id}`);
      localStorage.removeItem(`habit-pending:${user?.id}`);
      window.location.reload();
      return;
    }
    await getSupabase().auth.signOut();
    // Lokale Kopie der Daten entfernen (wichtig auf geteilten Geräten).
    if (user) {
      try {
        localStorage.removeItem(`habit-cache:${user.id}`);
        localStorage.removeItem(`habit-pending:${user.id}`);
      } catch {}
    }
    router.replace("/login");
  }

  return (
    <>
      <PageHeader title={t("title")} />

      <Card>
        <p dir="auto" className="truncate text-start font-semibold">
          {name}
        </p>
        {name !== user?.email && (
          <p dir="ltr" className="truncate text-start text-sm text-muted">
            {user?.email}
          </p>
        )}
        <p className="mt-1 text-xs text-muted">{t("signedInWith", { provider })}</p>
      </Card>

      <TipCard />

      <Card className="mt-4">
        <h2 className="mb-3 font-semibold">{t("appearance")}</h2>
        <div className="grid grid-cols-3 gap-2">
          {THEMES.map((th) => (
            <button
              key={th.value}
              onClick={() => setTheme(th.value)}
              aria-pressed={theme === th.value}
              className={cn(
                "flex flex-col items-center gap-1 rounded-2xl border py-3 text-sm font-medium transition",
                theme === th.value ? "border-accent bg-accent/10" : "border-border hover:bg-surface-2",
              )}
            >
              <span className="text-xl">{th.icon}</span>
              {t(th.key)}
            </button>
          ))}
        </div>

        <h3 className="mt-5 mb-2 text-sm font-semibold" id="lang-label">
          {t("language")}
        </h3>
        <div role="radiogroup" aria-labelledby="lang-label" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {LOCALES.map((l) => (
            <button
              key={l}
              role="radio"
              aria-checked={locale === l}
              lang={l}
              dir={l === "fa" || l === "ar" ? "rtl" : "ltr"}
              onClick={() => setLocale(l)}
              className={cn(
                "flex h-11 items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-medium transition",
                locale === l ? "border-accent bg-accent/10" : "border-border hover:bg-surface-2",
              )}
            >
              {locale === l && <span aria-hidden>✓</span>}
              {LOCALE_NAMES[l]}
            </button>
          ))}
        </div>
      </Card>

      <Card className="mt-4">
        <h2 className="mb-1 font-semibold">{t("app")}</h2>
        {standalone ? (
          <p className="text-sm text-muted">{t("installed")}</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted">{t("installText")}</p>
            <InstallButton className="w-full" />
          </>
        )}
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3 text-sm">
          <span className="text-muted">{pendingCount > 0 ? t("pending", { count: pendingCount }) : t("allSynced")}</span>
          <button className="shrink-0 font-medium text-accent-strong disabled:opacity-50 dark:text-accent" onClick={() => refresh()} disabled={syncing}>
            {syncing ? t("syncing") : t("syncNow")}
          </button>
        </div>
      </Card>

      <Button variant="danger" className="mt-6 w-full" onClick={logout} loading={busy}>
        {isDemo() ? t("demoReset") : t("logout")}
      </Button>
    </>
  );
}

function TipCard() {
  const t = useTranslations("support");
  const { fmt } = useLocaleState();
  return (
    <Card className="mt-4">
      <h2 className="mb-1 font-semibold">{t("title")}</h2>
      <p className="mb-4 text-sm text-muted">{t("description")}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[2, 5, 10].map((amount) => (
          <a
            key={amount}
            href={`${PAYPAL_ME_URL}/${amount}EUR`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 items-center justify-center rounded-2xl border border-border bg-surface-2 px-3 text-sm font-medium hover:border-accent"
          >
            {t("amount", { amount: fmt.num(amount) })}
          </a>
        ))}
        <a
          href={PAYPAL_ME_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-11 items-center justify-center rounded-2xl border border-border bg-surface-2 px-3 text-sm font-medium hover:border-accent"
        >
          {t("customAmount")}
        </a>
      </div>
    </Card>
  );
}
