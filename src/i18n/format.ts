import { fromKey } from "@/lib/dates";
import { INTL_LOCALE, type Locale } from "./config";

/** Formatierer für Datum, Wochentage, Zahlen und Preise in der gewählten Sprache. */
export function createFormatter(locale: Locale) {
  const tag = INTL_LOCALE[locale];
  const long = new Intl.DateTimeFormat(tag, { weekday: "long", day: "numeric", month: "long" });
  const monthYear = new Intl.DateTimeFormat(tag, { month: "long", year: "numeric" });
  const dayMonth = new Intl.DateTimeFormat(tag, { day: "2-digit", month: "2-digit" });
  const monthShort = new Intl.DateTimeFormat(tag, { month: "short", year: "2-digit" });
  const dateMedium = new Intl.DateTimeFormat(tag, { dateStyle: "medium" });
  const wdShort = new Intl.DateTimeFormat(tag, { weekday: "short" });
  // Persisch/Arabisch haben keine echte Kurzform ("short" = ganzer Name) → in engen Rastern Ein-Buchstaben-Form
  const wdGrid = new Intl.DateTimeFormat(tag, { weekday: locale === "fa" || locale === "ar" ? "narrow" : "short" });
  const wdLong = new Intl.DateTimeFormat(tag, { weekday: "long" });
  const num = new Intl.NumberFormat(tag, { maximumFractionDigits: 1 });
  const numHalf = (n: number) => {
    if (Number.isInteger(n) || Math.abs(n * 2 - Math.round(n * 2)) > 1e-8) return num.format(n);
    return `${num.format(Math.floor(n))}½`;
  };
  const pct = new Intl.NumberFormat(tag, { style: "percent", maximumFractionDigits: 0 });
  const eur = new Intl.NumberFormat(tag, { style: "currency", currency: "EUR" });

  // 1. Januar 2024 war ein Montag → Index 0 = Montag … 6 = Sonntag
  const weekday = (i: number) => new Date(2024, 0, 1 + i);

  return {
    /** "Mittwoch, 4. November" */
    dateLong: (key: string) => long.format(fromKey(key)),
    /** "November 2026" */
    monthYear: (d: Date) => monthYear.format(d),
    /** "14.09." */
    dayMonth: (key: string) => dayMonth.format(fromKey(key)),
    /** "Sept. 26" */
    monthShort: (key: string) => monthShort.format(fromKey(key)),
    /** "4. Nov. 2026" */
    dateMedium: (iso: string) => dateMedium.format(new Date(iso)),
    weekdayShort: (i: number) => wdShort.format(weekday(i)),
    /** Für enge Raster (Kalenderkopf, Tagesauswahl): "Mo" / "د" */
    weekdayGrid: (i: number) => wdGrid.format(weekday(i)),
    weekdayLong: (i: number) => wdLong.format(weekday(i)),
    /** Zahl in Landesschreibweise (z. B. persische Ziffern) */
    num: (n: number) => num.format(n),
    /** Ganze Zahlen und halbe Tage ohne Dezimaltrennzeichen, z. B. "6½". */
    numHalf,
    /** 70 → "70 %" / "70%" / "٪۷۰" */
    percent: (n: number) => pct.format(n / 100),
    /** 2 → "2,00 €" / "€2.00" */
    price: (euros: number) => eur.format(euros),
  };
}

export type Formatter = ReturnType<typeof createFormatter>;
