"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { describeDays } from "@/lib/schedule";
import { isRtl } from "./config";
import { useLocaleState } from "./provider";

/** Browser-Tab-Titel in der aktuellen Sprache, z. B. "Statistik · Habits" */
export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · Habits` : "Habits";
  }, [title]);
}

/** "Täglich", "Werktags", "Jeden Donnerstag", "Mo, Mi, Fr" – in der aktuellen Sprache */
export function useDescribeDays() {
  const t = useTranslations("schedule");
  const { fmt, locale } = useLocaleState();
  const sep = isRtl(locale) ? "، " : ", ";
  return (days: number[]) => describeDays(days, (k, v) => t(k, v), fmt, sep);
}

/** Supabase-Auth-Fehlermeldung → Übersetzungsschlüssel in "auth" */
export function authErrorKey(msg: string): string | null {
  const m = msg.toLowerCase();
  if (m.includes("invalid login credentials")) return "errInvalidCredentials";
  if (m.includes("email not confirmed")) return "errEmailNotConfirmed";
  if (m.includes("user already registered")) return "errAlreadyRegistered";
  if (m.includes("password should be at least")) return "errPasswordShort";
  if (m.includes("weak") || m.includes("pwned")) return "errWeakPassword";
  if (m.includes("rate limit") || m.includes("security purposes")) return "errRateLimit";
  if (m.includes("same password") || m.includes("different from the old")) return "errSamePassword";
  if (m.includes("invalid email") || m.includes("unable to validate email")) return "errInvalidEmail";
  if (m.includes("provider is not enabled")) return "errProviderDisabled";
  if (m.includes("fetch")) return "errNetwork";
  return null;
}

/** Übersetzte Auth-Fehlermeldung (unbekannte Meldungen bleiben im Original). */
export function useAuthError() {
  const t = useTranslations("auth");
  return (msg: string) => {
    const key = authErrorKey(msg);
    return key ? t(key) : msg;
  };
}
