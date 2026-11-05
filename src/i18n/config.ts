export const LOCALES = ["de", "en", "fa", "fr", "ar"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "de";
export const RTL_LOCALES: readonly Locale[] = ["fa", "ar"];
export const LOCALE_KEY = "locale";

/** Name jeder Sprache in der Sprache selbst (für die Auswahl). */
export const LOCALE_NAMES: Record<Locale, string> = {
  de: "Deutsch",
  en: "English",
  fa: "فارسی",
  fr: "Français",
  ar: "العربية",
};

/**
 * Locale für Intl (Datum/Zahlen). Persisch und Arabisch mit gregorianischem Kalender,
 * damit Monatsraster und Daten zu den gespeicherten Einträgen passen.
 */
export const INTL_LOCALE: Record<Locale, string> = {
  de: "de-DE",
  en: "en-GB",
  fa: "fa-IR-u-ca-gregory",
  fr: "fr-FR",
  // Arabisch-indische Ziffern (٠١٢…), passend zu den Übersetzungstexten
  ar: "ar-u-ca-gregory-nu-arab",
};

export const isRtl = (l: Locale) => RTL_LOCALES.includes(l);

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}

/** Gespeicherte Wahl, sonst Gerätesprache (falls unterstützt), sonst Deutsch. */
export function detectLocale(): Locale {
  try {
    const stored = localStorage.getItem(LOCALE_KEY);
    if (isLocale(stored)) return stored;
  } catch {}
  for (const lang of navigator.languages ?? [navigator.language]) {
    const base = lang.toLowerCase().split("-")[0];
    if (isLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}

/** Läuft im <head> vor dem ersten Zeichnen: setzt lang + dir, damit RTL nicht nachträglich umspringt. */
export const localeScript = `(function(){try{var L=${JSON.stringify(LOCALES)},R=${JSON.stringify(RTL_LOCALES)},l=null;try{l=localStorage.getItem("${LOCALE_KEY}")}catch(e){}if(L.indexOf(l)<0){l="${DEFAULT_LOCALE}";var n=navigator.languages||[navigator.language];for(var i=0;i<n.length;i++){var b=String(n[i]).toLowerCase().split("-")[0];if(L.indexOf(b)>=0){l=b;break}}}var h=document.documentElement;h.lang=l;h.dir=R.indexOf(l)>=0?"rtl":"ltr"}catch(e){}})()`;
