"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { Splash } from "@/components/app-shell";
import { AuthCard } from "@/components/auth-ui";
import { Alert } from "@/components/ui";

/**
 * Rücksprungziel nach Google-Login und nach dem Bestätigungslink der Registrierung.
 * Der Supabase-Client liest die Sitzung automatisch aus der URL.
 */
export function CallbackHandler() {
  const t = useTranslations("auth");
  const { user, loading } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search);
    const desc = params.get("error_description");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL ist erst im Browser bekannt
    if (desc) setError(desc.replace(/\+/g, " "));
  }, []);

  useEffect(() => {
    if (!loading && user) router.replace("/");
  }, [loading, user, router]);

  if (error || (!loading && !user)) {
    return (
      <AuthCard title={t("callbackFailedTitle")}>
        <Alert>
          {t("callbackFailed")}
          {/* Originalmeldung von Supabase (englisch) zur Fehlersuche */}
          {error && (
            <span dir="ltr" className="mt-1 block text-xs opacity-70">
              {error}
            </span>
          )}
        </Alert>
        <Link href="/login" className="mt-6 block text-center font-semibold text-accent-strong dark:text-accent">
          {t("toLogin")}
        </Link>
      </AuthCard>
    );
  }
  return <Splash />;
}
