import { addDays, fromKey, keyFromTimestamp, startOfMonth, startOfWeek, toKey } from "./dates";
import { isScheduled, prevScheduled } from "./schedule";
import type { Habit } from "./types";

/** Tag -> 50 | 100 (fehlend = 0) */
type Days = Map<string, number>;

const EMPTY: Days = new Map();

/**
 * Statistik-Zeitraum beginnt am früheren Tag aus Anlegung und erstem Eintrag.
 * Datumswerte bleiben lokale YYYY-MM-DD-Schlüssel.
 */
export function trackedStart(habit: Pick<Habit, "created_at">, days: Days): string {
  const created = keyFromTimestamp(habit.created_at);
  const firstEntry = [...days.keys()].sort()[0];
  return firstEntry && firstEntry < created ? firstEntry : created;
}

/**
 * Aktuelle Serie in fälligen Tagen.
 * - Nicht fällige Tage (z. B. Dienstag bei einem Mo/Mi/Fr-Habit) unterbrechen nicht.
 * - Halb erledigt (50 %) hält die Serie am Leben, zählt aber nicht als voller Tag.
 * - Ist heute noch offen, zählt die Serie bis zum letzten fälligen Tag.
 */
export function currentStreak(habit: Pick<Habit, "created_at" | "days">, days: Days, today: string): number {
  const start = trackedStart(habit, days);
  if (today < start) return 0;
  let day = isScheduled(habit, today) && (days.get(today) ?? 0) > 0 ? today : prevScheduled(habit, today);
  let n = 0;
  while (day >= start && (days.get(day) ?? 0) > 0) {
    const v = days.get(day) ?? 0;
    if (v >= 100) n++;
    day = prevScheduled(habit, day);
  }
  return n;
}

/** Längste Serie, die es je gab (gleiche Regeln wie oben). */
export function bestStreak(
  habit: Pick<Habit, "created_at" | "days">,
  days: Days,
  today: string,
): number {
  const start = trackedStart(habit, days);
  const keys = [...days.keys()]
    .filter((d) => d >= start && d <= today && isScheduled(habit, d) && (days.get(d) ?? 0) > 0)
    .sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of keys) {
    if (!(prev && prevScheduled(habit, d) === prev)) run = 0; // Kette unterbrochen
    if ((days.get(d) ?? 0) >= 100) run++;
    if (run > best) best = run;
    prev = d;
  }
  return best;
}

/**
 * Erledigte und geplante Habit-Tage zwischen `from` und `to` (inklusive), nur an fälligen Tagen.
 * Halb erledigt zählt 0,5.
 */
export function countBetween(
  habits: Habit[],
  entries: Record<string, Days>,
  from: string,
  to: string,
): { done: number; possible: number } {
  let possible = 0;
  let done = 0;
  for (const h of habits) {
    const days = entries[h.id] ?? EMPTY;
    const start = trackedStart(h, days);
    for (let d = from > start ? from : start; d <= to; d = addDays(d, 1)) {
      if (!isScheduled(h, d)) continue;
      possible++;
      done += (days.get(d) ?? 0) / 100;
    }
  }
  return { done, possible };
}

export type HabitRate = { quote: number | null; erledigt: number; geplant: number };

export type RatePoint = {
  /** Zeitraum-Beginn "YYYY-MM-DD" (Beschriftung formatiert die Ansicht in der jeweiligen Sprache) */
  start: string;
  /** Gesamtquote in %; null, wenn im Zeitraum kein Habit geplant war */
  quote: number | null;
  erledigt: number;
  moeglich: number;
  /** Quote pro Habit-ID; quote = null, wenn das Habit in diesem Zeitraum keinen geplanten Tag hatte */
  habits: Record<string, HabitRate>;
};

const pct = (done: number, possible: number) => (possible ? Math.round((done / possible) * 100) : null);

export type TrendRange = "week" | "month" | "quarter" | "halfYear" | "year";

type Bucket = { start: string; from: string; to: string };

function monthOffset(key: string, offset: number): string {
  const date = fromKey(key);
  date.setDate(1);
  date.setMonth(date.getMonth() + offset);
  return toKey(date);
}

function trendBuckets(today: string, range: TrendRange): Bucket[] {
  const granularity = range === "week" ? "day" : range === "year" ? "month" : "week";
  const from =
    range === "week"
      ? addDays(today, -6)
      : range === "month"
        ? addDays(today, -29)
        : range === "quarter"
          ? addDays(today, -89)
          : range === "halfYear"
            ? addDays(today, -179)
            : monthOffset(today, -11);

  const buckets: Bucket[] = [];
  if (granularity === "day") {
    for (let day = from; day <= today; day = addDays(day, 1)) buckets.push({ start: day, from: day, to: day });
    return buckets;
  }
  if (granularity === "week") {
    for (let start = startOfWeek(from); start <= today; start = addDays(start, 7)) {
      buckets.push({ start, from: start < from ? from : start, to: addDays(start, 6) > today ? today : addDays(start, 6) });
    }
    return buckets;
  }

  for (let start = startOfMonth(from); start <= today; start = monthOffset(start, 1)) {
    const nextMonth = monthOffset(start, 1);
    const end = addDays(nextMonth, -1);
    buckets.push({ start, from: start < from ? from : start, to: end > today ? today : end });
  }
  return buckets;
}

/**
 * Daily, weekly, or monthly completion-rate points for the selected chart range.
 * Every statistic uses the same tracked start for each habit.
 */
export function trendRate(
  habits: Habit[],
  entries: Record<string, Days>,
  today: string,
  range: TrendRange,
): RatePoint[] {
  if (habits.length === 0) return [];
  const starts = new Map(habits.map((habit) => [habit.id, trackedStart(habit, entries[habit.id] ?? EMPTY)]));
  const earliestStart = [...starts.values()].sort()[0];

  const points: RatePoint[] = [];
  for (const { start, from, to } of trendBuckets(today, range)) {
    if (to < earliestStart) continue;
    let done = 0;
    let possible = 0;
    const perHabit: Record<string, HabitRate> = {};
    for (const h of habits) {
      if (starts.get(h.id)! > to) {
        perHabit[h.id] = { quote: null, erledigt: 0, geplant: 0 };
        continue;
      }
      const r = countBetween([h], entries, from, to);
      perHabit[h.id] = { quote: pct(r.done, r.possible), erledigt: r.done, geplant: r.possible };
      done += r.done;
      possible += r.possible;
    }
    points.push({ start, quote: pct(done, possible), erledigt: done, moeglich: possible, habits: perHabit });
  }
  return points;
}

/** Erledigte geplante Tage (halb = 0,5) ab dem gemeinsamen Startdatum. */
export function countInRange(
  habit: Pick<Habit, "created_at" | "days">,
  days: Days,
  today: string,
  range: number | null,
): number {
  const start = trackedStart(habit, days);
  const from = range === null ? start : addDays(today, -(range - 1));
  let n = 0;
  for (const [d, v] of days) {
    if (d >= start && d >= from && d <= today && isScheduled(habit, d)) n += v / 100;
  }
  return n;
}
