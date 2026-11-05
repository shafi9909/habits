"use client";

import { NextIntlClientProvider } from "next-intl";
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import ar from "@/messages/ar.json";
import de from "@/messages/de.json";
import en from "@/messages/en.json";
import fa from "@/messages/fa.json";
import fr from "@/messages/fr.json";
import { DEFAULT_LOCALE, INTL_LOCALE, LOCALE_KEY, detectLocale, isRtl, type Locale } from "./config";
import { createFormatter, type Formatter } from "./format";

const MESSAGES = { de, en, fa, fr, ar } as const;

type LocaleState = {
  locale: Locale;
  dir: "ltr" | "rtl";
  setLocale: (l: Locale) => void;
  fmt: Formatter;
};

const LocaleContext = createContext<LocaleState | null>(null);

function applyToDocument(l: Locale) {
  document.documentElement.lang = l;
  document.documentElement.dir = isRtl(l) ? "rtl" : "ltr";
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  // Auf dem Server und beim ersten Rendern Deutsch, danach sofort die echte Sprache des Geräts.
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);

  useEffect(() => {
    const l = detectLocale();
    applyToDocument(l);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Sprache ist erst im Browser bekannt
    setLocaleState(l);
  }, []);

  const setLocale = useCallback((l: Locale) => {
    try {
      localStorage.setItem(LOCALE_KEY, l);
    } catch {}
    applyToDocument(l);
    setLocaleState(l);
  }, []);

  const value = useMemo<LocaleState>(
    () => ({ locale, dir: isRtl(locale) ? "rtl" : "ltr", setLocale, fmt: createFormatter(locale) }),
    [locale, setLocale],
  );

  return (
    <LocaleContext value={value}>
      <NextIntlClientProvider
        locale={INTL_LOCALE[locale]}
        messages={MESSAGES[locale]}
        timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}
        // Fehlt eine Übersetzung, deutschen Text anzeigen statt den Schlüssel
        getMessageFallback={({ namespace, key }) => {
          const path = [namespace, key].filter(Boolean).join(".");
          const found = path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], de);
          return typeof found === "string" ? found : path;
        }}
        onError={(e) => {
          if (process.env.NODE_ENV !== "production") console.warn("[i18n]", e.message);
        }}
      >
        {children}
      </NextIntlClientProvider>
    </LocaleContext>
  );
}

export function useLocaleState(): LocaleState {
  const v = use(LocaleContext);
  if (!v) throw new Error("useLocaleState muss innerhalb von LocaleProvider verwendet werden");
  return v;
}

/** Kurzform für Formatierer der aktuellen Sprache */
export function useFmt(): Formatter {
  return useLocaleState().fmt;
}
