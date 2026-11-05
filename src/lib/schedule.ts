import { addDays, fromKey } from "./dates";
import type { Habit } from "./types";

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

/** Wochentag eines Datums: 0 = Montag … 6 = Sonntag */
export function weekdayOf(key: string): number {
  return (fromKey(key).getDay() + 6) % 7;
}

type Scheduled = Pick<Habit, "days">;

export function isScheduled(habit: Scheduled, key: string): boolean {
  return habit.days.includes(weekdayOf(key));
}

/** Plan für diesen Tag, z. B. "Rücken" */
export function noteFor(habit: Pick<Habit, "day_notes">, key: string): string | null {
  return habit.day_notes[String(weekdayOf(key))]?.trim() || null;
}

/** Vorheriger fälliger Tag vor `key`. */
export function prevScheduled(habit: Scheduled, key: string): string {
  let d = addDays(key, -1);
  for (let i = 0; i < 7 && !isScheduled(habit, d); i++) d = addDays(d, -1);
  return d;
}

/** Fehlende Felder (alte Daten aus dem Cache oder vor der Migration) auffüllen. */
export function normalizeHabit(h: Partial<Habit> & Pick<Habit, "id">): Habit {
  const days = Array.isArray(h.days) && h.days.length ? [...h.days].sort((a, b) => a - b) : ALL_DAYS;
  return {
    user_id: "",
    name: "",
    description: null,
    color: "#10b981",
    icon: "✅",
    sort_order: 0,
    created_at: new Date(0).toISOString(),
    ...h,
    days,
    day_notes: h.day_notes && typeof h.day_notes === "object" ? h.day_notes : {},
  };
}

type T = (key: "daily" | "weekdays" | "weekend" | "everyWeekday", values?: { weekday: string }) => string;

/**
 * Lesbare Zusammenfassung in der aktuellen Sprache, z. B. "Täglich", "Werktags", "Mo, Mi, Fr".
 * `t` = useTranslations("schedule"), Wochentagsnamen kommen aus Intl.
 */
export function describeDays(
  days: number[],
  t: T,
  fmt: { weekdayShort: (i: number) => string; weekdayLong: (i: number) => string },
  listSep = ", ",
): string {
  const sorted = [...days].sort((a, b) => a - b);
  const s = sorted.join(",");
  if (s === "0,1,2,3,4,5,6") return t("daily");
  if (s === "0,1,2,3,4") return t("weekdays");
  if (s === "5,6") return t("weekend");
  if (sorted.length === 1) return t("everyWeekday", { weekday: fmt.weekdayLong(sorted[0]) });
  return sorted.map((d) => fmt.weekdayShort(d)).join(listSep);
}
